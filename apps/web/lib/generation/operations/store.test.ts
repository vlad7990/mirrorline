/**
 * The reliability scenarios, against a fake that behaves like the functions.
 *
 * ============================================================================
 * Read this before trusting a green run
 * ============================================================================
 *
 * The client below is a **simulation of the two SQL functions' contract**, not
 * Postgres. What it can prove:
 *
 * - the store maps each SQLSTATE to the right refusal, so a cap reached is
 *   never mistaken for a transport failure;
 * - the local transition checks refuse what they should;
 * - each named intent writes the **combination** of fields it claims to —
 *   `abandonOperation` leaving an unresolved bill, `settleSucceeded` releasing
 *   the reservation, and so on;
 * - the sequences in the directive hold end to end at the application level.
 *
 * What it **cannot** prove, and nothing in this file should be read as
 * proving:
 *
 * - that `pg_advisory_xact_lock` serialises two real transactions;
 * - that the unique index rejects the second concurrent insert;
 * - that RLS and the function grants hold against a real `anon` or
 *   `authenticated` role;
 * - that `numeric` arithmetic and the check constraints behave as assumed.
 *
 * Those are `generation-operations.db.test.ts`, which needs a real instance and
 * has **not been run** — the migration is not applied anywhere. The fake also
 * shares the transition tables with the code under test, so it cannot catch a
 * disagreement between TypeScript and SQL; `state.test.ts` reads the migration
 * for that.
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, test } from 'vitest'

import {
  FIXTURE_WORKSPACE_ID,
  fixtureAuthority,
  OTHER_FIXTURE_WORKSPACE_ID,
} from '../authority-fixtures'
import type { BrandKit, GenerationRequest } from '../types'
import { GENERATION_POLICY_VERSION } from './policy'
import { reconcile } from './reconcile'
import {
  BILLING_TRANSITIONS,
  CANCELLATION_TRANSITIONS,
  type GenerationOperation,
  STATUS_TRANSITIONS,
} from './state'
import {
  abandonOperation,
  advanceOperation,
  confirmCancellation,
  findOperationByKey,
  listUnresolvedOperations,
  recordCancellationUnsupported,
  recordSubmission,
  recordSubmissionUnknown,
  requestCancellation,
  reserveGeneration,
  resolveBilling,
  settleFailed,
  settleRefused,
  settleSucceeded,
} from './store'

const WORKSPACE = await fixtureAuthority()
const OTHER_WORKSPACE = await fixtureAuthority(OTHER_FIXTURE_WORKSPACE_ID)

const BRAND: BrandKit = { brandName: null, look: null, captionStyle: null, avoid: [] }
const NOW = new Date('2026-12-01T19:00:00.000Z')

function requestFor(
  overrides: Partial<GenerationRequest> = {},
  workspace = WORKSPACE,
): GenerationRequest {
  return {
    workspace,
    idempotencyKey: 'store-fixture-key-1',
    generationPolicy: GENERATION_POLICY_VERSION,
    beat: { ideaTitle: 'Morning bake', label: 'Hook' },
    prompt: 'A worn tennis ball on wet grass',
    brand: BRAND,
    kind: 'clip',
    // Four seconds of 720p is $0.12 at the Lite rate.
    seconds: 4,
    aspectRatio: '9:16',
    resolution: '720p',
    contentClass: 'preview_only',
    maxSpendUsd: 0.5,
    ...overrides,
  }
}

// ===========================================================================
// The fake
// ===========================================================================

interface Row {
  id: string
  workspace_id: string
  idempotency_key: string
  request_fingerprint: string
  content_class: string
  generation_policy: string
  provider: string
  provider_operation_id: string | null
  status: string
  cancellation: string
  billing_outcome: string
  max_spend_usd: string
  reserved_usd: string
  settled_usd: string | null
  agent_run_id: string | null
  created_at: string
  submitted_at: string | null
  resolved_at: string | null
}

interface PostgresError {
  readonly code: string
  readonly message: string
}

class FakeDatabase {
  readonly rows: Row[] = []
  /** `agent_runs` for this month, summed by workspace. */
  readonly settled = new Map<string, number>()
  /** Every RPC, in order, so a test can assert what was *not* called. */
  readonly calls: { name: string; args: Record<string, unknown> }[] = []
  private sequence = 0
  /** Raised by the next RPC instead of acting, for the transport cases. */
  nextError: PostgresError | null = null
  /** Returned by the next RPC instead of a row, for the unreadable case. */
  nextRow: unknown = undefined

  settleLedger(workspaceId: string, usd: number): void {
    this.settled.set(workspaceId, (this.settled.get(workspaceId) ?? 0) + usd)
  }

  private id(): string {
    this.sequence += 1
    return `00000000-0000-4000-9000-${String(this.sequence).padStart(12, '0')}`
  }

  reserve(args: Record<string, unknown>): { data: unknown; error: PostgresError | null } {
    const workspaceId = String(args.p_workspace_id)
    const key = String(args.p_idempotency_key)
    const fingerprint = String(args.p_request_fingerprint)
    const projected = Number(args.p_projected_usd)
    const maxSpend = Number(args.p_max_spend_usd)
    const cap = Number(args.p_monthly_cap_usd)

    if (![projected, maxSpend, cap].every(Number.isFinite) || projected < 0 || cap <= 0) {
      return { data: null, error: { code: '45010', message: 'not a spendable figure' } }
    }

    if (projected > maxSpend) {
      return { data: null, error: { code: '45011', message: 'over the authorised maximum' } }
    }

    const existing = this.rows.find(
      (row) => row.workspace_id === workspaceId && row.idempotency_key === key,
    )

    if (existing) {
      if (existing.request_fingerprint !== fingerprint) {
        return { data: null, error: { code: '45012', message: 'key in use for another request' } }
      }
      return { data: existing, error: null }
    }

    const reserved = this.rows
      .filter((row) => row.workspace_id === workspaceId && Number(row.reserved_usd) > 0)
      .reduce((total, row) => total + Number(row.reserved_usd), 0)

    if ((this.settled.get(workspaceId) ?? 0) + reserved + projected > cap) {
      return { data: null, error: { code: '45013', message: 'the monthly ceiling' } }
    }

    const row: Row = {
      id: this.id(),
      workspace_id: workspaceId,
      idempotency_key: key,
      request_fingerprint: fingerprint,
      content_class: String(args.p_content_class),
      generation_policy: String(args.p_generation_policy),
      provider: String(args.p_provider),
      provider_operation_id: null,
      status: 'reserved',
      cancellation: 'none',
      billing_outcome: 'unknown',
      max_spend_usd: maxSpend.toFixed(6),
      reserved_usd: projected.toFixed(6),
      settled_usd: null,
      agent_run_id: null,
      created_at: NOW.toISOString(),
      submitted_at: null,
      resolved_at: null,
    }

    this.rows.push(row)
    return { data: row, error: null }
  }

  advance(args: Record<string, unknown>): { data: unknown; error: PostgresError | null } {
    const row = this.rows.find((candidate) => candidate.id === args.p_operation_id)
    if (!row) return { data: null, error: { code: '45014', message: 'no such operation' } }

    const status = (args.p_status as string | null) ?? row.status
    const cancellation = (args.p_cancellation as string | null) ?? row.cancellation
    const billing = (args.p_billing_outcome as string | null) ?? row.billing_outcome
    const settled = args.p_settled_usd as number | null

    const edge = (
      table: Readonly<Record<string, readonly string[]>>,
      from: string,
      to: string,
      code: string,
    ): PostgresError | null =>
      from === to || (table[from] ?? []).includes(to)
        ? null
        : { code, message: `cannot go from ${from} to ${to}` }

    const refusal =
      edge(STATUS_TRANSITIONS, row.status, status, '45015') ??
      edge(CANCELLATION_TRANSITIONS, row.cancellation, cancellation, '45016') ??
      edge(BILLING_TRANSITIONS, row.billing_outcome, billing, '45017')

    if (refusal) return { data: null, error: refusal }

    if (settled !== null && settled !== undefined) {
      if (!Number.isFinite(settled) || settled < 0) {
        return { data: null, error: { code: '45010', message: 'not a settled figure' } }
      }
      if (row.settled_usd !== null && Number(row.settled_usd) !== settled) {
        return { data: null, error: { code: '45018', message: 'already settled' } }
      }
    }

    const nextSettled =
      settled ?? (row.settled_usd === null ? null : Number(row.settled_usd))

    if (billing === 'settled' && nextSettled === null) {
      return { data: null, error: { code: '45019', message: 'a settled operation needs a figure' } }
    }

    row.status = status
    row.cancellation = cancellation
    row.billing_outcome = billing
    row.settled_usd = nextSettled === null ? null : nextSettled.toFixed(6)
    row.reserved_usd = billing === 'settled' || billing === 'none' ? '0.000000' : row.reserved_usd
    row.provider_operation_id =
      (args.p_provider_operation_id as string | null) ?? row.provider_operation_id
    row.agent_run_id = (args.p_agent_run_id as string | null) ?? row.agent_run_id
    if (row.submitted_at === null && (status === 'submitted' || status === 'submission_unknown')) {
      row.submitted_at = NOW.toISOString()
    }
    if (row.resolved_at === null && ['succeeded', 'refused', 'cancelled'].includes(status)) {
      row.resolved_at = NOW.toISOString()
    }

    return { data: row, error: null }
  }
}

