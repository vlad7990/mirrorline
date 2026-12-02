/**
 * The three axes, and the proof that SQL agrees with them.
 *
 * The transition tables exist twice — here and in
 * `advance_generation_operation` — because the application needs a typed
 * refusal and the database needs the guarantee. Two copies of a rule is a
 * liability unless something compares them, so the last describe block reads
 * the migration and matches it edge for edge. Without that, the first
 * divergence would show up as a transition the database accepted and this build
 * thought impossible, on a row holding money.
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

import { MEDIA_AGENT } from '../ledger'
import {
  GENERATION_POLICY_VERSION,
  isKnownGenerationPolicy,
  KNOWN_GENERATION_POLICIES,
} from './policy'
import {
  BILLING_TRANSITIONS,
  type BillingOutcome,
  canAdvanceBilling,
  canAdvanceCancellation,
  canAdvanceStatus,
  CANCELLATION_TRANSITIONS,
  isReservationHeld,
  isRetryable,
  isTerminalStatus,
  type OperationStatus,
  parseBillingOutcome,
  parseCancellationState,
  parseGenerationOperation,
  parseOperationStatus,
  STATUS_TRANSITIONS,
} from './state'

const REPO_ROOT = fileURLToPath(new URL('../../../../../', import.meta.url))
const MIGRATION = path.join(
  REPO_ROOT,
  'supabase',
  'migrations',
  '20261201220000_generation_operations.sql',
)

describe('status transitions', () => {
  test('a state can always stay where it is', () => {
    for (const status of Object.keys(STATUS_TRANSITIONS) as OperationStatus[]) {
      expect(canAdvanceStatus(status, status)).toBe(true)
    }
  })

  test.each([
    ['reserved', 'submitted'],
    ['reserved', 'submission_unknown'],
    ['reserved', 'cancelled'],
    ['submitted', 'succeeded'],
    ['submitted', 'submission_unknown'],
    ['submitted', 'abandoned'],
    ['submission_unknown', 'succeeded'],
    ['abandoned', 'succeeded'],
    ['abandoned', 'refused'],
    ['failed', 'abandoned'],
  ] as const)('%s may become %s', (from, to) => {
    expect(canAdvanceStatus(from, to)).toBe(true)
  })

  test.each([
    ['succeeded', 'failed'],
    ['succeeded', 'abandoned'],
    ['refused', 'submitted'],
    ['cancelled', 'succeeded'],
    ['submitted', 'reserved'],
    // The one that would be a second bill: a lost submission must never go
    // back to "ready to submit".
    ['submission_unknown', 'reserved'],
    ['submission_unknown', 'submitted'],
    ['abandoned', 'submitted'],
    ['failed', 'submitted'],
  ] as const)('%s may not become %s', (from, to) => {
    expect(canAdvanceStatus(from, to)).toBe(false)
  })

  test('succeeded, refused and cancelled are the terminal three', () => {
    const terminal = (Object.keys(STATUS_TRANSITIONS) as OperationStatus[]).filter(isTerminalStatus)

    expect(terminal.sort()).toEqual(['cancelled', 'refused', 'succeeded'])
  })

  test('abandoned is deliberately not terminal', () => {
    // "We stopped waiting" has to stay reconcilable. If it were terminal the
    // row would be a permanent record of a question nobody can answer, and the
    // reservation behind it could never be released.
    expect(isTerminalStatus('abandoned')).toBe(false)
  })
})

describe('cancellation is its own axis', () => {
  test('none may only become requested', () => {
    expect(CANCELLATION_TRANSITIONS.none).toEqual(['requested'])
  })

  test('a request may be confirmed or found impossible, and nothing else', () => {
    expect([...CANCELLATION_TRANSITIONS.requested].sort()).toEqual(['confirmed', 'unsupported'])
  })

  test('confirmed is never reached without asking first', () => {
    // The conflation this prevents: a local timeout writing "the provider
    // cancelled it". There is no edge from `none` to `confirmed`, so a caller
    // that never asked cannot record an answer.
    expect(canAdvanceCancellation('none', 'confirmed')).toBe(false)
    expect(canAdvanceCancellation('none', 'unsupported')).toBe(false)
  })

  test.each([
    ['confirmed', 'requested'],
    ['unsupported', 'requested'],
    ['requested', 'none'],
  ] as const)('%s may not go back to %s', (from, to) => {
    expect(canAdvanceCancellation(from, to)).toBe(false)
  })
})

describe('billing is the third axis, and the one that frees money', () => {
  test('an unknown bill may become any of the three answers', () => {
    expect([...BILLING_TRANSITIONS.unknown].sort()).toEqual(['none', 'settled', 'unresolved'])
  })

  test('an unresolved bill may still be settled later', () => {
    // The edge that matters: somebody reads an invoice weeks later, and the
    // exposure held open by not knowing is finally released.
    expect(canAdvanceBilling('unresolved', 'settled')).toBe(true)
  })

  test('a settled bill is final', () => {
    expect(BILLING_TRANSITIONS.settled).toEqual([])
    expect(canAdvanceBilling('settled', 'unresolved')).toBe(false)
    expect(canAdvanceBilling('settled', 'none')).toBe(false)
  })

  test.each([
    ['unknown', true],
    ['unresolved', true],
    ['settled', false],
    ['none', false],
  ] as const)('a %s bill holds the reservation: %s', (billing, held) => {
    expect(isReservationHeld(billing as BillingOutcome)).toBe(held)
  })
})

describe('what may be retried, which is almost nothing', () => {
  test('a failed operation with nothing billed may be retried', () => {
    expect(isRetryable('failed', 'none')).toBe(true)
  })

  test.each([
    ['submission_unknown', 'unresolved'],
    ['abandoned', 'unresolved'],
    ['failed', 'unresolved'],
    ['failed', 'unknown'],
    ['submitted', 'unknown'],
    ['succeeded', 'settled'],
    ['refused', 'none'],
  ] as const)('%s with a %s bill may not', (status, billing) => {
    // The money rule: an unresolved billable operation is never retried
    // automatically, and a `succeeded` one is not retried at all.
    expect(isRetryable(status as OperationStatus, billing as BillingOutcome)).toBe(false)
  })
})

describe('the parsers fail closed', () => {
  test.each(['reserved', 'submitted', 'submission_unknown', 'succeeded', 'abandoned'])(
    'accepts %s',
    (value) => {
      expect(parseOperationStatus(value)).toBe(value)
    },
  )

  test.each([
    ['a status we renamed', 'in_flight'],
    ['the empty string', ''],
    ['a number', 7],
    ['null', null],
    ['undefined', undefined],
    ['an object', {}],
  ])('refuses %s', (_label, value) => {
    expect(parseOperationStatus(value)).toBeNull()
    expect(parseCancellationState(value)).toBeNull()
    expect(parseBillingOutcome(value)).toBeNull()
  })
})

const ROW = {
  id: '11111111-1111-4111-8111-111111111111',
  workspace_id: '00000000-0000-4000-8000-000000000001',
  idempotency_key: 'a-fixture-key',
  request_fingerprint: 'a'.repeat(64),
  content_class: 'preview_only',
  generation_policy: GENERATION_POLICY_VERSION,
  provider: 'xai',
  provider_operation_id: null,
  status: 'reserved',
  cancellation: 'none',
  billing_outcome: 'unknown',
  // As PostgREST really sends a `numeric`: a string.
  max_spend_usd: '0.500000',
  reserved_usd: '0.120000',
  settled_usd: null,
  agent_run_id: null,
  submitted_at: null,
  resolved_at: null,
}

describe('reading a row', () => {
  test('numerics arriving as strings become numbers', () => {
    const operation = parseGenerationOperation(ROW)

    expect(operation?.maxSpendUsd).toBe(0.5)
    expect(operation?.reservedUsd).toBe(0.12)
    expect(operation?.settledUsd).toBeNull()
  })

  test('a settled figure of zero is kept, and is not read as absent', () => {
    // `0` and `null` are opposite facts here: "it cost nothing" against "we do
    // not know yet". A parser that conflated them would release a reservation
    // on an operation whose bill was never established.
    const operation = parseGenerationOperation({ ...ROW, settled_usd: '0.000000' })

    expect(operation?.settledUsd).toBe(0)
  })

  test.each([
    ['an unknown status', { status: 'in_flight' }],
    ['a missing workspace', { workspace_id: null }],
    ['a missing key', { idempotency_key: '' }],
    ['an unreadable reservation', { reserved_usd: 'quite a lot' }],
    ['an unknown billing outcome', { billing_outcome: 'maybe' }],
  ])('discards the whole row for %s', (_label, overrides) => {
    // One unreadable field discards the operation rather than yielding a
    // half-parsed one: a reconciler acting on a defaulted status is how an
    // unresolved bill gets released.
    expect(parseGenerationOperation({ ...ROW, ...overrides })).toBeNull()
  })

  test.each([
    ['null', null],
    ['a string', 'row'],
    ['a number', 1],
  ])('refuses %s outright', (_label, value) => {
    expect(parseGenerationOperation(value)).toBeNull()
  })
})

describe('the policy version', () => {
  test('the current version is known', () => {
    expect(isKnownGenerationPolicy(GENERATION_POLICY_VERSION)).toBe(true)
    expect(KNOWN_GENERATION_POLICIES).toContain(GENERATION_POLICY_VERSION)
  })

  test.each([
    ['an older section', 'publication-policy/15.2'],
    ['a plausible typo', 'publication-policy/16.30'],
    ['the empty string', ''],
    ['null', null],
    ['a number', 16.3],
  ])('refuses %s', (_label, value) => {
    expect(isKnownGenerationPolicy(value)).toBe(false)
  })
})

// ===========================================================================
// The mirror
// ===========================================================================

/** The `case <column> … end` block for one axis, as SQL text. */
function caseBlock(sql: string, column: string): string {
  const start = sql.indexOf(`case v_row.${column}`)
  expect(start).toBeGreaterThan(-1)

  const end = sql.indexOf('end;', start)
  expect(end).toBeGreaterThan(start)

  return sql.slice(start, end)
}

