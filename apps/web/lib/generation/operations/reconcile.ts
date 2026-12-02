/**
 * What to do about an operation you found, rather than started.
 *
 * ============================================================================
 * The question this answers
 * ============================================================================
 *
 * A process restarts. A sweep runs. Either way the code is now looking at a row
 * it did not create, and the only safe default is to do nothing. This module
 * turns "a row in some state" into one of six decisions, as a **pure function**
 * — no client, no clock, no provider — so that every branch can be exercised by
 * a test rather than by arranging a crash.
 *
 * ============================================================================
 * The rule that shapes all of it
 * ============================================================================
 *
 * **An unresolved billable operation is never retried automatically.** Not
 * once, not with backoff, not "probably fine". The expensive failure is not a
 * scene nobody got — it is two scenes billed for one request, discovered on an
 * invoice a month later, which is exactly the shape of failure this codebase
 * keeps writing down: *"the scan works, the cap says there is room, and the
 * bill is larger than the ceiling. That failure has no error attached to it."*
 *
 * So `hold` is the answer whenever the honest state of knowledge is "we do not
 * know what we were charged for", and `hold` means a person decides. It is not
 * a failure mode; it is the mode this is for.
 *
 * ============================================================================
 * Several passes, by design
 * ============================================================================
 *
 * `reconcile` returns **one** action. An operation needing two changes — record
 * that a cancellation cannot be honoured, then establish what happened — takes
 * two passes, and that is deliberate: each pass writes one fact it has evidence
 * for, so a sweep interrupted halfway has still only recorded things that are
 * true.
 */

import { isKnownGenerationPolicy } from './policy'
import { type GenerationOperation, isReservationHeld, isTerminalStatus } from './state'

/**
 * What a provider lets us do about a job in flight.
 *
 * ============================================================================
 * Everything we have implemented is `unsupported`, and that is not a placeholder
 * ============================================================================
 *
 * `providers/xai.ts` makes three calls: submit, poll, download. There is **no
 * cancel call in it**, so "cancel this job" is something we cannot do, and
 * recording `confirmed` for an xAI operation would be a claim with nothing
 * behind it. `unsupported` is the accurate value and the honest one.
 *
 * Read precisely: this describes **our adapter's capability**, not a claim
 * about the vendor's whole API. If xAI exposes cancellation and we implement
 * it, this entry changes and `confirmCancellation` gains its first caller.
 *
 * An unlisted provider is not assumed to be either — `reconcile` holds, because
 * deciding what to do about a provider nobody has described is the thing a
 * person is for.
 */
export const PROVIDER_CANCELLATION: Readonly<Record<string, 'unsupported'>> = {
  xai: 'unsupported',
  canned: 'unsupported',
}

export type ReconciliationAction =
  /** Nothing has been sent. Go ahead and submit. */
  | 'submit'
  /** We hold a provider operation id. Ask the provider what happened. */
  | 'poll'
  /**
   * Cancel it ourselves, because it never left.
   *
   * The one cancellation we are genuinely the authority on: a request that was
   * reserved and never submitted cannot have been billed, so it can be closed
   * with `billingOutcome: 'none'` without claiming the provider did anything.
   */
  | 'cancel_before_submission'
  /** We were asked to cancel something this provider gives us no way to stop. */
  | 'record_cancellation_unsupported'
  /**
   * A person decides. **Never** an automatic retry.
   *
   * Reached whenever the money is unresolved and there is no way to find out —
   * a lost submission response, an abandoned job with no provider id, a policy
   * version this build does not recognise, a provider nobody has described.
   */
  | 'hold'
  /** Finished and resolved. Nothing to do, and nothing owed. */
  | 'none'

export interface Reconciliation {
  readonly action: ReconciliationAction
  /** Why, in words, for the log. Never a prompt. */
  readonly reason: string
  /** Whether this operation is still holding money against the ceiling. */
  readonly reservationHeld: boolean
}

function decision(
  action: ReconciliationAction,
  reason: string,
  operation: GenerationOperation,
): Reconciliation {
  return { action, reason, reservationHeld: isReservationHeld(operation.billingOutcome) }
}

