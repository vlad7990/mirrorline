/**
 * The database acceptance suite — **written, and never run.**
 *
 * ============================================================================
 * Status, before anything else
 * ============================================================================
 *
 * **NOT EXECUTED.** `20261201220000_generation_operations.sql` is not applied
 * to any database: shared preview is behind VIDEO #44 and SCAN #79 in the
 * migration queue (D170, D171), and applying it is not authorised. So this file
 * is the *specification of what database acceptance requires*, in runnable
 * form, and nothing in the GEN evidence log claims it as a pass.
 *
 * It is here rather than in prose for one reason: a list of "things we should
 * check against Postgres one day" in a markdown file is a list nobody runs. A
 * suite is a list somebody can run in one command the hour the migration
 * lands, and its failures will be specific.
 *
 * ============================================================================
 * Why none of this can be a fixture test
 * ============================================================================
 *
 * `store.test.ts` has sixty cases against a fake that behaves like the two
 * functions. Every one of them is about **our** logic: refusal mapping,
 * transition checks, which fields each intent writes. Not one of them can
 * establish:
 *
 * 1. **That the advisory lock serialises anything.** The fake computes exposure
 *    atomically because JavaScript gave it no choice. The claim that two real
 *    transactions cannot both find room for the last dollar is a claim about
 *    `pg_advisory_xact_lock`, and only Postgres can answer it.
 * 2. **That the unique index rejects the second concurrent insert.** The fake
 *    looks the key up and finds it. Two real connections can both look and
 *    both miss.
 * 3. **That RLS and the grants hold.** `store.test.ts` asserts the migration
 *    *says* `revoke insert, update, delete … from authenticated, anon`. Whether
 *    PostgREST then refuses is a different question — and D98 is the precedent
 *    for the two answers differing: every definer function in this schema was
 *    written with a revoke that read as "signed-in only" and was not.
 * 4. **That `numeric` behaves as assumed.** The NaN constraint exists because
 *    `NaN >= 0` is **true** in Postgres. That reasoning is in the migration's
 *    comments and has never been executed.
 *
 * BACKEND_PHASE.md §1's rule, which `rls.db.test.ts` quotes: *"a mocked RLS
 * test proves nothing."* Same here, one table over.
 *
 * ============================================================================
 * Why the row is read back rather than taken from the RPC reply
 * ============================================================================
 *
 * `readBody` in `rest.ts` normalises PostgREST's two shapes by treating any
 * **non-array** body as an error envelope — so a function returning a single
 * composite row, or a bare `uuid`, comes back with `rows: []` and no error at
 * all. Both new functions return `public.generation_operations`, so every
 * assertion here reads the row with `restSelect` on the idempotency key it just
 * used. That is slightly more verbose and considerably more robust: it does not
 * depend on how PostgREST encodes a composite return, which is exactly the kind
 * of assumption a suite that has never run should avoid making.
 *
 * ============================================================================
 * Shared-database discipline, inherited from `rls.db.test.ts`
 * ============================================================================
 *
 * D76 put every preview on one database, so two branches can run this at the
 * same moment. Every row carries a per-run id, nothing reads a row it did not
 * create, and `afterAll` removes what it made. Counts are asserted over *our*
 * rows rather than as totals.
 */

import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { requireAnonSupabaseConfig, requireServerSupabaseConfig } from '../../supabase/env'
import {
  adminCreateUser,
  adminDeleteUser,
  restDelete,
  restInsert,
  restRpc,
  restSelect,
  restUpdate,
  signIn,
  type RestCredentials,
  type RestResponse,
} from '../../supabase/rest'
import { GENERATION_POLICY_VERSION } from './policy'

/** A hex digest of the right shape, which the column constraint requires. */
const FINGERPRINT = 'a'.repeat(64)
const OTHER_FINGERPRINT = 'b'.repeat(64)

/** The month this suite reserves against. Fixed, so a boundary cannot drift. */
const MONTH_START = '2026-12-01T00:00:00.000Z'

/** Only the columns this suite asserts on. */
interface OperationRow {
  readonly id: string
  readonly status: string
  readonly cancellation: string
  readonly billing_outcome: string
  readonly reserved_usd: string
  readonly settled_usd: string | null
  readonly provider_operation_id: string | null
  readonly agent_run_id: string | null
  readonly submitted_at: string | null
}

interface Actor {
  readonly userId: string
  readonly workspaceId: string
  readonly credentials: RestCredentials
}

