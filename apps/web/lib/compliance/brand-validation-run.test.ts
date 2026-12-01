/**
 * The test the whole change exists for: **a report that has been validated is
 * never validated again.**
 *
 * ============================================================================
 * What is counted, and why both counters matter
 * ============================================================================
 *
 * `countTokens` is counted as well as `create`. It is a network round trip to
 * the provider before every assessment — cheap, but a run that "spent nothing"
 * while making three of them has not stopped reaching the provider, and the
 * requirement is that opening a report *"must not automatically execute another
 * paid brand-validation call"*. Counting only the expensive call would let a
 * version of this pass that still touched the provider once per brief per
 * press.
 *
 * ============================================================================
 * Positive and negative
 * ============================================================================
 *
 * - **Positive**: a first run reaches the provider once per brief and stores
 *   what came back, keyed by the digest of what was sent.
 * - **Negative**: a second run over those stored results reaches it **zero**
 *   times, reads no ledger, and writes no row.
 *
 * The second is the assertion that would have failed before this change — every
 * time, on every page view.
 */

import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { StoredBrandAssessment } from './brand-validation'

const CLEAN_REPLY = JSON.stringify({
  outcome: 'aligned',
  confidence: 'high',
  stances: [],
  concerns: [],
  evidence: ['Your dog is not being dominant. They are frightened.'],
  rationale: 'Force-free throughout, and the CTA is their own service.',
})

const counted = vi.fn()
const created = vi.fn()
const ledgerReads = vi.fn()
const upserted: { readonly row: Record<string, unknown>; readonly options: unknown }[] = []
const inserted: Record<string, unknown>[] = []

let hasKey = true
let reply: string = CLEAN_REPLY

vi.mock('../agents/anthropic-client', () => ({
  hasAnthropicKey: () => hasKey,
  anthropicClient: () => ({
    messages: {
      countTokens: async () => {
        counted()
        return { input_tokens: 1_200 }
      },
      create: async (body: unknown) => {
        created(body)
        return {
          content: [{ type: 'text', text: reply }],
          usage: {
            input_tokens: 1_200,
            output_tokens: 300,
            cache_read_input_tokens: 0,
            cache_creation_input_tokens: 0,
          },
        }
      },
    },
  }),
}))

vi.mock('../agents/service-client', () => ({
  createAgentServiceClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          gte: async () => {
            ledgerReads()
            return { data: [{ usd: 0 }], error: null }
          },
        }),
      }),
      insert: async (row: Record<string, unknown>) => {
        inserted.push(row)
        return { error: null }
      },
      upsert: async (row: Record<string, unknown>, options: unknown) => {
        upserted.push({ row, options })
        return { error: null }
      },
    }),
  }),
}))

const { runBrandValidation } = await import('./brand-validation-run')
const { APPROVED_FACTS, FORCE_FREE_TRAINER, briefWith } = await import('./brand-fixtures')
const { brandRequirementsFor } = await import('./brand-requirements')
const { revisionFor } = await import('./brand-validation')

type Brief = ReturnType<typeof briefWith>

const WORKSPACE = '00000000-0000-4000-8000-000000000001'
const REPORT = '00000000-0000-4000-8000-0000000000aa'
const REQUIREMENTS = brandRequirementsFor(FORCE_FREE_TRAINER, APPROVED_FACTS)

function request(briefs: readonly Brief[], stored: readonly StoredBrandAssessment[] = []) {
  return {
    workspaceId: WORKSPACE,
    reportId: REPORT,
    ideas: briefs,
    profile: FORCE_FREE_TRAINER,
    approvedFacts: APPROVED_FACTS,
    stored,
    now: new Date('2026-12-01T12:00:00.000Z'),
  }
}

/** What the store would hold after a successful run over these briefs. */
function storedAfter(briefs: readonly Brief[]): readonly StoredBrandAssessment[] {
  return briefs.map((idea) => ({
    ...revisionFor(idea, REQUIREMENTS),
    assessment: JSON.parse(CLEAN_REPLY),
  }))
}

beforeEach(() => {
  counted.mockClear()
  created.mockClear()
  ledgerReads.mockClear()
  upserted.length = 0
  inserted.length = 0
  hasKey = true
  reply = CLEAN_REPLY
})

