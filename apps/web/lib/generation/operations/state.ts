/**
 * Three axes, forward only, and the one conflation that costs money.
 *
 * ============================================================================
 * Why "status" is not enough on its own
 * ============================================================================
 *
 * The obvious model is one column with values like `cancelled` and `timed_out`.
 * It fails on the case that actually happens: we stop waiting for a provider,
 * and the provider carries on. A single column forces that to be written as
 * either "cancelled" — a claim about the provider we have no basis for — or
 * "failed", which invites a retry of work that may already be running and
 * billable.
 *
 * So there are three independent axes, and each refuses to answer the others'
 * question:
 *
 * | axis | the question it answers |
 * | --- | --- |
 * | `status` | what is happening to the work |
 * | `cancellation` | what *we asked for*, and what we were *told* |
 * | `billingOutcome` | whether we know what it cost |
 *
 * "We stopped polling" is `status: 'abandoned'`, `cancellation` unchanged,
 * `billingOutcome: 'unresolved'`. All three facts, none of them invented. The
 * reservation stays held, because the third one says we do not know yet.
 *
 * ============================================================================
 * This file is mirrored in SQL, and a test says so
 * ============================================================================
 *
 * `advance_generation_operation` holds the same three tables, because a
 * transition the database would accept and the application would not is a
 * guarantee that only holds while every caller goes through the application.
 * `state.test.ts` reads the migration and asserts the two agree edge for edge
 * — the discipline `server-only.test.ts` applies to the import graph.
 *
 * Pure: no `server-only`, no clock, no client. `store.ts` is the half that
 * talks to Postgres.
 */

/** What is happening to the work. */
export type OperationStatus =
  /** Budget reserved, row written, **nothing submitted yet**. */
  | 'reserved'
  /** Sent, and the provider gave us an id we can ask about. */
  | 'submitted'
  /**
   * Sent, and we do not know what happened to it.
   *
   * The lost-response state: the request left, no operation id came back. It is
   * its own value rather than `failed` because the two call for opposite
   * behaviour — a `failed` submission may be retried, and this one must not be,
   * because a retry would be a second billable job for one request.
   */
  | 'submission_unknown'
  | 'succeeded'
  /** A rule said no — ours or the provider's. Never retried. */
  | 'refused'
  /** Ours or the network's, with the bill resolved. The retryable one. */
  | 'failed'
  /** The provider confirmed it cancelled. Not "we stopped waiting". */
  | 'cancelled'
  /**
   * We stopped waiting, and the remote outcome is unknown.
   *
   * **Not terminal.** The only transitions out of it are the ones a
   * reconciliation makes after learning what actually happened.
   */
  | 'abandoned'

/** What we asked for, and what we were told. */
export type CancellationState = 'none' | 'requested' | 'confirmed' | 'unsupported'

/** Whether we know what it cost. */
export type BillingOutcome =
  /** Not established yet. */
  | 'unknown'
  /** It cost nothing: our filter refused it, or the ceiling did. */
  | 'none'
  | 'settled'
  /** It may have cost something and we cannot find out. Holds the reservation. */
  | 'unresolved'

/**
 * Every edge, by source. An empty list is a terminal state.
 *
 * `failed → abandoned` exists for one case: a failure whose billing turns out
 * to be unresolvable stops being a clean failure, and `abandoned` is where
 * "we do not know how this ended" lives. There is no `failed → submitted`,
 * because a retry is a **new operation with a new idempotency key** rather than
 * a second life for this one — which is what keeps "how many times did we
 * submit" answerable by counting rows.
 */
export const STATUS_TRANSITIONS: Readonly<Record<OperationStatus, readonly OperationStatus[]>> = {
  reserved: ['submitted', 'submission_unknown', 'failed', 'refused', 'cancelled', 'abandoned'],
  submitted: ['succeeded', 'refused', 'failed', 'cancelled', 'submission_unknown', 'abandoned'],
  submission_unknown: ['succeeded', 'refused', 'failed', 'cancelled', 'abandoned'],
  failed: ['abandoned'],
  abandoned: ['succeeded', 'refused', 'failed', 'cancelled'],
  succeeded: [],
  refused: [],
  cancelled: [],
}

/**
 * `none → requested → confirmed | unsupported`, and nothing goes back.
 *
 * **`confirmed` is written only by a caller holding the provider's
 * confirmation.** `unsupported` is the honest terminal value for a provider
 * whose API we have implemented no cancel call against — which is every
 * provider we have.
 */
export const CANCELLATION_TRANSITIONS: Readonly<
  Record<CancellationState, readonly CancellationState[]>
> = {
  none: ['requested'],
  requested: ['confirmed', 'unsupported'],
  confirmed: [],
  unsupported: [],
}

/**
 * `unresolved → settled` is the edge that matters.
 *
 * It is how a reservation held open by an unknown bill is eventually released,
 * weeks later, by somebody reading an invoice. Without it the only way to free
 * the exposure would be to edit the row, which is the repair this packet
 * deliberately does not provide.
 */
export const BILLING_TRANSITIONS: Readonly<Record<BillingOutcome, readonly BillingOutcome[]>> = {
  unknown: ['none', 'settled', 'unresolved'],
  unresolved: ['settled', 'none'],
  none: [],
  settled: [],
}

/** Staying put is always allowed; moving is allowed only along an edge. */
function canAdvance<T extends string>(
  transitions: Readonly<Record<T, readonly T[]>>,
  from: T,
  to: T,
): boolean {
  if (from === to) return true
  return (transitions[from] ?? []).includes(to)
}

export function canAdvanceStatus(from: OperationStatus, to: OperationStatus): boolean {
  return canAdvance(STATUS_TRANSITIONS, from, to)
}

