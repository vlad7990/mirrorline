/**
 * Packet 5A's tests: the co-pilot's spend lands on the right tenant, or does
 * not happen.
 *
 * ============================================================================
 * A fake Supabase client, and why that is the right fixture here
 * ============================================================================
 *
 * What is under test is **attribution and admission control** — which
 * `workspace_id` a row carries, and whether a call is refused before it is
 * made. Both are decided in this process from what the table returns, so a
 * fixture that records the inserts and controls the selects asserts exactly
 * the thing that broke, hermetically and for free.
 *
 * It is deliberately **not** a substitute for a live-database test. Whether
 * `agent_runs` actually refuses a browser's insert is a policy question that
 * only a real project can answer, and `niche-scan.db.test.ts` already answers
 * it ("the spend log is written by jobs, not by browsers"). This file does not
 * re-mock that and must never be read as covering it.
 *
 * The five cases the owner asked for, in order: two independent tenants,
 * incorrect workspace identity, an unavailable ledger, an exceeded allowance,
 * and correct ledger attribution.
 */

import { beforeEach, describe, expect, test, vi } from 'vitest'

import { databaseSpendGate } from './copilot-ledger-gate'

const SPIK = '11111111-1111-4111-8111-111111111111'
const MAYA = '22222222-2222-4222-8222-222222222222'

const MODEL = 'claude-sonnet-5'

/** Enough usage to cost a measurable amount, so $0 cannot pass by accident. */
const USAGE = {
  inputTokens: 10_000,
  outputTokens: 2_000,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
} as const

interface Insert {
  readonly table: string
  readonly row: Record<string, unknown>
}

/**
 * A Supabase double that records inserts and serves a scripted month.
 *
 * `rows` is what a select on `agent_runs` returns for the filtered workspace;
 * `selectFails` makes the read error, which is the "ledger unavailable" case.
 */
function fakeClient(options: {
  rowsByWorkspace?: Record<string, readonly { usd: number }[]>
  selectFails?: boolean
}) {
  const inserts: Insert[] = []
  const rowsByWorkspace = options.rowsByWorkspace ?? {}

  const client = {
    from(table: string) {
      let filteredWorkspace: string | null = null

      const builder: Record<string, unknown> = {
        insert(row: Record<string, unknown>) {
          inserts.push({ table, row })
          return Promise.resolve({ data: null, error: null })
        },
        select() {
          return builder
        },
        eq(column: string, value: string) {
          if (column === 'workspace_id') filteredWorkspace = value
          return builder
        },
        gte() {
          return builder
        },
        then(resolve: (value: unknown) => unknown) {
          if (options.selectFails) {
            return Promise.resolve({
              data: null,
              error: { message: 'connection reset', code: '08006' },
            }).then(resolve)
          }

          // The filter is honoured, which is the whole point: a gate that read
          // every workspace's rows would report one tenant's spend to another.
          const rows = filteredWorkspace === null ? [] : (rowsByWorkspace[filteredWorkspace] ?? [])
          return Promise.resolve({ data: rows, error: null }).then(resolve)
        },
      }

      return builder
    },
  }

  return { client: client as never, inserts }
}

beforeEach(() => {
  vi.restoreAllMocks()
})

/* -------------------------------------------------------------------------- */
/* Correct ledger attribution                                                 */
/* -------------------------------------------------------------------------- */