describe('a first run pays once per brief', () => {
  test('reaches the provider once per brief and stores each reply', async () => {
    const briefs = [briefWith({ hook: 'One.' }), briefWith({ hook: 'Two.' })]

    const outcome = await runBrandValidation(request(briefs))

    expect(created).toHaveBeenCalledTimes(2)
    expect(outcome).toMatchObject({ attempted: 2, saved: 2, alreadyCurrent: 0 })
    expect(upserted).toHaveLength(2)
  })

  test('stores the digest of what was sent, and the model that answered', async () => {
    const idea = briefWith()

    await runBrandValidation(request([idea]))

    const expected = revisionFor(idea, REQUIREMENTS)
    expect(upserted[0]?.row).toMatchObject({
      workspace_id: WORKSPACE,
      report_id: REPORT,
      brief_revision: expected.briefRevision,
      brand_revision: expected.brandRevision,
      policy_version: expected.policyVersion,
      model: 'claude-sonnet-5',
    })
  })

  test('asks the database to ignore a duplicate rather than raise one', async () => {
    // The idempotency protection is the unique constraint; this is the line
    // that lets a conflict be the protection working rather than an error.
    await runBrandValidation(request([briefWith()]))

    expect(upserted[0]?.options).toMatchObject({
      onConflict: 'report_id,brief_revision,brand_revision,policy_version',
      ignoreDuplicates: true,
    })
  })
})

describe('a second run pays nothing', () => {
  test('reaches the provider zero times when every brief is current', async () => {
    // The assertion that would have failed before this change, on every single
    // page view.
    const briefs = [briefWith({ hook: 'One.' }), briefWith({ hook: 'Two.' })]

    const outcome = await runBrandValidation(request(briefs, storedAfter(briefs)))

    expect(created).not.toHaveBeenCalled()
    expect(counted).not.toHaveBeenCalled()
    expect(outcome).toEqual({ attempted: 0, saved: 0, alreadyCurrent: 2, refusedBecause: null })
  })

  test('reads no ledger and writes no row', async () => {
    // Not merely "cheap" — it does not touch the spend ledger or the store at
    // all, so a validated report costs nothing to look at however often.
    const briefs = [briefWith()]

    await runBrandValidation(request(briefs, storedAfter(briefs)))

    expect(ledgerReads).not.toHaveBeenCalled()
    expect(upserted).toEqual([])
    expect(inserted).toEqual([])
  })

  test('pays only for the brief that changed', async () => {
    const unchanged = briefWith({ hook: 'Unchanged.' })
    const edited = briefWith({ hook: 'Edited after it was checked.' })

    // Stored: the unchanged brief, plus the edited brief's *old* text.
    const stored = storedAfter([unchanged, briefWith({ hook: 'Before the edit.' })])

    const outcome = await runBrandValidation(request([unchanged, edited], stored))

    expect(created).toHaveBeenCalledTimes(1)
    expect(outcome).toMatchObject({ attempted: 1, saved: 1, alreadyCurrent: 1 })
  })
})

describe('nothing is stored that should not be', () => {
  test('a reply that does not parse is not stored', async () => {
    // A stored failure would freeze a transient one into a permanent
    // "not checked", and every later read would fail closed with nobody having
    // decided to retry.
    reply = 'not json at all'

    const outcome = await runBrandValidation(request([briefWith()]))

    expect(created).toHaveBeenCalledTimes(1)
    expect(outcome).toMatchObject({ attempted: 1, saved: 0 })
    expect(upserted).toEqual([])
  })

  test('no API key means no client is built and nothing is stored', async () => {
    hasKey = false

    const outcome = await runBrandValidation(request([briefWith()]))

    expect(created).not.toHaveBeenCalled()
    expect(counted).not.toHaveBeenCalled()
    expect(upserted).toEqual([])
    expect(outcome.refusedBecause).toContain('no API key')
  })

  test('a report with no briefs says so rather than running', async () => {
    const outcome = await runBrandValidation(request([]))

    expect(created).not.toHaveBeenCalled()
    expect(outcome.refusedBecause).toBe('this report has no briefs')
  })
})