let runId = ''
let service: RestCredentials
let anonKey = ''
let url = ''
let mine: Actor
let theirs: Actor
/** The `anon` role, holding only the publishable key and no bearer. */
let anonymous: RestCredentials

async function makeActor(label: string): Promise<Actor> {
  const email = `gen-ops-${label}-${runId}@example.test`
  const password = `Pw-${runId}-${label}`

  const user = await adminCreateUser(url, service.apiKey, email, password)
  const accessToken = await signIn(url, anonKey, email, password)
  const credentials: RestCredentials = { url, apiKey: anonKey, accessToken }

  await restRpc(credentials, 'ensure_workspace_for_current_user', {
    p_name: `gen-ops ${label} ${runId}`,
    p_audience: null,
    p_stage: null,
    p_goal_type: null,
    p_niche: null,
  })

  // Read the id back rather than take it from the RPC reply, for the reason in
  // the header: a bare `uuid` is not an array, so `readBody` reports no rows.
  const membership = await restSelect<{ workspace_id: string }>(
    credentials,
    'memberships?select=workspace_id&role=eq.owner&order=created_at.asc&limit=1',
  )

  const workspaceId = membership.rows[0]?.workspace_id
  if (typeof workspaceId !== 'string') {
    throw new Error(`could not bootstrap a workspace for ${label}`)
  }

  return { userId: user.id, workspaceId, credentials }
}

/** The full key, namespaced so two runs on one database cannot collide. */
function keyFor(label: string): string {
  return `${runId}-${label}`
}

/** `reserve_generation`, as the service role, with this run's defaults. */
function reserve(
  workspaceId: string,
  label: string,
  overrides: Readonly<Record<string, unknown>> = {},
  credentials: RestCredentials = service,
): Promise<RestResponse<unknown>> {
  return restRpc(credentials, 'reserve_generation', {
    p_workspace_id: workspaceId,
    p_idempotency_key: keyFor(label),
    p_request_fingerprint: FINGERPRINT,
    p_content_class: 'preview_only',
    p_generation_policy: GENERATION_POLICY_VERSION,
    p_provider: 'xai',
    p_max_spend_usd: 0.5,
    p_projected_usd: 0.12,
    p_monthly_cap_usd: 15,
    p_month_start: MONTH_START,
    ...overrides,
  })
}

function advance(
  operationId: string,
  change: Readonly<Record<string, unknown>> = {},
  credentials: RestCredentials = service,
): Promise<RestResponse<unknown>> {
  return restRpc(credentials, 'advance_generation_operation', {
    p_operation_id: operationId,
    p_status: null,
    p_provider_operation_id: null,
    p_cancellation: null,
    p_billing_outcome: null,
    p_settled_usd: null,
    p_agent_run_id: null,
    ...change,
  })
}

/** Every row this run created under one key. */
async function rowsForKey(label: string): Promise<readonly OperationRow[]> {
  const response = await restSelect<OperationRow>(
    service,
    `generation_operations?idempotency_key=eq.${keyFor(label)}&select=*`,
  )

  return response.rows
}

/** The one row under a key, or a failure naming the key. */
async function rowForKey(label: string): Promise<OperationRow> {
  const rows = await rowsForKey(label)
  const row = rows[0]

  if (row === undefined) throw new Error(`no operation under ${keyFor(label)}`)
  return row
}

/** Reserve, then hand back the row the function wrote. */
async function reserved(
  workspaceId: string,
  label: string,
  overrides: Readonly<Record<string, unknown>> = {},
): Promise<OperationRow> {
  const response = await reserve(workspaceId, label, overrides)
  if (!response.ok) {
    throw new Error(`reserve refused: ${response.errorCode ?? response.status}`)
  }

  return rowForKey(label)
}

beforeAll(async () => {
  // No credentials means a failure with a sentence, never a skip that reads as
  // a pass. `vitest.db.config.ts`'s header makes the same point.
  const server = requireServerSupabaseConfig()
  const anon = requireAnonSupabaseConfig()

  url = server.url
  anonKey = anon.anonKey
  service = { url: server.url, apiKey: server.serviceRoleKey, accessToken: null }
  anonymous = { url: anon.url, apiKey: anon.anonKey, accessToken: null }

  runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

  mine = await makeActor('mine')
  theirs = await makeActor('theirs')
}, 60_000)