/** The thin Supabase surface this module actually uses. */
function clientFor(database: FakeDatabase): SupabaseClient {
  return {
    rpc: async (name: string, args: Record<string, unknown>) => {
      database.calls.push({ name, args })

      if (database.nextError !== null) {
        const error = database.nextError
        database.nextError = null
        return { data: null, error }
      }

      if (database.nextRow !== undefined) {
        const data = database.nextRow
        database.nextRow = undefined
        return { data, error: null }
      }

      return name === 'reserve_generation' ? database.reserve(args) : database.advance(args)
    },
    from: () => {
      const filters: { column: string; value: unknown }[] = []
      let statuses: readonly string[] | null = null

      const matching = (): Row[] =>
        database.rows.filter(
          (row) =>
            filters.every(
              ({ column, value }) => (row as unknown as Record<string, unknown>)[column] === value,
            ) &&
            (statuses === null || statuses.includes(row.status)),
        )

      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => {
          filters.push({ column, value })
          return builder
        },
        in: (_column: string, values: readonly string[]) => {
          statuses = values
          return builder
        },
        order: async () => ({ data: matching(), error: null }),
        maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
      }

      return builder
    },
  } as unknown as SupabaseClient
}

let database: FakeDatabase
let client: SupabaseClient

beforeEach(() => {
  database = new FakeDatabase()
  client = clientFor(database)
})

