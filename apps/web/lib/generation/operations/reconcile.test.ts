/**
 * Every state a sweep can find, and the one decision it is allowed to make.
 *
 * The table-driven cases are the point of the file: a reconciler is only as
 * good as the states nobody thought about, so every combination of status,
 * cancellation, billing outcome and known-or-unknown provider id that the
 * lifecycle can produce has a row here. The ones that must come back `hold`
 * are listed explicitly rather than falling out of a default — a fail-closed
 * branch nothing asserts is a branch somebody will narrow.
 */

import { describe, expect, test } from 'vitest'

import { GENERATION_POLICY_VERSION } from './policy'
import { partitionReconciliations, PROVIDER_CANCELLATION, reconcile } from './reconcile'
import type {
  BillingOutcome,
  CancellationState,
  GenerationOperation,
  OperationStatus,
} from './state'

const BASE: GenerationOperation = {
  id: '00000000-0000-4000-9000-000000000001',
  workspaceId: '00000000-0000-4000-8000-000000000001',
  idempotencyKey: 'reconcile-fixture-key',
  requestFingerprint: 'a'.repeat(64),
  contentClass: 'preview_only',
  generationPolicy: GENERATION_POLICY_VERSION,
  provider: 'xai',
  providerOperationId: null,
  status: 'reserved',
  cancellation: 'none',
  billingOutcome: 'unknown',
  maxSpendUsd: 0.5,
  reservedUsd: 0.12,
  settledUsd: null,
  agentRunId: null,
  submittedAt: null,
  resolvedAt: null,
}

function operation(overrides: Partial<GenerationOperation> = {}): GenerationOperation {
  return { ...BASE, ...overrides }
}

describe('what we know about a provider', () => {
  test('every adapter in this repository is unable to cancel', () => {
    // Not a placeholder. `providers/xai.ts` makes three calls — submit, poll,
    // download — and none of them cancels anything, so `confirmed` would be a
    // claim with nothing behind it.
    expect(PROVIDER_CANCELLATION.xai).toBe('unsupported')
    expect(PROVIDER_CANCELLATION.canned).toBe('unsupported')
  })

  test('a provider nobody has described is held, not guessed', () => {
    const unknown = operation({ provider: 'someone-new', status: 'submitted' })

    expect(reconcile(unknown).action).toBe('hold')
    expect(reconcile(unknown).reason).toContain('no described capabilities')
  })
})

describe('rules this build cannot name', () => {
  test('an operation authorised under an older policy is held', () => {
    const stale = operation({ generationPolicy: 'publication-policy/15.2' })

    // First in precedence, deliberately: a reservation granted under a ceiling
    // or a class that no longer means what it meant must not be advanced by
    // code that cannot say which rules applied.
    expect(reconcile(stale).action).toBe('hold')
    expect(reconcile(stale).reason).toContain('publication-policy/15.2')
  })

  test('the policy check beats everything else, including a clean submit', () => {
    const stale = operation({ generationPolicy: 'nonsense', status: 'reserved' })

    expect(reconcile(stale).action).toBe('hold')
  })
})

describe('the ordinary resume', () => {
  test('reserved and unsent means submit', () => {
    expect(reconcile(operation()).action).toBe('submit')
  })

  test('a restarted process reaches the same decision as the one that died', () => {
    // There is nothing in the decision that depends on *who* is asking, which
    // is the property that makes a restart safe: the row says everything.
    const found = operation({ submittedAt: null })

    expect(reconcile(found)).toEqual(reconcile({ ...found }))
    expect(reconcile(found).action).toBe('submit')
  })
})