/**
 * The decision, in precedence order.
 *
 * The order is the safety argument, so it is worth reading top to bottom: the
 * two checks that can produce `hold` on grounds of *ignorance* come first, so
 * no later branch can act on an operation this build does not understand.
 */
export function reconcile(operation: GenerationOperation): Reconciliation {
  // 1. Rules we do not know. An operation authorised under a policy version
  //    this build cannot name must not be advanced by it — the reservation may
  //    have been granted under a ceiling or a class that no longer means what
  //    it meant. Fail closed, and loudly enough that somebody looks.
  if (!isKnownGenerationPolicy(operation.generationPolicy)) {
    return decision(
      'hold',
      `this operation was authorised under policy ${operation.generationPolicy}, which this build cannot act on`,
      operation,
    )
  }

  // 2. A provider nobody has described. We do not know whether it can be
  //    polled or cancelled, so we do neither.
  if (PROVIDER_CANCELLATION[operation.provider] === undefined) {
    return decision(
      'hold',
      `provider ${operation.provider} has no described capabilities, so neither polling nor cancellation is safe`,
      operation,
    )
  }

  // 3. Finished and paid for.
  if (isTerminalStatus(operation.status) && !isReservationHeld(operation.billingOutcome)) {
    return decision('none', `${operation.status}, and the bill is resolved`, operation)
  }

  // A `failed` operation with nothing billed is finished too, even though the
  // status is not terminal: a retry is a **new operation with a new key**, not
  // a second life for this one, so there is nothing left to do here.
  if (operation.status === 'failed' && !isReservationHeld(operation.billingOutcome)) {
    return decision(
      'none',
      'failed with nothing billed; a retry is a new operation with a new key',
      operation,
    )
  }

  // 4. A cancellation we were asked for.
  //
  //    Before submission we are the authority: it never left, so it cannot have
  //    been billed, and closing it is honest. After submission we are not —
  //    the most we can record is that this provider gives us no way to stop it,
  //    and the next pass establishes what actually happened.
  if (operation.cancellation === 'requested') {
    if (operation.status === 'reserved') {
      return decision(
        'cancel_before_submission',
        'cancellation was asked for before anything was submitted, so nothing can have been billed',
        operation,
      )
    }

    return decision(
      'record_cancellation_unsupported',
      `cancellation was asked for, and ${operation.provider} offers no way to stop a job in flight`,
      operation,
    )
  }

  // 5. Reserved and unsent. The ordinary resume: the budget is held, the row
  //    exists, nothing external has happened.
  if (operation.status === 'reserved') {
    return decision('submit', 'reserved and never submitted', operation)
  }

  // 6. We know its remote id, so we can ask.
  //
  //    This covers `abandoned` as well as `submitted`, and that is the point of
  //    keeping `abandoned` non-terminal: "we stopped waiting" plus "we know the
  //    id" is a question with an answer, and asking it is how an unresolved
  //    bill becomes a settled one.
  if (operation.providerOperationId !== null) {
    return decision('poll', `${operation.status}, and the provider operation id is known`, operation)
  }

  // 7. Everything left is the fail-closed case, and the two that get here are
  //    the ones worth naming: a submission whose response was lost, and an
  //    abandoned job we never got an id for. In both, the request may be
  //    running and billable at the provider and we have nothing to ask about
  //    it with. Our adapters offer no lookup by idempotency key, so there is no
  //    second route to the answer.
  return decision(
    'hold',
    `${operation.status} with no provider operation id, so the outcome cannot be established automatically`,
    operation,
  )
}

/**
 * The subset of a sweep that a machine may act on.
 *
 * Separated from `reconcile` so the count of held operations is visible rather
 * than implied: a sweep that silently skipped twelve rows and processed three
 * reads as a sweep that processed everything. The caller logs both numbers.
 */
export function partitionReconciliations(operations: readonly GenerationOperation[]): {
  readonly actionable: readonly { operation: GenerationOperation; plan: Reconciliation }[]
  readonly held: readonly { operation: GenerationOperation; plan: Reconciliation }[]
} {
  const planned = operations.map((operation) => ({ operation, plan: reconcile(operation) }))

  return {
    actionable: planned.filter(({ plan }) => plan.action !== 'hold' && plan.action !== 'none'),
    held: planned.filter(({ plan }) => plan.action === 'hold'),
  }
}