function reserve(
  request: GenerationRequest = requestFor(),
  capUsd = 15,
): ReturnType<typeof reserveGeneration> {
  return reserveGeneration(client, request, { provider: 'xai', now: NOW, monthlyCapUsd: capUsd })
}

async function reserved(request?: GenerationRequest, capUsd?: number): Promise<GenerationOperation> {
  const result = await reserve(request, capUsd)
  if (!result.ok) throw new Error(`expected a reservation, got ${result.refusal}`)
  return result.operation
}

/**
 * Reserved **and submitted**, because an operation cannot succeed otherwise.
 *
 * Worth a helper rather than three inline lines, and worth a note: the first
 * draft of this file settled several operations straight from `reserved`, and
 * the state machine refused every one of them. It was right to. `reserved →
 * succeeded` is not an edge, because a scene cannot come back from a provider
 * that was never asked — and a test that could take that path would have been
 * asserting a lifecycle the product does not have.
 */
async function submitted(
  request?: GenerationRequest,
  capUsd?: number,
  providerOperationId = 'req-1',
): Promise<GenerationOperation> {
  const operation = await reserved(request, capUsd)
  const result = await recordSubmission(client, operation, providerOperationId)
  if (!result.ok) throw new Error(`expected a submission, got ${result.refusal}`)
  return result.operation
}

// ===========================================================================
// 1 — the reservation itself
// ===========================================================================

describe('1 — reserving before anything is sent', () => {
  test('persists the operation and holds the projection', async () => {
    const result = await reserve()
    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)

    expect(result.projectedUsd).toBeCloseTo(0.12, 6)
    expect(result.operation.status).toBe('reserved')
    expect(result.operation.reservedUsd).toBeCloseTo(0.12, 6)
    expect(result.operation.settledUsd).toBeNull()
    expect(result.operation.providerOperationId).toBeNull()
  })

  test('the row exists before any submission could have happened', async () => {
    await reserve()

    // The ordering property, as an assertion about what was called: exactly one
    // RPC, and it is the reservation. Nothing in this module can submit.
    expect(database.calls.map((call) => call.name)).toEqual(['reserve_generation'])
    expect(database.rows).toHaveLength(1)
    expect(database.rows[0]?.submitted_at).toBeNull()
  })

  test('passes the month boundary and the cap rather than recomputing them in SQL', async () => {
    await reserve()

    expect(database.calls[0]?.args.p_month_start).toBe('2026-12-01T00:00:00.000Z')
    expect(database.calls[0]?.args.p_monthly_cap_usd).toBe(15)
  })

  test('sends the fingerprint and never the prompt', async () => {
    await reserve()

    const args = database.calls[0]?.args ?? {}
    expect(String(args.p_request_fingerprint)).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(args)).not.toContain('tennis ball')
  })
})

// ===========================================================================
// 2 — duplicates
// ===========================================================================