describe('attribution', () => {
  test('a run is written against the workspace the gate was built for', async () => {
    // Arrange
    const { client, inserts } = fakeClient({ rowsByWorkspace: { [SPIK]: [] } })
    const gate = databaseSpendGate(SPIK, client)

    // Act
    await gate.record(MODEL, USAGE, new Date('2026-12-04T10:00:00Z'))

    // Assert
    expect(inserts).toHaveLength(1)
    expect(inserts[0]?.table).toBe('agent_runs')
    expect(inserts[0]?.row.workspace_id).toBe(SPIK)
    expect(inserts[0]?.row.agent).toBe('copilot')
    expect(inserts[0]?.row.status).toBe('ok')
  })

  test('the recorded cost is the real usage, not zero', async () => {
    const { client, inserts } = fakeClient({ rowsByWorkspace: { [SPIK]: [] } })
    const gate = databaseSpendGate(SPIK, client)

    await gate.record(MODEL, USAGE, new Date('2026-12-04T10:00:00Z'))

    // The arithmetic is `spend.ts`'s and is tested there; what matters here is
    // that a real cost reached the row rather than a default.
    expect(Number(inserts[0]?.row.usd)).toBeGreaterThan(0)
    expect(inserts[0]?.row.input_tokens).toBe(USAGE.inputTokens)
    expect(inserts[0]?.row.output_tokens).toBe(USAGE.outputTokens)
  })

  test('no web searches are claimed — the co-pilot runs none', async () => {
    const { client, inserts } = fakeClient({ rowsByWorkspace: { [SPIK]: [] } })

    await databaseSpendGate(SPIK, client).record(MODEL, USAGE, new Date())

    expect(inserts[0]?.row.web_searches).toBe(0)
  })
})

/* -------------------------------------------------------------------------- */
/* Two independent tenants                                                    */
/* -------------------------------------------------------------------------- */

describe('two independent tenants', () => {
  test("one tenant's spend is invisible to the other's gate", async () => {
    /*
     * Arrange — SPIK is over the cap once this request is projected; Maya has
     * spent nothing.
     *
     * The figure is derived, not picked. Sonnet 5 is $3/M in and $15/M out, so
     * 5,000 prompt + 2,000 max output projects at
     * `5_000/1e6*3 + 2_000/1e6*15 = $0.045`, against `DEFAULT_MONTHLY_CAP_USD`
     * of $20. A month at $19.98 therefore exceeds it and a month at $19.90
     * would not — which is the mistake the first draft of this test made, and
     * the gate was right to allow it.
     */
    const { client } = fakeClient({
      rowsByWorkspace: {
        [SPIK]: [{ usd: 19.98 }],
        [MAYA]: [],
      },
    })
    const now = new Date('2026-12-04T10:00:00Z')

    // Act
    const spikDecision = await databaseSpendGate(SPIK, client).check(MODEL, 5_000, 2_000, now)
    const mayaDecision = await databaseSpendGate(MAYA, client).check(MODEL, 5_000, 2_000, now)

    // Assert — this is the defect in one assertion. With the shared constant
    // both of these read the same bucket, so SPIK exhausting the month refused
    // Maya too.
    expect(spikDecision.allowed).toBe(false)
    expect(mayaDecision.allowed).toBe(true)
  })

  test('each tenant writes only its own rows', async () => {
    const { client, inserts } = fakeClient({ rowsByWorkspace: { [SPIK]: [], [MAYA]: [] } })
    const now = new Date('2026-12-04T10:00:00Z')

    await databaseSpendGate(SPIK, client).record(MODEL, USAGE, now)
    await databaseSpendGate(MAYA, client).record(MODEL, USAGE, now)

    expect(inserts.map((entry) => entry.row.workspace_id)).toEqual([SPIK, MAYA])
  })
})

/* -------------------------------------------------------------------------- */
/* Incorrect workspace identity                                               */
/* -------------------------------------------------------------------------- */

describe('incorrect workspace identity', () => {
  /**
   * The gate cannot be told which workspace to bill at call time.
   *
   * `check` and `record` take a model, tokens and usage — **no workspace
   * parameter**. The id is bound once when the gate is constructed, by the
   * route, from the session. This asserts the shape rather than a behaviour,
   * because the shape is the control: there is no argument to forge.
   */
  test('neither check nor record accepts a workspace id', () => {
    const { client } = fakeClient({ rowsByWorkspace: { [SPIK]: [] } })
    const gate = databaseSpendGate(SPIK, client)

    // `(model, promptTokens, maxOutputTokens, now)` and `(model, usage, now)`.
    expect(gate.check).toHaveLength(4)
    expect(gate.record).toHaveLength(3)
  })

  test('a gate built for one tenant never reads or writes another, whatever it is asked', async () => {
    const { client, inserts } = fakeClient({
      rowsByWorkspace: { [SPIK]: [{ usd: 19.98 }], [MAYA]: [] },
    })
    const gate = databaseSpendGate(MAYA, client)

    // Act — the only inputs available are model and usage. Neither can move
    // the row to SPIK.
    await gate.record(MODEL, USAGE, new Date())

    // Assert
    expect(inserts.every((entry) => entry.row.workspace_id === MAYA)).toBe(true)
    expect(inserts.some((entry) => entry.row.workspace_id === SPIK)).toBe(false)
  })
})