/** `when 'x' then array['a', 'b']` becomes `{ x: ['a', 'b'] }`. */
function edgesIn(block: string): Record<string, string[]> {
  const edges: Record<string, string[]> = {}
  const pattern = /when '(\w+)' then\s*array\[([^\]]*)\]/g

  let match = pattern.exec(block)
  while (match !== null) {
    const from = match[1] as string
    const list = match[2] as string

    edges[from] = list
      .split(',')
      .map((value) => value.trim().replace(/^'|'$/g, ''))
      .filter((value) => value.length > 0)
      .sort()

    match = pattern.exec(block)
  }

  return edges
}

/** Only the states with at least one outgoing edge; SQL omits the terminals. */
function nonTerminal(table: Readonly<Record<string, readonly string[]>>): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(table)
      .filter(([, targets]) => targets.length > 0)
      .map(([from, targets]) => [from, [...targets].sort()]),
  )
}

describe('the migration holds the same tables this module does', () => {
  test('status edges match, in both directions', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    expect(edgesIn(caseBlock(sql, 'status'))).toEqual(nonTerminal(STATUS_TRANSITIONS))
  })

  test('cancellation edges match', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    expect(edgesIn(caseBlock(sql, 'cancellation'))).toEqual(nonTerminal(CANCELLATION_TRANSITIONS))
  })

  test('billing edges match', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    expect(edgesIn(caseBlock(sql, 'billing_outcome'))).toEqual(nonTerminal(BILLING_TRANSITIONS))
  })

  test('the reservation is released on exactly the resolved outcomes', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    // The SQL says `when v_billing in ('settled', 'none') then 0`, and
    // `isReservationHeld` says the same thing inverted. Asserted as text
    // because the behaviour is a `case` expression rather than a table.
    expect(sql).toContain("when v_billing in ('settled', 'none') then 0")
    expect(isReservationHeld('settled')).toBe(false)
    expect(isReservationHeld('none')).toBe(false)
  })

  test('the function sums the same agent the ledger writes', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    // The duplication is unavoidable — a `plpgsql` function cannot import a
    // TypeScript constant — so it is asserted instead. A cap summing the wrong
    // agent reads as a cap with room in it, which is the failure with no error
    // attached that this codebase keeps writing down.
    expect(sql).toContain(`r.agent = '${MEDIA_AGENT}'`)
  })

  test('every value the tables name appears in the migration', async () => {
    const sql = await readFile(MIGRATION, 'utf8')

    for (const value of [
      ...Object.keys(STATUS_TRANSITIONS),
      ...Object.keys(CANCELLATION_TRANSITIONS),
      ...Object.keys(BILLING_TRANSITIONS),
    ]) {
      expect(sql).toContain(`'${value}'`)
    }
  })
})