describe('2 — repeated and overlapping duplicates', () => {
  test('the same key with the same request returns the first operation', async () => {
    const first = await reserve()
    const second = await reserve()

    if (!first.ok || !second.ok) throw new Error('both should have succeeded')

    expect(second.operation.id).toBe(first.operation.id)
    // One row, and therefore one reservation against the ceiling.
    expect(database.rows).toHaveLength(1)
    // And the second caller is told what to do by the operation's state rather
    // than by who got there first: nothing has been submitted, so submit.
    expect(reconcile(second.operation).action).toBe('submit')
  })

  test('a duplicate arriving after the first submission says poll, not submit', async () => {
    // The case a `created` flag would have got wrong. The key is the same, the
    // request is the same, and the right answer is **not** to send it again —
    // it is to go and find out what the first submission did.
    const request = requestFor()
    const operation = await reserved(request)
    await recordSubmission(client, operation, 'req-1')

    const duplicate = await reserve(request)

    if (!duplicate.ok) throw new Error(`expected ok, got ${duplicate.refusal}`)
    expect(duplicate.operation.status).toBe('submitted')
    expect(reconcile(duplicate.operation).action).toBe('poll')
    expect(database.rows).toHaveLength(1)
  })

  test('two overlapping calls still produce one operation', async () => {
    // Two in-flight calls at the application level. This is **not** a proof of
    // database concurrency — the fake resolves them in order and the real
    // guarantee is the unique index plus the advisory lock. What it does prove
    // is that the store does not itself create a second row when the function
    // hands the same one back twice.
    const [a, b] = await Promise.all([reserve(), reserve()])

    if (!a.ok || !b.ok) throw new Error('both should have succeeded')
    expect(a.operation.id).toBe(b.operation.id)
    expect(database.rows).toHaveLength(1)
  })

  test('the same key with a different request is a conflict, not an acceptance', async () => {
    await reserve()
    const conflicting = await reserve(requestFor({ prompt: 'A quiet kitchen at dawn' }))

    if (conflicting.ok) throw new Error('expected a conflict')
    expect(conflicting.refusal).toBe('key_conflict')
    // Neither outcome of silently accepting it is acceptable: the first
    // operation would deliver the wrong scene, a second would bill twice.
    expect(database.rows).toHaveLength(1)
  })

  test('a different key for the same work reserves again, deliberately', async () => {
    await reserve()
    const again = await reserve(requestFor({ idempotencyKey: 'store-fixture-key-2' }))

    if (!again.ok) throw new Error(`expected ok, got ${again.refusal}`)
    // Two deliberate requests are two operations. Idempotency protects
    // retries, not repetition.
    expect(database.rows).toHaveLength(2)
  })
})

// ===========================================================================
// 3 — the shared ceiling
// ===========================================================================

describe('3 — the budget, against reservations rather than only spend', () => {
  test('different keys accumulate exposure and the ceiling eventually refuses', async () => {
    // A cap of $0.30 against $0.12 a clip: two fit, the third does not — and
    // **nothing has been billed yet**. A pre-flight check reading only the
    // ledger would have allowed all three.
    await reserved(requestFor({ idempotencyKey: 'budget-key-1' }), 0.3)
    await reserved(requestFor({ idempotencyKey: 'budget-key-2' }), 0.3)

    const third = await reserve(requestFor({ idempotencyKey: 'budget-key-3' }), 0.3)

    if (third.ok) throw new Error('expected the ceiling to refuse')
    expect(third.refusal).toBe('cap_reached')
    expect(database.rows).toHaveLength(2)
  })

  test('settled spend counts towards the same ceiling', async () => {
    database.settleLedger(FIXTURE_WORKSPACE_ID, 0.25)

    const refused = await reserve(requestFor(), 0.3)

    if (refused.ok) throw new Error('expected the ceiling to refuse')
    expect(refused.refusal).toBe('cap_reached')
  })

  test('a released reservation makes room again', async () => {
    const first = await submitted(requestFor({ idempotencyKey: 'budget-key-1' }), 0.2)

    const blocked = await reserve(requestFor({ idempotencyKey: 'budget-key-2' }), 0.2)
    expect(blocked.ok).toBe(false)

    // Settled: the exposure is released, and the cost moves to the ledger.
    const settledResult = await settleSucceeded(client, first, 0.115)
    if (!settledResult.ok) throw new Error('settlement should have succeeded')
    database.settleLedger(FIXTURE_WORKSPACE_ID, 0.115)

    const after = await reserve(requestFor({ idempotencyKey: 'budget-key-3' }), 0.3)
    expect(after.ok).toBe(true)
  })

  test('an unresolved bill does **not** make room', async () => {
    const first = await reserved(requestFor({ idempotencyKey: 'budget-key-1' }), 0.2)

    const abandoned = await abandonOperation(client, first)
    if (!abandoned.ok) throw new Error('abandon should have succeeded')

    // The whole reservation argument in one assertion: we stopped waiting, we
    // do not know the bill, and the money stays held.
    expect(abandoned.operation.reservedUsd).toBeCloseTo(0.12, 6)

    const blocked = await reserve(requestFor({ idempotencyKey: 'budget-key-2' }), 0.2)
    expect(blocked.ok).toBe(false)
  })

  test('one workspace’s exposure does not touch another’s', async () => {
    await reserved(requestFor({ idempotencyKey: 'budget-key-1' }), 0.15)

    const theirs = await reserve(
      requestFor({ idempotencyKey: 'budget-key-1' }, OTHER_WORKSPACE),
      0.15,
    )

    // The same key in another workspace is a coincidence, not a conflict, and
    // their ceiling is their own.
    if (!theirs.ok) throw new Error(`expected ok, got ${theirs.refusal}`)
    expect(theirs.operation.workspaceId).toBe(OTHER_FIXTURE_WORKSPACE_ID)
    // Two rows, one per workspace: the key collided and the operations did not.
    expect(database.rows).toHaveLength(2)
  })
})