/* -------------------------------------------------------------------------- */
/* Unavailable ledger — must fail closed                                      */
/* -------------------------------------------------------------------------- */

describe('an unavailable ledger', () => {
  test('refuses the call rather than assuming a month at zero', async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { client } = fakeClient({ selectFails: true })

    // Act
    const decision = await databaseSpendGate(SPIK, client).check(MODEL, 5_000, 2_000, new Date())

    // Assert — the one direction a spend guard must never fail in. A read that
    // failed is not a month at zero; guessing zero would turn one database
    // hiccup into an uncapped month.
    expect(decision.allowed).toBe(false)
    if (!decision.allowed) {
      expect(decision.reason).toContain('could not read the month ledger')
    }
  })

  test('a month that cannot be read reports null, never a figure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { client } = fakeClient({ selectFails: true })

    const monthUsd = await databaseSpendGate(SPIK, client).record(MODEL, USAGE, new Date())

    // `null`, so the adapter shows no summary. `0` here would be rendered as
    // "spend this month $0.00" — a call that was made, billed, and reported as
    // free.
    expect(monthUsd).toBeNull()
  })
})

/* -------------------------------------------------------------------------- */
/* Exceeded allowance                                                         */
/* -------------------------------------------------------------------------- */

describe('an exceeded allowance', () => {
  test('a workspace over its monthly cap is refused before the call', async () => {
    const { client } = fakeClient({ rowsByWorkspace: { [SPIK]: [{ usd: 20.5 }] } })

    const decision = await databaseSpendGate(SPIK, client).check(MODEL, 5_000, 2_000, new Date())

    expect(decision.allowed).toBe(false)
    if (!decision.allowed) {
      expect(decision.message).toContain('cap')
    }
  })

  test('a request too large for one go is refused on its own ceiling', async () => {
    const { client } = fakeClient({ rowsByWorkspace: { [SPIK]: [] } })

    // An enormous prompt against an empty month: the refusal must come from the
    // per-request ceiling, not from the cap.
    const decision = await databaseSpendGate(SPIK, client).check(
      MODEL,
      5_000_000,
      8_000,
      new Date(),
    )

    expect(decision.allowed).toBe(false)
    if (!decision.allowed) {
      expect(decision.reason).toContain('per-request ceiling')
    }
  })

  test('a refusal is recorded at zero, so a working cap is visible', async () => {
    const { client, inserts } = fakeClient({ rowsByWorkspace: { [SPIK]: [{ usd: 20.5 }] } })
    const gate = databaseSpendGate(SPIK, client)

    await gate.noteRefusal?.(MODEL, 'cap reached', new Date())

    expect(inserts).toHaveLength(1)
    expect(inserts[0]?.row.status).toBe('refused')
    expect(inserts[0]?.row.workspace_id).toBe(SPIK)
    expect(Number(inserts[0]?.row.usd)).toBe(0)
  })

  test('the recorded reason is a reason, never a question', async () => {
    const { client, inserts } = fakeClient({ rowsByWorkspace: { [SPIK]: [] } })

    await databaseSpendGate(SPIK, client).noteRefusal?.(MODEL, 'cap reached', new Date())

    // 18 §3.3: questions are not logged. The gate is never handed the question,
    // so there is nothing here that could leak it — asserted so that a future
    // edit threading the question through fails this test.
    expect(inserts[0]?.row.reason).toBe('cap reached')
  })
})