afterAll(async () => {
  if (runId === '') return

  for (const actor of [mine, theirs]) {
    if (!actor) continue
    await restDelete(service, `generation_operations?workspace_id=eq.${actor.workspaceId}`)
    await restDelete(service, `agent_runs?workspace_id=eq.${actor.workspaceId}`)
    await restRpc(actor.credentials, 'delete_workspace', { p_workspace_id: actor.workspaceId })
    await adminDeleteUser(url, service.apiKey, actor.userId)
  }
}, 60_000)

// ===========================================================================
// 1 — the reservation, and the uniqueness that makes it a guarantee
// ===========================================================================

describe('1 — a reservation exists before anything is submitted', () => {
  test('inserts one row, reserved, with the projection held', async () => {
    const row = await reserved(mine.workspaceId, 'basic')

    expect(row.status).toBe('reserved')
    expect(Number(row.reserved_usd)).toBeCloseTo(0.12, 6)
    expect(row.settled_usd).toBeNull()
    expect(row.provider_operation_id).toBeNull()
    expect(row.submitted_at).toBeNull()
  })

  test('the same key twice leaves one row, not two', async () => {
    await reserve(mine.workspaceId, 'repeat')
    const second = await reserve(mine.workspaceId, 'repeat')

    expect(second.ok).toBe(true)
    expect(await rowsForKey('repeat')).toHaveLength(1)
  })

  test('**the concurrency case**: four simultaneous calls make one row', async () => {
    // The claim no fixture can make. Four real HTTP requests, four real
    // transactions, one unique index. If the function's lookup raced and the
    // index were missing, this would produce up to four rows and four
    // reservations against the ceiling.
    await Promise.all([
      reserve(mine.workspaceId, 'race'),
      reserve(mine.workspaceId, 'race'),
      reserve(mine.workspaceId, 'race'),
      reserve(mine.workspaceId, 'race'),
    ])

    const rows = await rowsForKey('race')

    expect(rows).toHaveLength(1)
    // And one reservation's worth of exposure, not four.
    expect(Number(rows[0]?.reserved_usd)).toBeCloseTo(0.12, 6)
  })

  test('the same key with a different fingerprint is a conflict', async () => {
    await reserve(mine.workspaceId, 'conflict')

    const conflicting = await reserve(mine.workspaceId, 'conflict', {
      p_request_fingerprint: OTHER_FINGERPRINT,
    })

    expect(conflicting.ok).toBe(false)
    expect(conflicting.errorCode).toBe('45012')
    expect(await rowsForKey('conflict')).toHaveLength(1)
  })

  test('the same key in another workspace is not a conflict', async () => {
    await reserve(mine.workspaceId, 'shared-key')
    const theirsResponse = await reserve(theirs.workspaceId, 'shared-key')

    expect(theirsResponse.ok).toBe(true)
    // Two rows under one key, in two workspaces: the scope of the unique index.
    expect(await rowsForKey('shared-key')).toHaveLength(2)
  })
})

// ===========================================================================
// 2 — the advisory lock, which is the whole budget argument
// ===========================================================================

describe('2 — a shared ceiling under concurrent pressure', () => {
  test('**the lock case**: five simultaneous distinct keys cannot exceed the cap', async () => {
    // A cap of $0.30 against $0.12 a reservation: at most two may be granted.
    // Five different keys, so the unique index does nothing here — the only
    // thing standing between this and an exceeded ceiling is
    // `pg_advisory_xact_lock`. Without it, all five read the same exposure,
    // all five find room, and all five insert.
    const cap = { p_monthly_cap_usd: 0.3 }
    const labels = ['cap-1', 'cap-2', 'cap-3', 'cap-4', 'cap-5']

    await Promise.all(labels.map((label) => reserve(theirs.workspaceId, label, cap)))

    const granted = await restSelect<OperationRow>(
      service,
      `generation_operations?workspace_id=eq.${theirs.workspaceId}&reserved_usd=gt.0&select=reserved_usd`,
    )

    const total = granted.rows.reduce((sum, row) => sum + Number(row.reserved_usd), 0)

    // The assertion that matters is the money, not the row count: whatever the
    // interleaving, the held exposure must not have crossed the ceiling.
    expect(total).toBeLessThanOrEqual(0.3)
  })

  test('an unresolved bill keeps holding the ceiling', async () => {
    const first = await reserved(mine.workspaceId, 'hold-1', { p_monthly_cap_usd: 0.2 })
    await advance(first.id, { p_status: 'abandoned', p_billing_outcome: 'unresolved' })

    const blocked = await reserve(mine.workspaceId, 'hold-2', { p_monthly_cap_usd: 0.2 })

    expect(blocked.ok).toBe(false)
    expect(blocked.errorCode).toBe('45013')
  })

  test('a settled bill releases it', async () => {
    const operation = await reserved(mine.workspaceId, 'release-1')

    const submitted = await advance(operation.id, {
      p_status: 'submitted',
      p_provider_operation_id: keyFor('release-1'),
    })
    expect(submitted.ok).toBe(true)

    const done = await advance(operation.id, {
      p_status: 'succeeded',
      p_billing_outcome: 'settled',
      p_settled_usd: 0.11,
    })
    expect(done.ok).toBe(true)

    const row = await rowForKey('release-1')
    expect(Number(row.reserved_usd)).toBe(0)
    expect(Number(row.settled_usd)).toBeCloseTo(0.11, 6)
  })
})