// ===========================================================================
// 4 — fail-closed inputs
// ===========================================================================

describe('4 — what is refused before a call is made', () => {
  test('a forged workspace throws rather than reserving', async () => {
    const forged = { workspaceId: OTHER_FIXTURE_WORKSPACE_ID } as unknown as typeof WORKSPACE

    await expect(reserve(requestFor({}, forged))).rejects.toThrow('not an authorised workspace')
    expect(database.calls).toHaveLength(0)
  })

  test('a policy this build cannot name is refused', async () => {
    const stale = requestFor({
      generationPolicy: 'publication-policy/15.2' as GenerationRequest['generationPolicy'],
    })

    const result = await reserve(stale)

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe('bad_request')
    expect(database.calls).toHaveLength(0)
  })

  test('an unusable idempotency key is refused', async () => {
    const result = await reserve(requestFor({ idempotencyKey: 'short' }))

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe('bad_request')
    // Nothing was asked of the database: a key the column would reject is not
    // worth a round trip, and the refusal says why rather than surfacing a
    // constraint violation.
    expect(database.calls).toHaveLength(0)
  })

  test('a projection over the request’s own authorisation is refused', async () => {
    const result = await reserve(requestFor({ maxSpendUsd: 0.02 }))

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe('over_request_limit')
  })
})

describe('5 — refusals from the database, each told apart', () => {
  test.each([
    ['42501', 'unauthorised'],
    ['45010', 'invalid_amount'],
    ['45012', 'key_conflict'],
    ['45013', 'cap_reached'],
    ['23505', 'key_conflict'],
  ])('SQLSTATE %s becomes %s', async (code, refusal) => {
    database.nextError = { code, message: 'from the function' }

    const result = await reserve()

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe(refusal)
  })

  test('an unmapped SQLSTATE is unavailable, never success', async () => {
    database.nextError = { code: '57014', message: 'statement timeout' }

    const result = await reserve()

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe('unavailable')
  })

  test('a row this build cannot read is a refusal, not an operation', async () => {
    database.nextRow = { id: 'x', status: 'in_flight' }

    const result = await reserve()

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe('unreadable')
  })

  test('every refusal carries a sentence for a person and a reason for the log', async () => {
    database.nextError = { code: '45013', message: 'the monthly ceiling' }

    const result = await reserve()

    if (result.ok) throw new Error('expected a refusal')
    expect(result.message).toContain('monthly cap')
    expect(result.reason).toContain('45013')
  })
})

// ===========================================================================
// 6 — the lifecycle
// ===========================================================================