export function canAdvanceCancellation(from: CancellationState, to: CancellationState): boolean {
  return canAdvance(CANCELLATION_TRANSITIONS, from, to)
}

export function canAdvanceBilling(from: BillingOutcome, to: BillingOutcome): boolean {
  return canAdvance(BILLING_TRANSITIONS, from, to)
}

/**
 * Nothing moves out of these.
 *
 * `abandoned` is **absent**, and that is the point of having it: "we gave up"
 * must stay reconcilable, or the row becomes a permanent record of a question
 * nobody can answer.
 */
export function isTerminalStatus(status: OperationStatus): boolean {
  return STATUS_TRANSITIONS[status].length === 0
}

/**
 * Does this operation still hold money against the ceiling.
 *
 * The rule the whole reservation mechanism turns on: released when the bill is
 * **resolved**, not when the work stops. An `abandoned` operation with an
 * `unresolved` bill holds its exposure, so the next request is refused rather
 * than stacked on top of a cost that may yet appear on an invoice.
 */
export function isReservationHeld(billing: BillingOutcome): boolean {
  return billing !== 'settled' && billing !== 'none'
}

/**
 * May this operation be submitted again, by anybody, ever.
 *
 * `false` for `submission_unknown` and for `abandoned`, and that is the safety
 * property: an unresolved billable operation is never retried automatically. A
 * caller that wants the work anyway must establish the real outcome first,
 * which is `reconcile.ts`'s job.
 */
export function isRetryable(status: OperationStatus, billing: BillingOutcome): boolean {
  if (status !== 'failed') return false
  return !isReservationHeld(billing)
}

const STATUSES = Object.keys(STATUS_TRANSITIONS) as readonly OperationStatus[]
const CANCELLATIONS = Object.keys(CANCELLATION_TRANSITIONS) as readonly CancellationState[]
const BILLINGS = Object.keys(BILLING_TRANSITIONS) as readonly BillingOutcome[]

/**
 * Fail-closed parsers, for `content-class.ts`'s reason.
 *
 * A value arriving from the database is still a value from outside this
 * module's control — a column the migration constrains today, and a row that
 * could have been written by a build that is not this one. `null` rather than a
 * default: a default is a decision nobody made, and the one time it is wrong is
 * the time it matters.
 */
export function parseOperationStatus(value: unknown): OperationStatus | null {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value)
    ? (value as OperationStatus)
    : null
}

export function parseCancellationState(value: unknown): CancellationState | null {
  return typeof value === 'string' && (CANCELLATIONS as readonly string[]).includes(value)
    ? (value as CancellationState)
    : null
}

export function parseBillingOutcome(value: unknown): BillingOutcome | null {
  return typeof value === 'string' && (BILLINGS as readonly string[]).includes(value)
    ? (value as BillingOutcome)
    : null
}

/**
 * One durable operation, as this application reads it.
 *
 * Deliberately **not** every column: `created_at` and `updated_at` are audit
 * timestamps nothing here branches on, and a field nobody reads is a field that
 * drifts. They are in the table because an auditor needs them, and absent here
 * because no code does.
 */
export interface GenerationOperation {
  readonly id: string
  readonly workspaceId: string
  readonly idempotencyKey: string
  readonly requestFingerprint: string
  readonly contentClass: string
  readonly generationPolicy: string
  readonly provider: string
  readonly providerOperationId: string | null
  readonly status: OperationStatus
  readonly cancellation: CancellationState
  readonly billingOutcome: BillingOutcome
  readonly maxSpendUsd: number
  readonly reservedUsd: number
  readonly settledUsd: number | null
  readonly agentRunId: string | null
  readonly submittedAt: string | null
  readonly resolvedAt: string | null
}

/** A `numeric` arriving over REST is a string. `readMonthUsd`'s lesson. */
function money(value: unknown): number | null {
  if (value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/**
 * A row, or `null` if it is not one.
 *
 * Every field is checked, and a single unreadable field discards the whole row
 * rather than yielding a half-parsed operation. An operation we cannot read is
 * one we must not act on: the alternative is a reconciliation deciding what to
 * do about a status it defaulted.
 */
export function parseGenerationOperation(row: unknown): GenerationOperation | null {
  if (row === null || typeof row !== 'object') return null
  const raw = row as Record<string, unknown>

  const id = text(raw.id)
  const workspaceId = text(raw.workspace_id)
  const idempotencyKey = text(raw.idempotency_key)
  const requestFingerprint = text(raw.request_fingerprint)
  const contentClass = text(raw.content_class)
  const generationPolicy = text(raw.generation_policy)
  const provider = text(raw.provider)
  const status = parseOperationStatus(raw.status)
  const cancellation = parseCancellationState(raw.cancellation)
  const billingOutcome = parseBillingOutcome(raw.billing_outcome)
  const maxSpendUsd = money(raw.max_spend_usd)
  const reservedUsd = money(raw.reserved_usd)

  if (
    id === null ||
    workspaceId === null ||
    idempotencyKey === null ||
    requestFingerprint === null ||
    contentClass === null ||
    generationPolicy === null ||
    provider === null ||
    status === null ||
    cancellation === null ||
    billingOutcome === null ||
    maxSpendUsd === null ||
    reservedUsd === null
  ) {
    return null
  }

  return {
    id,
    workspaceId,
    idempotencyKey,
    requestFingerprint,
    contentClass,
    generationPolicy,
    provider,
    providerOperationId: text(raw.provider_operation_id),
    status,
    cancellation,
    billingOutcome,
    maxSpendUsd,
    reservedUsd,
    settledUsd: money(raw.settled_usd),
    agentRunId: text(raw.agent_run_id),
    submittedAt: text(raw.submitted_at),
    resolvedAt: text(raw.resolved_at),
  }
}