// ===========================================================================
// 3 — the numeric constraints, which exist because of how `numeric` sorts
// ===========================================================================

describe('3 — figures the column refuses', () => {
  test.each([
    ['a negative projection', 'bad-projection', { p_projected_usd: -1 }],
    ['a negative authorisation', 'bad-authorisation', { p_max_spend_usd: -1 }],
    ['a zero cap', 'bad-cap', { p_monthly_cap_usd: 0 }],
  ])('%s is refused', async (_label, label, overrides) => {
    const response = await reserve(mine.workspaceId, label as string, overrides)

    expect(response.ok).toBe(false)
    expect(response.errorCode).toBe('45010')
  })

  test('NaN is refused, and this is the case the comment is about', async () => {
    // `NaN >= 0` is **true** for `numeric`, because Postgres sorts NaN above
    // every other value. So the `>= 0` check alone would admit it, and one NaN
    // reservation would make every later `sum()` NaN — refusing every request
    // in the workspace for the rest of the month.
    const response = await reserve(mine.workspaceId, 'nan', { p_projected_usd: 'NaN' })

    expect(response.ok).toBe(false)
    expect(await rowsForKey('nan')).toEqual([])
  })

  test('a projection over the authorised maximum is refused', async () => {
    const response = await reserve(mine.workspaceId, 'over', {
      p_max_spend_usd: 0.05,
      p_projected_usd: 0.12,
    })

    expect(response.ok).toBe(false)
    expect(response.errorCode).toBe('45011')
  })

  test('a fingerprint that is not a hex digest is refused by the column', async () => {
    const response = await reserve(mine.workspaceId, 'bad-print', {
      p_request_fingerprint: 'A quiet kitchen at dawn',
    })

    // The column constraint, not the function: a column that can hold only one
    // shape cannot hold a prompt somebody pasted.
    expect(response.ok).toBe(false)
  })

  test('a key shorter than the floor is refused by the column', async () => {
    const response = await restRpc(service, 'reserve_generation', {
      p_workspace_id: mine.workspaceId,
      p_idempotency_key: 'short',
      p_request_fingerprint: FINGERPRINT,
      p_content_class: 'preview_only',
      p_generation_policy: GENERATION_POLICY_VERSION,
      p_provider: 'xai',
      p_max_spend_usd: 0.5,
      p_projected_usd: 0.12,
      p_monthly_cap_usd: 15,
      p_month_start: MONTH_START,
    })

    expect(response.ok).toBe(false)
  })

  test('a content class outside the three is refused', async () => {
    const response = await reserve(mine.workspaceId, 'bad-class', {
      p_content_class: 'client_publishable_but_not_really',
    })

    expect(response.ok).toBe(false)
  })
})

// ===========================================================================
// 4 — the transitions, enforced by the function rather than by the caller
// ===========================================================================