describe('a remote job we can ask about', () => {
  test.each(['submitted', 'submission_unknown', 'abandoned'] as const)(
    '%s with a known id means poll',
    (status) => {
      const known = operation({ status, providerOperationId: 'req-1' })

      expect(reconcile(known).action).toBe('poll')
    },
  )

  test('a local timeout on a known job is still answerable', () => {
    // The valuable case, and the reason `abandoned` is not terminal: we stopped
    // waiting, we kept the id, and the provider still knows what happened.
    const timedOut = operation({
      status: 'abandoned',
      providerOperationId: 'req-1',
      billingOutcome: 'unresolved',
    })

    const plan = reconcile(timedOut)
    expect(plan.action).toBe('poll')
    expect(plan.reservationHeld).toBe(true)
  })
})

describe('a remote job we cannot ask about', () => {
  test('a lost submission response is held, never retried', () => {
    const lost = operation({
      status: 'submission_unknown',
      providerOperationId: null,
      billingOutcome: 'unresolved',
    })

    const plan = reconcile(lost)

    // The expensive failure this prevents: a retry buying a second billable
    // job for one request, discovered on an invoice a month later.
    expect(plan.action).toBe('hold')
    expect(plan.reservationHeld).toBe(true)
    expect(plan.reason).toContain('no provider operation id')
  })

  test('an abandoned job with no id is held', () => {
    const lost = operation({
      status: 'abandoned',
      providerOperationId: null,
      billingOutcome: 'unresolved',
    })

    expect(reconcile(lost).action).toBe('hold')
  })

  test('nothing in the decision ever says retry', () => {
    // There is no `retry` action, and that is the design. A retry is a **new
    // operation with a new idempotency key**, chosen by a caller that has
    // established what the first attempt did.
    const actions = new Set(
      (
        [
          'reserved',
          'submitted',
          'submission_unknown',
          'succeeded',
          'refused',
          'failed',
          'cancelled',
          'abandoned',
        ] as OperationStatus[]
      ).flatMap((status) =>
        (['unknown', 'none', 'settled', 'unresolved'] as BillingOutcome[]).map(
          (billingOutcome) => reconcile(operation({ status, billingOutcome })).action,
        ),
      ),
    )

    expect([...actions].sort()).toEqual(['hold', 'none', 'submit'])
  })
})

describe('cancellation, and who is entitled to claim it', () => {
  test('asked for before submission is ours to honour', () => {
    const asked = operation({ status: 'reserved', cancellation: 'requested' })

    const plan = reconcile(asked)
    expect(plan.action).toBe('cancel_before_submission')
    expect(plan.reason).toContain('nothing can have been billed')
  })

  test('asked for after submission can only be recorded as unsupported', () => {
    const asked = operation({
      status: 'submitted',
      providerOperationId: 'req-1',
      cancellation: 'requested',
    })

    // Not `cancelled`, and not `confirmed`. The most we know is that we asked
    // and this provider offers no way to stop a job in flight.
    expect(reconcile(asked).action).toBe('record_cancellation_unsupported')
  })

  test('an unsupported cancellation does not stop the operation being reconciled', () => {
    const recorded = operation({
      status: 'submitted',
      providerOperationId: 'req-1',
      cancellation: 'unsupported',
    })

    // The second pass: having recorded what we could, the job is still in
    // flight and still worth asking about.
    expect(reconcile(recorded).action).toBe('poll')
  })

  test('a confirmed cancellation with the bill resolved is finished', () => {
    const confirmed = operation({
      status: 'cancelled',
      cancellation: 'confirmed',
      billingOutcome: 'none',
      reservedUsd: 0,
      settledUsd: 0,
    })

    const plan = reconcile(confirmed)
    expect(plan.action).toBe('none')
    expect(plan.reservationHeld).toBe(false)
  })

  test('a confirmed cancellation with an unresolved bill is not finished', () => {
    const confirmed = operation({
      status: 'cancelled',
      cancellation: 'confirmed',
      billingOutcome: 'unresolved',
      providerOperationId: 'req-1',
    })

    // Cancelled is not the same as free. If the bill is unknown the exposure
    // is still held, and the operation is still worth asking about.
    expect(reconcile(confirmed).reservationHeld).toBe(true)
    expect(reconcile(confirmed).action).toBe('poll')
  })
})

