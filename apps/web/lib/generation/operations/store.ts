/**
 * The durable half: two RPCs, and the refusals they can come back with.
 *
 * ============================================================================
 * Why every write goes through a function instead of a table
 * ============================================================================
 *
 * `generation_operations` has no insert, update or delete grant for
 * `authenticated` or `anon`, and the two `security definer` functions are
 * granted to `service_role` alone. So this module is not a repository over a
 * table — it is a client for two operations that happen to be written in SQL,
 * and that is deliberate: the reservation's correctness depends on an advisory
 * lock, a read of two tables and an insert happening in **one transaction**,
 * which is a thing a PostgREST client cannot express and a `plpgsql` function
 * can.
 *
 * ============================================================================
 * The local checks are for the message. The database is the guarantee.
 * ============================================================================
 *
 * `advanceOperation` validates the transition before it calls anything, and
 * `advance_generation_operation` validates it again. That is not belt and
 * braces for its own sake — the two do different jobs:
 *
 * - The local check gives a **typed refusal** with a sentence, so a caller can
 *   branch on `invalid_transition` rather than parse a Postgres error.
 * - The database check is what still holds when the next caller is a worker, a
 *   migration script, or a person with `psql` — none of which will have come
 *   through this file.
 *
 * `enqueue.ts` made the same argument for `jobs_one_pending_per_kind`: the read
 * upstream is "a way to say something useful", and the constraint is the
 * guarantee, because the read has a race and that race is billable.
 */

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { monthStartIso } from '../../agents/ledger'
import type { EnvLike } from '../../copilot/spend'
import { generationCapUsd, projectGenerationUsd } from '../spend'
import type { GenerationRequest } from '../types'
import { workspaceIdOf } from '../workspace-authority'
import { requestFingerprint } from './fingerprint'
import { isKnownGenerationPolicy } from './policy'
import {
  type BillingOutcome,
  canAdvanceBilling,
  canAdvanceCancellation,
  canAdvanceStatus,
  type CancellationState,
  type GenerationOperation,
  type OperationStatus,
  parseGenerationOperation,
} from './state'

/**
 * Why a reservation was refused, as a value rather than as prose.
 *
 * Each maps to one SQLSTATE the function raises, which is `delete_workspace`'s
 * rule applied to five refusals instead of one: *"the code is the contract; the
 * message is for people"*. Matching on message text would mean the prose could
 * never be reworded.
 */
export type ReservationRefusal =
  /** The caller is not a member, or the workspace does not exist. `42501`. */
  | 'unauthorised'
  /** A figure was missing, negative, or not a number. `45010`. */
  | 'invalid_amount'
  /** The projection exceeds what this request authorised. `45011`. */
  | 'over_request_limit'
  /** That key is in use for a **different** request. `45012`. */
  | 'key_conflict'
  /** Settled plus reserved plus this one would cross the ceiling. `45013`. */
  | 'cap_reached'
  /** The request itself was not reservable — a policy this build cannot act on. */
  | 'bad_request'
  /** A row came back and could not be read. Fail closed; never act on it. */
  | 'unreadable'
  /** Transport, timeout, anything else. Retryable by a human decision. */
  | 'unavailable'

export type ReservationResult =
  | {
      readonly ok: true
      readonly operation: GenerationOperation
      readonly projectedUsd: number
      /**
       * ========================================================================
       * There is deliberately no `created` flag here
       * ========================================================================
       *
       * The obvious field — "did this call make the reservation, or find it" —
       * was written, tested, and removed, because it cannot be answered
       * honestly from what the function returns. A row inserted a millisecond
       * ago and a row inserted yesterday by a process that then died are
       * **identical**: `status: 'reserved'`, `submittedAt: null`. Any flag
       * derived from the row would be a guess, and it would be wrong exactly in
       * the case that matters.
       *
       * It is also not a question a caller needs answered. "Should I submit
       * this?" is `reconcile(operation).action` — `submit` for anything
       * unsent, `poll` for something already in flight, `hold` when the money
       * is unresolved. That reads the state rather than the arrival order, and
       * it is right for a first call, a duplicate, and a restart alike.
       */
    }
  | {
      readonly ok: false
      readonly refusal: ReservationRefusal
      /** For the log. Never a prompt. */
      readonly reason: string
      /** For a person, in our voice. */
      readonly message: string
    }

/** SQLSTATE to refusal. Anything unlisted is `unavailable`, not `ok`. */
const REFUSAL_BY_SQLSTATE: Readonly<Record<string, ReservationRefusal>> = {
  '42501': 'unauthorised',
  '45010': 'invalid_amount',
  '45011': 'over_request_limit',
  '45012': 'key_conflict',
  '45013': 'cap_reached',
  // The unique index, if two transactions somehow both reach the insert. The
  // function's own lookup makes this unreachable in practice; it is mapped
  // because "unreachable" and "unhandled" must not be the same thing.
  '23505': 'key_conflict',
}