describe('4 — transitions the function refuses', () => {
  test('a terminal operation does not move', async () => {
    const operation = await reserved(mine.workspaceId, 'terminal')
    await advance(operation.id, {
      p_status: 'refused',
      p_billing_outcome: 'none',
      p_settled_usd: 0,
    })

    const attempt = await advance(operation.id, { p_status: 'submitted' })

    expect(attempt.ok).toBe(false)
    expect(attempt.errorCode).toBe('45015')
  })

  test('a lost submission cannot be walked back', async () => {
    const operation = await reserved(mine.workspaceId, 'lost')
    await advance(operation.id, {
      p_status: 'submission_unknown',
      p_billing_outcome: 'unresolved',
    })

    const attempt = await advance(operation.id, { p_status: 'submitted' })

    expect(attempt.ok).toBe(false)
    expect(attempt.errorCode).toBe('45015')
  })

  test('a cancellation cannot be confirmed without being asked for', async () => {
    const operation = await reserved(mine.workspaceId, 'cancel-straight')

    const attempt = await advance(operation.id, { p_cancellation: 'confirmed' })

    expect(attempt.ok).toBe(false)
    expect(attempt.errorCode).toBe('45016')
  })

  test('a settled bill cannot be un-settled', async () => {
    const operation = await reserved(mine.workspaceId, 'resettle')
    await advance(operation.id, { p_billing_outcome: 'none', p_settled_usd: 0 })

    const attempt = await advance(operation.id, { p_billing_outcome: 'unresolved' })

    expect(attempt.ok).toBe(false)
    expect(attempt.errorCode).toBe('45017')
  })

  test('a second settlement at a different figure is refused', async () => {
    const operation = await reserved(mine.workspaceId, 'double-settle')
    await advance(operation.id, {
      p_status: 'submitted',
      p_provider_operation_id: keyFor('double-settle'),
    })
    await advance(operation.id, {
      p_status: 'succeeded',
      p_billing_outcome: 'settled',
      p_settled_usd: 0.12,
    })

    const attempt = await advance(operation.id, { p_settled_usd: 0.2 })

    expect(attempt.ok).toBe(false)
    expect(attempt.errorCode).toBe('45018')
  })

  test('settling with no figure is refused', async () => {
    const operation = await reserved(mine.workspaceId, 'no-figure')

    const attempt = await advance(operation.id, { p_billing_outcome: 'settled' })

    expect(attempt.ok).toBe(false)
    expect(attempt.errorCode).toBe('45019')
  })

  test('an operation that does not exist is not found', async () => {
    const attempt = await advance('00000000-0000-4000-8000-0000000d0ead')

    expect(attempt.ok).toBe(false)
    expect(attempt.errorCode).toBe('45014')
  })

  test('two local rows cannot claim one remote job', async () => {
    const first = await reserved(mine.workspaceId, 'remote-1')
    const second = await reserved(mine.workspaceId, 'remote-2')

    await advance(first.id, {
      p_status: 'submitted',
      p_provider_operation_id: keyFor('same-remote'),
    })
    const clash = await advance(second.id, {
      p_status: 'submitted',
      p_provider_operation_id: keyFor('same-remote'),
    })

    // `generation_operations_provider_operation`. Without it a reconciliation
    // could settle one remote job twice, under two rows.
    expect(clash.ok).toBe(false)
  })
})

// ===========================================================================
// 5 — authorisation and privilege, which is the half no fixture can reach
// ===========================================================================

describe('5 — who may read', () => {
  test('a member reads their own workspace’s operations', async () => {
    await reserve(mine.workspaceId, 'read-mine')

    const rows = await restSelect<{ id: string }>(
      mine.credentials,
      `generation_operations?workspace_id=eq.${mine.workspaceId}&select=id`,
    )

    expect(rows.ok).toBe(true)
    expect(rows.rows.length).toBeGreaterThan(0)
  })

  test('a member of another workspace reads nothing of ours', async () => {
    await reserve(mine.workspaceId, 'read-isolation')

    const rows = await restSelect<{ id: string }>(
      theirs.credentials,
      `generation_operations?workspace_id=eq.${mine.workspaceId}&select=id`,
    )

    // RLS filters rather than errors, so the assertion is on the count. An
    // empty array is the policy working.
    expect(rows.rows).toEqual([])
  })

  test('an anonymous caller reads nothing', async () => {
    await reserve(mine.workspaceId, 'read-anon')

    const rows = await restSelect<{ id: string }>(anonymous, 'generation_operations?select=id')

    expect(rows.rows).toEqual([])
  })
})