describe('endings that need nothing further', () => {
  test.each([
    ['a settled success', { status: 'succeeded', billingOutcome: 'settled', settledUsd: 0.12 }],
    ['a provider refusal', { status: 'refused', billingOutcome: 'none', settledUsd: 0 }],
    ['a failure that cost nothing', { status: 'failed', billingOutcome: 'none', settledUsd: 0 }],
  ] as const)('%s is done', (_label, overrides) => {
    const done = operation({ ...overrides, reservedUsd: 0 } as Partial<GenerationOperation>)

    const plan = reconcile(done)
    expect(plan.action).toBe('none')
    expect(plan.reservationHeld).toBe(false)
  })

  test('a succeeded operation whose bill is still open is not done', () => {
    const open = operation({
      status: 'succeeded',
      billingOutcome: 'unresolved',
      providerOperationId: 'req-1',
    })

    expect(reconcile(open).action).toBe('poll')
    expect(reconcile(open).reservationHeld).toBe(true)
  })

  test('a failed operation with an unknown bill is not done either', () => {
    const open = operation({ status: 'failed', billingOutcome: 'unknown' })

    // `failed` is only an ending when the money is resolved. With the bill
    // unknown and no id to ask about, a person decides.
    expect(reconcile(open).action).toBe('hold')
  })
})

describe('reporting a sweep without hiding half of it', () => {
  test('splits what a machine may act on from what it may not', () => {
    const operations = [
      operation({ id: 'a', status: 'reserved' }),
      operation({ id: 'b', status: 'submitted', providerOperationId: 'req-1' }),
      operation({ id: 'c', status: 'submission_unknown', billingOutcome: 'unresolved' }),
      operation({ id: 'd', status: 'succeeded', billingOutcome: 'settled', settledUsd: 0.1 }),
      operation({ id: 'e', generationPolicy: 'publication-policy/15.2' }),
    ]

    const { actionable, held } = partitionReconciliations(operations)

    expect(actionable.map(({ operation: row }) => row.id)).toEqual(['a', 'b'])
    // Both held rows are visible, which is the point: a sweep that silently
    // skipped them would read as a sweep that handled everything.
    expect(held.map(({ operation: row }) => row.id)).toEqual(['c', 'e'])
  })

  test('an empty sweep is two empty lists, not an error', () => {
    expect(partitionReconciliations([])).toEqual({ actionable: [], held: [] })
  })

  test.each(['succeeded', 'refused'] as const)(
    'a finished %s operation appears in neither list',
    (status) => {
      const done = operation({
        status,
        billingOutcome: 'settled',
        settledUsd: 0.1,
        reservedUsd: 0,
      })

      const { actionable, held } = partitionReconciliations([done])

      expect(actionable).toEqual([])
      expect(held).toEqual([])
    },
  )
})

describe('the reservation flag travels with every decision', () => {
  test.each([
    ['unknown', true],
    ['unresolved', true],
    ['settled', false],
    ['none', false],
  ] as const)('a %s bill reports held: %s', (billingOutcome, held) => {
    const row = operation({
      billingOutcome: billingOutcome as BillingOutcome,
      settledUsd: billingOutcome === 'settled' ? 0.1 : null,
    })

    expect(reconcile(row).reservationHeld).toBe(held)
  })

  test('a held reservation is reported even when the action is hold', () => {
    const lost = operation({ status: 'submission_unknown', billingOutcome: 'unresolved' })

    const plan = reconcile(lost)
    expect(plan.action).toBe('hold')
    expect(plan.reservationHeld).toBe(true)
  })
})

describe('cancellation states that cannot be acted on further', () => {
  test.each(['confirmed', 'unsupported'] as const)(
    'a %s cancellation is not asked about again',
    (cancellation) => {
      const row = operation({
        status: 'submitted',
        providerOperationId: 'req-1',
        cancellation: cancellation as CancellationState,
      })

      expect(reconcile(row).action).toBe('poll')
    },
  )
})