const MESSAGE_BY_REFUSAL: Readonly<Record<ReservationRefusal, string>> = {
  unauthorised: 'We could not confirm that workspace is yours.',
  invalid_amount: 'We could not read the spending limit for that request.',
  over_request_limit: 'That scene costs more than the limit set for it.',
  key_conflict: 'That request is already in progress with different settings.',
  cap_reached: 'This workspace has reached its monthly cap for generated scenes.',
  bad_request: 'We could not start that scene. Try again, or tell us if it repeats.',
  unreadable: 'We could not read that request’s record just now.',
  unavailable: 'We could not reach the queue just now. Try again shortly.',
}

function refuse(refusal: ReservationRefusal, reason: string): ReservationResult {
  return { ok: false, refusal, reason, message: MESSAGE_BY_REFUSAL[refusal] }
}

export interface ReserveOptions {
  readonly now?: Date
  readonly env?: EnvLike
  /** Which adapter will be asked. Stored so a reconciliation knows who to ask. */
  readonly provider: string
  /** Overrides the environment-driven monthly cap. Tests and nothing else. */
  readonly monthlyCapUsd?: number
}

/**
 * Reserve the budget and persist the operation — **before** anything is sent.
 *
 * The order is the point, and it is the one thing a process crash cannot undo:
 * a row exists, with an exposure against it, from before the provider was
 * contacted. A submission whose response is lost therefore leaves evidence
 * rather than silence, which is what makes the "unknown outcome" state
 * reachable instead of theoretical.
 *
 * Returns a refusal rather than throwing, for `SpendDecision`'s reason: a cap
 * saying no is a control working, and rendering it as an error would teach the
 * reader to distrust it.
 */
export async function reserveGeneration(
  client: SupabaseClient,
  request: GenerationRequest,
  options: ReserveOptions,
): Promise<ReservationResult> {
  // Fail closed on the two security-critical fields before anything durable
  // happens. `workspaceIdOf` throws on an unauthorised workspace — that is not
  // a refusal a caller may handle, because a request that could not have been
  // built by a legitimate caller is not a request.
  const workspaceId = workspaceIdOf(request.workspace)

  if (!isKnownGenerationPolicy(request.generationPolicy)) {
    return refuse(
      'bad_request',
      `the request named generation policy ${String(request.generationPolicy)}, which this build cannot act on`,
    )
  }

  if (typeof request.idempotencyKey !== 'string' || request.idempotencyKey.length < 8) {
    return refuse(
      'bad_request',
      'the request carried no usable idempotency key, so a duplicate could not be recognised',
    )
  }

  const now = options.now ?? new Date()
  const env = options.env ?? process.env
  const projectedUsd = projectGenerationUsd(request)
  const capUsd = options.monthlyCapUsd ?? generationCapUsd(env)

  const result = await client.rpc('reserve_generation', {
    p_workspace_id: workspaceId,
    p_idempotency_key: request.idempotencyKey,
    p_request_fingerprint: requestFingerprint(request),
    p_content_class: request.contentClass,
    p_generation_policy: request.generationPolicy,
    p_provider: options.provider,
    p_max_spend_usd: request.maxSpendUsd,
    p_projected_usd: projectedUsd,
    p_monthly_cap_usd: capUsd,
    p_month_start: monthStartIso(now),
  })

  if (result.error) {
    const code = typeof result.error.code === 'string' ? result.error.code : ''
    const refusal = REFUSAL_BY_SQLSTATE[code] ?? 'unavailable'

    // The database's own sentence, which is safe to log: these messages are
    // written in the migration and carry figures, never prompts.
    return refuse(
      refusal,
      `reserve_generation refused (${code || 'no code'}): ${result.error.message}`,
    )
  }

  const operation = parseGenerationOperation(rowOf(result.data))
  if (operation === null) {
    return refuse('unreadable', 'reserve_generation returned a row this build could not read')
  }

  return { ok: true, operation, projectedUsd }
}

/** A `returns <table>` RPC comes back as a row, or as an array of one. */
function rowOf(data: unknown): unknown {
  return Array.isArray(data) ? (data[0] ?? null) : data
}

/** What one advance may change. Every field absent means "leave it". */
export interface OperationChange {
  readonly status?: OperationStatus
  readonly providerOperationId?: string
  readonly cancellation?: CancellationState
  readonly billingOutcome?: BillingOutcome
  readonly settledUsd?: number
  readonly agentRunId?: string
}

export type AdvanceRefusal =
  | 'invalid_transition'
  | 'invalid_amount'
  | 'already_settled'
  | 'not_found'
  | 'unauthorised'
  | 'unreadable'
  | 'unavailable'