describe('6 — who may write, which is nobody with a browser', () => {
  test('an authenticated insert is refused', async () => {
    const response = await restInsert(mine.credentials, 'generation_operations', [
      {
        workspace_id: mine.workspaceId,
        idempotency_key: keyFor('handwritten'),
        request_fingerprint: FINGERPRINT,
        content_class: 'preview_only',
        generation_policy: GENERATION_POLICY_VERSION,
        provider: 'xai',
        max_spend_usd: 999,
        reserved_usd: 0,
      },
    ])

    // A reservation somebody granted themselves against their own ceiling is
    // exactly what the revoke exists to stop.
    expect(response.ok).toBe(false)
    expect(await rowsForKey('handwritten')).toEqual([])
  })

  test('an authenticated update is refused rather than silently filtered', async () => {
    const response = await restUpdate(
      mine.credentials,
      `generation_operations?workspace_id=eq.${mine.workspaceId}`,
      { reserved_usd: 0 },
    )

    // `append_only_grants.sql`'s lesson: with the grant in place RLS would
    // filter the update to zero rows and PostgREST would answer **200 with an
    // empty array** — indistinguishable from success. The revoke is what makes
    // it an error somebody can see.
    expect(response.ok).toBe(false)
  })

  test('an authenticated delete is refused', async () => {
    const response = await restDelete(
      mine.credentials,
      `generation_operations?workspace_id=eq.${mine.workspaceId}`,
    )

    expect(response.ok).toBe(false)
  })

  test('zeroing a reservation by hand is impossible from a browser', async () => {
    const operation = await reserved(mine.workspaceId, 'no-hand-release')

    const response = await restUpdate(
      mine.credentials,
      `generation_operations?id=eq.${operation.id}`,
      { reserved_usd: 0, billing_outcome: 'none' },
    )

    expect(response.ok).toBe(false)

    const row = await rowForKey('no-hand-release')
    expect(Number(row.reserved_usd)).toBeCloseTo(0.12, 6)
  })
})

describe('7 — who may execute the functions', () => {
  test('an anonymous caller may not reserve', async () => {
    const response = await reserve(mine.workspaceId, 'anon-reserve', {}, anonymous)

    // D98's correction: `revoke … from public` would have left `anon`'s direct
    // grant in place, and this is the assertion that catches that.
    expect(response.ok).toBe(false)
    expect(await rowsForKey('anon-reserve')).toEqual([])
  })

  test('an authenticated caller may not reserve', async () => {
    const response = await reserve(mine.workspaceId, 'auth-reserve', {}, mine.credentials)

    expect(response.ok).toBe(false)
    expect(await rowsForKey('auth-reserve')).toEqual([])
  })

  test('an authenticated caller may not advance', async () => {
    const operation = await reserved(mine.workspaceId, 'auth-advance')

    const response = await advance(operation.id, { p_status: 'submitted' }, mine.credentials)

    expect(response.ok).toBe(false)
    expect((await rowForKey('auth-advance')).status).toBe('reserved')
  })

  test('the service role may not reserve into a workspace that does not exist', async () => {
    const response = await reserve('00000000-0000-4000-8000-0000000d0ead', 'no-workspace')

    expect(response.ok).toBe(false)
    expect(response.errorCode).toBe('42501')
  })
})

// ===========================================================================
// 8 — the ledger linkage
// ===========================================================================

describe('8 — the link to agent_runs', () => {
  test('an operation can point at the ledger row it settled into', async () => {
    const ledger = await restInsert<{ id: string }>(service, 'agent_runs', [
      {
        workspace_id: mine.workspaceId,
        agent: 'media_generator',
        model: 'grok-imagine-video-1.5-lite',
        status: 'ok',
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_creation_tokens: 0,
        web_searches: 0,
        usd: 0.12,
        reason: null,
      },
    ])

    const agentRunId = ledger.rows[0]?.id
    expect(typeof agentRunId).toBe('string')

    const operation = await reserved(mine.workspaceId, 'ledger-link')
    await advance(operation.id, {
      p_status: 'submitted',
      p_provider_operation_id: keyFor('ledger-link'),
    })
    await advance(operation.id, {
      p_status: 'succeeded',
      p_billing_outcome: 'settled',
      p_settled_usd: 0.12,
      p_agent_run_id: agentRunId,
    })

    expect((await rowForKey('ledger-link')).agent_run_id).toBe(agentRunId)
  })

  test('settled ledger spend counts against the same ceiling as a reservation', async () => {
    await restInsert<{ id: string }>(service, 'agent_runs', [
      {
        workspace_id: theirs.workspaceId,
        agent: 'media_generator',
        model: 'grok-imagine-video-1.5-lite',
        status: 'ok',
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_creation_tokens: 0,
        web_searches: 0,
        usd: 0.29,
        reason: null,
      },
    ])

    const refused = await reserve(theirs.workspaceId, 'ledger-cap', { p_monthly_cap_usd: 0.3 })

    expect(refused.ok).toBe(false)
    expect(refused.errorCode).toBe('45013')
  })
})