describe('6 — submission, and the response that never came', () => {
  test('a submission records the provider’s id', async () => {
    const operation = await reserved()

    const result = await recordSubmission(client, operation, 'req-1')

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.status).toBe('submitted')
    expect(result.operation.providerOperationId).toBe('req-1')
    expect(result.operation.submittedAt).not.toBeNull()
  })

  test('a lost response holds the money and forbids a retry', async () => {
    const operation = await reserved()

    const result = await recordSubmissionUnknown(client, operation)

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.status).toBe('submission_unknown')
    expect(result.operation.billingOutcome).toBe('unresolved')
    expect(result.operation.reservedUsd).toBeCloseTo(0.12, 6)
    // And the reconciler agrees: a person decides, nothing is retried.
    expect(reconcile(result.operation).action).toBe('hold')
  })

  test('a lost response cannot be walked back to reserved or submitted', async () => {
    const operation = await reserved()
    const unknown = await recordSubmissionUnknown(client, operation)
    if (!unknown.ok) throw new Error('expected ok')

    for (const status of ['reserved', 'submitted'] as const) {
      const attempt = await advanceOperation(client, unknown.operation, { status })
      if (attempt.ok) throw new Error(`${status} should have been refused`)
      expect(attempt.refusal).toBe('invalid_transition')
    }
  })

  test('a submission failure is retryable because nothing was billed', async () => {
    const operation = await reserved()

    const result = await settleFailed(client, operation)

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.status).toBe('failed')
    expect(result.operation.billingOutcome).toBe('none')
    expect(result.operation.reservedUsd).toBe(0)
    expect(reconcile(result.operation).action).toBe('none')
  })
})

describe('7 — polling that ran out of patience', () => {
  test('abandoning records three facts and claims no cancellation', async () => {
    const operation = await reserved()
    const submitted = await recordSubmission(client, operation, 'req-1')
    if (!submitted.ok) throw new Error('expected ok')

    const result = await abandonOperation(client, submitted.operation)

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.status).toBe('abandoned')
    expect(result.operation.billingOutcome).toBe('unresolved')
    // The conflation this exists to prevent: stopping a poll is not a
    // cancellation, so the cancellation column is untouched.
    expect(result.operation.cancellation).toBe('none')
    expect(result.operation.reservedUsd).toBeCloseTo(0.12, 6)
  })

  test('an abandoned job we hold an id for is still worth asking about', async () => {
    const operation = await reserved()
    const submitted = await recordSubmission(client, operation, 'req-1')
    if (!submitted.ok) throw new Error('expected ok')
    const abandoned = await abandonOperation(client, submitted.operation)
    if (!abandoned.ok) throw new Error('expected ok')

    expect(reconcile(abandoned.operation).action).toBe('poll')
  })

  test('an abandoned job with no id is held for a person', async () => {
    const operation = await reserved()
    const abandoned = await abandonOperation(client, operation)
    if (!abandoned.ok) throw new Error('expected ok')

    expect(reconcile(abandoned.operation).action).toBe('hold')
  })
})

describe('8 — cancellation, in its three honest endings', () => {
  test('asking does not change the status, and claims nothing', async () => {
    const operation = await reserved()
    const submitted = await recordSubmission(client, operation, 'req-1')
    if (!submitted.ok) throw new Error('expected ok')

    const result = await requestCancellation(client, submitted.operation)

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.cancellation).toBe('requested')
    expect(result.operation.status).toBe('submitted')
    expect(result.operation.billingOutcome).toBe('unknown')
  })

  test('a confirmation requires having asked first', async () => {
    const operation = await reserved()

    const straight = await confirmCancellation(client, operation)

    // No edge from `none` to `confirmed`: a caller that never asked cannot
    // record the provider's answer.
    if (straight.ok) throw new Error('expected a refusal')
    expect(straight.refusal).toBe('invalid_transition')
  })

  test('a confirmed cancellation is recorded as such', async () => {
    const operation = await reserved()
    const asked = await requestCancellation(client, operation)
    if (!asked.ok) throw new Error('expected ok')

    const result = await confirmCancellation(client, asked.operation)

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.status).toBe('cancelled')
    expect(result.operation.cancellation).toBe('confirmed')
  })

  test('a provider that cannot cancel says so, and the job is not called cancelled', async () => {
    const operation = await reserved()
    const submitted = await recordSubmission(client, operation, 'req-1')
    if (!submitted.ok) throw new Error('expected ok')
    const asked = await requestCancellation(client, submitted.operation)
    if (!asked.ok) throw new Error('expected ok')

    const result = await recordCancellationUnsupported(client, asked.operation)

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.cancellation).toBe('unsupported')
    // Still in flight as far as the work goes, which is the truth: we asked,
    // we were told it cannot be stopped, and it may yet finish and be billed.
    expect(result.operation.status).toBe('submitted')
    expect(result.operation.reservedUsd).toBeCloseTo(0.12, 6)
  })

  test('a cancellation asked for before submission is ours to honour', async () => {
    const operation = await reserved()
    const asked = await requestCancellation(client, operation)
    if (!asked.ok) throw new Error('expected ok')

    expect(reconcile(asked.operation).action).toBe('cancel_before_submission')
  })
})