export type AdvanceResult =
  | { readonly ok: true; readonly operation: GenerationOperation }
  | { readonly ok: false; readonly refusal: AdvanceRefusal; readonly reason: string }

const ADVANCE_REFUSAL_BY_SQLSTATE: Readonly<Record<string, AdvanceRefusal>> = {
  '42501': 'unauthorised',
  '45010': 'invalid_amount',
  '45014': 'not_found',
  '45015': 'invalid_transition',
  '45016': 'invalid_transition',
  '45017': 'invalid_transition',
  '45018': 'already_settled',
  '45019': 'invalid_amount',
}

function advanceRefusal(refusal: AdvanceRefusal, reason: string): AdvanceResult {
  return { ok: false, refusal, reason }
}

/**
 * Move one operation along, with the transition checked twice.
 *
 * Takes the operation rather than its id, which is what lets the local check
 * exist at all: validating a transition needs to know where it starts. A caller
 * holding a stale copy is refused by the **database**, because the function
 * re-reads the row `for update` before it decides.
 */
export async function advanceOperation(
  client: SupabaseClient,
  operation: GenerationOperation,
  change: OperationChange,
): Promise<AdvanceResult> {
  const status = change.status ?? operation.status
  const cancellation = change.cancellation ?? operation.cancellation
  const billingOutcome = change.billingOutcome ?? operation.billingOutcome

  if (!canAdvanceStatus(operation.status, status)) {
    return advanceRefusal(
      'invalid_transition',
      `an operation cannot go from ${operation.status} to ${status}`,
    )
  }

  if (!canAdvanceCancellation(operation.cancellation, cancellation)) {
    return advanceRefusal(
      'invalid_transition',
      `a cancellation cannot go from ${operation.cancellation} to ${cancellation}`,
    )
  }

  if (!canAdvanceBilling(operation.billingOutcome, billingOutcome)) {
    return advanceRefusal(
      'invalid_transition',
      `a billing outcome cannot go from ${operation.billingOutcome} to ${billingOutcome}`,
    )
  }

  if (change.settledUsd !== undefined) {
    if (!Number.isFinite(change.settledUsd) || change.settledUsd < 0) {
      return advanceRefusal(
        'invalid_amount',
        `a settled cost of ${String(change.settledUsd)} is not a spendable figure`,
      )
    }

    if (operation.settledUsd !== null && operation.settledUsd !== change.settledUsd) {
      return advanceRefusal(
        'already_settled',
        `this operation settled at $${operation.settledUsd} and cannot settle again at $${change.settledUsd}`,
      )
    }
  }

  if (
    billingOutcome === 'settled' &&
    change.settledUsd === undefined &&
    operation.settledUsd === null
  ) {
    return advanceRefusal('invalid_amount', 'a settled operation needs a figure')
  }

  const result = await client.rpc('advance_generation_operation', {
    p_operation_id: operation.id,
    p_status: change.status ?? null,
    p_provider_operation_id: change.providerOperationId ?? null,
    p_cancellation: change.cancellation ?? null,
    p_billing_outcome: change.billingOutcome ?? null,
    p_settled_usd: change.settledUsd ?? null,
    p_agent_run_id: change.agentRunId ?? null,
  })

  if (result.error) {
    const code = typeof result.error.code === 'string' ? result.error.code : ''
    const refusal = ADVANCE_REFUSAL_BY_SQLSTATE[code] ?? 'unavailable'
    return advanceRefusal(refusal, `advance refused (${code || 'no code'}): ${result.error.message}`)
  }

  const advanced = parseGenerationOperation(rowOf(result.data))
  if (advanced === null) {
    return advanceRefusal('unreadable', 'the advance returned a row this build could not read')
  }

  return { ok: true, operation: advanced }
}

// ===========================================================================
// The intents
// ===========================================================================
//
// Each is a named combination of fields rather than a passthrough, and the
// combination is the content: `abandonOperation` sets an **unresolved** bill
// because that is what giving up means, and `settleSucceeded` sets the figure
// and the ledger link together because a cost with no row behind it is a number
// nobody can check. A caller reaching for `advanceOperation` directly has to
// choose those pairings itself, which is the mistake these exist to remove.

/** The provider took it and told us its id. */
export function recordSubmission(
  client: SupabaseClient,
  operation: GenerationOperation,
  providerOperationId: string,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, {
    status: 'submitted',
    providerOperationId,
  })
}

/**
 * The request left and we have no id to ask about.
 *
 * **The fail-closed state.** No retry follows from this, by design: a second
 * submission would be a second billable job for one request, and we cannot tell
 * whether the first one is running. The bill is `unresolved`, so the
 * reservation is **held** rather than released.
 */
export function recordSubmissionUnknown(
  client: SupabaseClient,
  operation: GenerationOperation,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, {
    status: 'submission_unknown',
    billingOutcome: 'unresolved',
  })
}

/** It finished, we know the figure, and the ledger row is written. */
export function settleSucceeded(
  client: SupabaseClient,
  operation: GenerationOperation,
  settledUsd: number,
  agentRunId?: string,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, {
    status: 'succeeded',
    billingOutcome: 'settled',
    settledUsd,
    agentRunId,
  })
}

/**
 * A rule said no, and a refusal costs nothing.
 *
 * `billingOutcome: 'none'` is **an assumption we have written down and never
 * verified against an invoice** — the standing limitation in the GEN evidence
 * log. It is encoded here rather than spread across callers so that the day it
 * turns out to be wrong, there is one place to change.
 */
export function settleRefused(
  client: SupabaseClient,
  operation: GenerationOperation,
  agentRunId?: string,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, {
    status: 'refused',
    billingOutcome: 'none',
    settledUsd: 0,
    agentRunId,
  })
}

/** Ours or the network's, with nothing billed. The retryable ending. */
export function settleFailed(
  client: SupabaseClient,
  operation: GenerationOperation,
  agentRunId?: string,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, {
    status: 'failed',
    billingOutcome: 'none',
    settledUsd: 0,
    agentRunId,
  })
}

/**
 * We stopped waiting. Not a cancellation, and not a failure.
 *
 * The three facts, written as three fields: the work is `abandoned`, the
 * cancellation column is **left alone** because nothing was confirmed, and the
 * bill is `unresolved` because the job may well have completed and been
 * charged. The reservation stays held, which is the only honest accounting of
 * "we do not know".
 */
export function abandonOperation(
  client: SupabaseClient,
  operation: GenerationOperation,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, {
    status: 'abandoned',
    billingOutcome: 'unresolved',
  })
}

/** We asked. Says nothing about whether it worked. */
export function requestCancellation(
  client: SupabaseClient,
  operation: GenerationOperation,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, { cancellation: 'requested' })
}

/**
 * The provider confirmed it.
 *
 * **Only** for a caller holding that confirmation. Our xAI adapter implements
 * no cancel call, so nothing in this repository reaches this function today —
 * `recordCancellationUnsupported` is what that provider's path uses, and
 * `reconcile.ts` will not produce a confirmation it was not given.
 */
export function confirmCancellation(
  client: SupabaseClient,
  operation: GenerationOperation,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, { status: 'cancelled', cancellation: 'confirmed' })
}

/** We asked and the provider has no way to oblige. */
export function recordCancellationUnsupported(
  client: SupabaseClient,
  operation: GenerationOperation,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, { cancellation: 'unsupported' })
}

/** A bill finally established, days or weeks later. Releases the exposure. */
export function resolveBilling(
  client: SupabaseClient,
  operation: GenerationOperation,
  settledUsd: number,
  agentRunId?: string,
): Promise<AdvanceResult> {
  return advanceOperation(client, operation, {
    billingOutcome: 'settled',
    settledUsd,
    agentRunId,
  })
}

// ===========================================================================
// The reads
// ===========================================================================

/**
 * The operation behind a key, or `null`.
 *
 * What a process does **first** after a restart: it holds a key and needs to
 * know whether that work already exists before it considers doing it again.
 */
export async function findOperationByKey(
  client: SupabaseClient,
  workspaceId: string,
  idempotencyKey: string,
): Promise<GenerationOperation | null> {
  const result = await client
    .from('generation_operations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle()

  if (result.error) {
    console.error('[generation] could not read a generation operation', result.error.message)
    return null
  }

  return parseGenerationOperation(result.data)
}

/**
 * Everything in this workspace that has not finished.
 *
 * The sweep's input. Oldest first, because the longest-outstanding operation is
 * the one holding exposure for the longest and the one most likely to have a
 * real answer waiting at the provider.
 */
export async function listUnresolvedOperations(
  client: SupabaseClient,
  workspaceId: string,
): Promise<readonly GenerationOperation[]> {
  const result = await client
    .from('generation_operations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .in('status', ['reserved', 'submitted', 'submission_unknown', 'abandoned'])
    .order('created_at', { ascending: true })

  if (result.error) {
    console.error('[generation] could not list unresolved operations', result.error.message)
    return []
  }

  // A row that will not parse is **dropped rather than guessed**, and the drop
  // is logged. Returning a half-read operation would hand the reconciler a
  // status it defaulted, which is how an unresolved bill gets released.
  return (result.data ?? [])
    .map((row) => parseGenerationOperation(row))
    .filter((operation): operation is GenerationOperation => operation !== null)
}