describe('9 — settlement, release, and the second attempt', () => {
  test('a success records the figure and releases the exposure', async () => {
    const operation = await reserved()
    const submitted = await recordSubmission(client, operation, 'req-1')
    if (!submitted.ok) throw new Error('expected ok')

    // The billed figure, not the projection: 4.8 seconds came back, not 4.
    const result = await settleSucceeded(client, submitted.operation, 0.144, 'run-1')

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.status).toBe('succeeded')
    expect(result.operation.billingOutcome).toBe('settled')
    expect(result.operation.settledUsd).toBeCloseTo(0.144, 6)
    expect(result.operation.reservedUsd).toBe(0)
    expect(result.operation.agentRunId).toBe('run-1')
  })

  test('a refusal settles at nothing and releases', async () => {
    const operation = await reserved()

    const result = await settleRefused(client, operation, 'run-2')

    if (!result.ok) throw new Error(`expected ok, got ${result.refusal}`)
    expect(result.operation.status).toBe('refused')
    expect(result.operation.settledUsd).toBe(0)
    expect(result.operation.reservedUsd).toBe(0)
  })

  test('settling twice at the same figure is accepted', async () => {
    const operation = await submitted()
    const first = await settleSucceeded(client, operation, 0.12)
    if (!first.ok) throw new Error('expected ok')

    // Idempotent: a retried settlement that agrees with the record is not an
    // error, because the record is already what the caller wanted.
    const again = await advanceOperation(client, first.operation, { settledUsd: 0.12 })

    if (!again.ok) throw new Error(`expected ok, got ${again.refusal}`)
    expect(again.operation.settledUsd).toBeCloseTo(0.12, 6)
  })

  test('settling twice at a different figure is refused', async () => {
    const operation = await submitted()
    const first = await settleSucceeded(client, operation, 0.12)
    if (!first.ok) throw new Error('expected ok')

    const again = await advanceOperation(client, first.operation, { settledUsd: 0.2 })

    if (again.ok) throw new Error('expected a refusal')
    expect(again.refusal).toBe('already_settled')
  })

  test('a settlement with no figure is refused', async () => {
    const operation = await reserved()

    const result = await advanceOperation(client, operation, { billingOutcome: 'settled' })

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe('invalid_amount')
  })

  test.each([
    ['a negative figure', -1],
    ['not a number', Number.NaN],
    ['infinity', Number.POSITIVE_INFINITY],
  ])('%s is refused', async (_label, settledUsd) => {
    const operation = await reserved()

    const result = await advanceOperation(client, operation, { settledUsd })

    if (result.ok) throw new Error('expected a refusal')
    expect(result.refusal).toBe('invalid_amount')
  })

  test('an unresolved bill can be settled later, which is what frees the money', async () => {
    const operation = await reserved()
    const abandoned = await abandonOperation(client, operation)
    if (!abandoned.ok) throw new Error('expected ok')
    expect(abandoned.operation.reservedUsd).toBeCloseTo(0.12, 6)

    // Weeks later, somebody reads an invoice.
    const resolved = await resolveBilling(client, abandoned.operation, 0.12, 'run-3')

    if (!resolved.ok) throw new Error(`expected ok, got ${resolved.refusal}`)
    expect(resolved.operation.billingOutcome).toBe('settled')
    expect(resolved.operation.reservedUsd).toBe(0)
    // The status is left alone: the bill is now known, and the work is still
    // whatever it was.
    expect(resolved.operation.status).toBe('abandoned')
  })
})

describe('10 — invalid transitions, refused locally and by the function', () => {
  test('a terminal operation does not move', async () => {
    const operation = await submitted()
    const settled = await settleSucceeded(client, operation, 0.12)
    if (!settled.ok) throw new Error('expected ok')

    const before = database.calls.filter(
      (call) => call.name === 'advance_generation_operation',
    ).length

    const attempt = await advanceOperation(client, settled.operation, { status: 'failed' })

    if (attempt.ok) throw new Error('expected a refusal')
    expect(attempt.refusal).toBe('invalid_transition')
    // Refused **before** the call, so the row was never at risk: the attempt
    // added no round trip of its own.
    expect(
      database.calls.filter((call) => call.name === 'advance_generation_operation'),
    ).toHaveLength(before)
  })

  test('a billing outcome cannot be un-settled', async () => {
    const operation = await submitted()
    const settled = await settleSucceeded(client, operation, 0.12)
    if (!settled.ok) throw new Error('expected ok')

    const attempt = await advanceOperation(client, settled.operation, {
      billingOutcome: 'unresolved',
    })

    if (attempt.ok) throw new Error('expected a refusal')
    expect(attempt.refusal).toBe('invalid_transition')
  })

  test('the function refuses it too, for a caller holding a stale row', async () => {
    const stale = await reserved()
    const submittedNow = await recordSubmission(client, stale, 'req-1')
    if (!submittedNow.ok) throw new Error('expected ok')
    const settled = await settleSucceeded(client, submittedNow.operation, 0.12)
    if (!settled.ok) throw new Error('expected ok')

    // The stale copy still says `reserved`, so the local check passes — and
    // the database is the thing that says no, because the function re-reads
    // the row `for update` before it decides. This is the case the double
    // check exists for.
    const attempt = await advanceOperation(client, stale, { status: 'submitted' })

    if (attempt.ok) throw new Error('expected a refusal')
    expect(attempt.refusal).toBe('invalid_transition')
  })

  test('an operation that no longer exists is not found', async () => {
    const operation = await reserved()
    database.rows.length = 0

    const attempt = await advanceOperation(client, operation, { status: 'submitted' })

    if (attempt.ok) throw new Error('expected a refusal')
    expect(attempt.refusal).toBe('not_found')
  })
})

// ===========================================================================
// 11 — a process that restarted
// ===========================================================================

describe('11 — picking up work somebody else started', () => {
  test('the key finds the operation, and the reconciler says what to do', async () => {
    const request = requestFor()
    const first = await reserved(request)

    // A new process, holding only the key.
    const found = await findOperationByKey(client, FIXTURE_WORKSPACE_ID, request.idempotencyKey)

    expect(found?.id).toBe(first.id)
    expect(reconcile(found as GenerationOperation).action).toBe('submit')
  })

  test('a key nobody used finds nothing', async () => {
    expect(await findOperationByKey(client, FIXTURE_WORKSPACE_ID, 'never-used-key')).toBeNull()
  })

  test('a sweep returns everything unfinished, and omits what is done', async () => {
    const a = await reserved(requestFor({ idempotencyKey: 'sweep-key-1' }))
    const b = await submitted(requestFor({ idempotencyKey: 'sweep-key-2' }), undefined, 'req-2')
    await settleSucceeded(client, b, 0.12)

    const unresolved = await listUnresolvedOperations(client, FIXTURE_WORKSPACE_ID)

    expect(unresolved.map((operation) => operation.id)).toEqual([a.id])
  })

  test('a row the sweep cannot read is dropped rather than guessed', async () => {
    await reserved()
    const row = database.rows[0]
    if (row) row.status = 'in_flight'

    expect(await listUnresolvedOperations(client, FIXTURE_WORKSPACE_ID)).toEqual([])
  })
})

// ===========================================================================
// 12 — the privilege boundary, as far as a fixture can reach it
// ===========================================================================

const MIGRATION = path.join(
  fileURLToPath(new URL('../../../../../', import.meta.url)),
  'supabase',
  'migrations',
  '20261201220000_generation_operations.sql',
)

describe('12 — authorisation and privilege, asserted against the migration', () => {
  test('writes are revoked from both named roles', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    // D98's rule: name the role you mean. `from public` would leave `anon`'s
    // and `authenticated`'s direct grants in place.
    expect(sql).toContain(
      'revoke insert, update, delete on public.generation_operations from authenticated, anon',
    )
  })

  test('both functions are definer, pinned, and granted only to the service role', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    expect(sql.match(/security definer/g)).toHaveLength(2)
    expect(sql.match(/set search_path = ''/g)).toHaveLength(2)
    expect(sql.match(/from anon, authenticated;/g)).toHaveLength(2)
    expect(sql.match(/to service_role;/g)).toHaveLength(2)
  })

  test('both functions check membership when there is a caller to check', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    expect(sql.match(/auth\.uid\(\) is not null and not public\.is_member_of/g)).toHaveLength(2)
  })

  test('members may read their own, and only their own', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    expect(sql).toContain('using (public.is_member_of(workspace_id))')
    expect(sql).toContain('grant select on public.generation_operations to authenticated')
  })

  test('these are text assertions, and the real check is the unrun database suite', async () => {
    // Stated as a test so it cannot be skipped while reading. Nothing above
    // proves a privilege: it proves the migration *says* so. Whether Postgres
    // enforces it is `generation-operations.db.test.ts`, which has not run
    // because the migration is not applied anywhere.
    const sql = await readFile(MIGRATION, 'utf8')

    expect(sql).toContain('revoke all on function public.reserve_generation')
  })
})
