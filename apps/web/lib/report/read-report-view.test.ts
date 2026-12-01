/**
 * The reader's wiring, which is the part that was missing rather than wrong.
 *
 * `snapshot.test.ts` proves the snapshot and `view-model.test.ts` proves the
 * mapping. Neither could prove that anything joins them, because until now
 * nothing did. These tests are about the joins:
 *
 * - the brand check's verdict reaches the gate,
 * - the approved facts handed to the brand check are the same list the
 *   snapshot re-verifies against,
 * - the sample skips the paid call,
 * - a missing key skips it too, and the gate refuses rather than passes,
 * - the review list names the briefs a person must read.
 *
 * The provider and the database are fakes. `readReportView` reaches for them
 * through module-level imports, so they are mocked at the module boundary —
 * threading a client through the signature instead would put a seam in
 * production code that exists only for this file.
 */

import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { NicheReportFindings } from '../niche-scan/report'
import type { VideoIdea } from '../scripts/video-idea'
import type { ClientProfile } from '../workspace/client-profile'
import type { StoredNicheReport } from '../workspace/read-niche-report'

const CLEAN_REPLY = JSON.stringify({
  outcome: 'aligned',
  confidence: 'high',
  stances: [],
  concerns: [],
  evidence: ['Your dog is not being dominant. They are frightened.'],
  rationale: 'Force-free throughout, and the CTA is their own service.',
})

const created = vi.fn()
const inserted: Record<string, unknown>[] = []
let hasKey = true
let reply: string = CLEAN_REPLY

vi.mock('../agents/anthropic-client', () => ({
  hasAnthropicKey: () => hasKey,
  anthropicClient: () => ({
    messages: {
      countTokens: async () => ({ input_tokens: 1_200 }),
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
      select: () => ({ eq: () => ({ gte: async () => ({ data: [{ usd: 0 }], error: null }) }) }),
      insert: async (row: Record<string, unknown>) => {
        inserted.push(row)
        return { error: null }
      },
    }),
  }),
}))

const { readReportView } = await import('./read-report-view')
const { briefWith, EMPTY_PROFILE, FORCE_FREE_TRAINER } = await import(
  '../compliance/brand-fixtures'
)

const NOW = new Date('2026-12-01T12:00:00.000Z')

function findings(ideas: readonly VideoIdea[]): NicheReportFindings {
  return {
    topFormats: [
      {
        name: 'The correction',
        whyItWorks: 'It answers the question owners actually ask.',
        beats: ['Hook', 'Setup', 'Payoff', 'Call to action'],
        fit: 9,
        fitReason: 'Force-free, matches her stated method.',
      },
    ],
    topHooks: [],
    topics: [],
    lengths: [],
    postingPatterns: [],
    examples: [],
    sourcesUsed: [],
    evidenceCaveat: null,
    firstVideos: ideas,
  }
}

function storedReport(ideas: readonly VideoIdea[]): StoredNicheReport {
  return {
    id: 'report-1',
    niche: 'independent dog trainers',
    status: 'complete',
    createdAt: '2026-11-30T09:00:00.000Z',
    completedAt: '2026-11-30T09:12:00.000Z',
    error: null,
    findings: findings(ideas),
  }
}

function request(ideas: readonly VideoIdea[], profile: ClientProfile = FORCE_FREE_TRAINER) {
  return {
    workspaceId: '00000000-0000-4000-8000-000000000001',
    report: storedReport(ideas),
    profile,
    isSample: false,
    now: NOW,
  }
}

beforeEach(() => {
  created.mockClear()
  inserted.length = 0
  hasKey = true
  reply = CLEAN_REPLY
})

describe('the snapshot gets a brand verdict', () => {
  test('brand-check-not-run is gone from the gate', async () => {
    // Arrange
    const ideas = [
      briefWith({ formatName: 'The correction' }),
      briefWith({ formatName: 'The myth' }),
      briefWith({ formatName: 'The walkthrough' }),
    ]

    // Act
    const { snapshot } = await readReportView(request(ideas))

    // Assert — the join this file exists to prove.
    const failures = snapshot.guarantee.briefs.flatMap((brief) => brief.failures)
    expect(failures).not.toContain('brand-check-not-run')
  })

  test('one run is logged per brief', async () => {
    const ideas = [briefWith({ formatName: 'A' }), briefWith({ formatName: 'B' })]

    await readReportView(request(ideas))

    expect(inserted).toHaveLength(2)
    expect(inserted[0]).toMatchObject({ agent: 'compliance', status: 'ok' })
  })

  test('the prompt carries the client’s own words', async () => {
    await readReportView(request([briefWith()]))

    const body = created.mock.calls[0]?.[0] as { messages: { content: string }[] } | undefined
    expect(body?.messages[0]?.content).toContain('positive reinforcement, force-free')
  })
})

describe('what skips the paid call', () => {
  test('the sample does not spend money', async () => {
    const ideas = [briefWith()]

    const { snapshot } = await readReportView({
      ...request(ideas),
      isSample: true,
      runBrandCheck: false,
    })

    expect(created).not.toHaveBeenCalled()
    expect(snapshot.isPublishable).toBe(false)
    expect(snapshot.isSample).toBe(true)
  })

  test('a report with no briefs calls nothing', async () => {
    await readReportView(request([]))

    expect(created).not.toHaveBeenCalled()
  })

  test('no API key means the gate refuses rather than passes', async () => {
    // The failure mode worth a test of its own: a local environment with no
    // key must not be an environment where every brief silently clears.
    hasKey = false

    const { snapshot } = await readReportView(request([briefWith()]))

    const failures = snapshot.guarantee.briefs.flatMap((brief) => brief.failures)
    expect(failures).toContain('brand-check-not-run')
    expect(created).not.toHaveBeenCalled()
  })

  test('an empty profile is reported as brand data missing, not as a pass', async () => {
    const { snapshot } = await readReportView(request([briefWith()], EMPTY_PROFILE))

    const failures = snapshot.guarantee.briefs.flatMap((brief) => brief.failures)
    expect(failures).toContain('brand-check-not-run')
    expect(created).not.toHaveBeenCalled()
  })
})

describe('the review list', () => {
  test('names the briefs a person must read, with the reason', async () => {
    // Arrange — a reply that quotes nothing cannot pass, so the brief needs a
    // person.
    reply = JSON.stringify({
      outcome: 'aligned',
      confidence: 'high',
      stances: [],
      concerns: [],
      evidence: [],
      rationale: 'Looks fine.',
    })

    // Act
    const { awaitingReview } = await readReportView(request([briefWith()]))

    // Assert
    expect(awaitingReview).toHaveLength(1)
    expect(awaitingReview[0]?.reason).toContain('quoted nothing from the brief')
  })

  test('is empty when every brief passed', async () => {
    const { awaitingReview } = await readReportView(request([briefWith()]))

    expect(awaitingReview).toEqual([])
  })
})

describe('the view it returns', () => {
  test('carries the client’s name and the stored scan date, unformatted', async () => {
    const { view } = await readReportView(request([briefWith()]))

    expect(view.cover.state).toBe('rendered')
    if (view.cover.state !== 'rendered') return

    expect(view.cover.data.brandName).toBe('Maya Torres Coaching')
    // As stored. Formatting is the renderer's job, and a date invented here
    // would date the research to the page view.
    expect(view.cover.data.scannedAt).toBe('2026-11-30T09:12:00.000Z')
  })

  test('the fit sentence on a format card is the scan’s own', async () => {
    const { view } = await readReportView(request([briefWith()]))

    expect(view.formatCards.state).toBe('rendered')
    if (view.formatCards.state !== 'rendered') return

    expect(view.formatCards.data[0]?.fitReason).toBe('Force-free, matches her stated method.')
  })

  test('the offer ladder stays held', async () => {
    // The priced ladder is approved but not released, and a report that priced
    // itself from a held source would be the worst way for that hold to end.
    const { view } = await readReportView(request([briefWith()]))

    expect(view.offerLadder.state).toBe('omitted')
  })

  test('the guarantee stays held unless the caller asks for it', async () => {
    // The default is what the route gets, so the default is what is asserted.
    // A caller that forgets the flag must not publish a refund promise.
    const { view } = await readReportView(request([briefWith()]))

    expect(view.guarantee.state).toBe('omitted')
    if (view.guarantee.state === 'omitted') {
      expect(view.guarantee.reason).toBe('commercially-held')
    }
  })

  test('the guarantee renders for a caller authorised to show it', async () => {
    const { view } = await readReportView({
      ...request([briefWith()]),
      guaranteeReleased: true,
    })

    expect(view.guarantee.state).toBe('rendered')
  })

  test('holding the guarantee does not hold the gate', async () => {
    // The snapshot still decides. If this ever passes while `isPublishable` is
    // true on a report with an unchecked brief, the hold has started relaxing
    // the rule rather than hiding the sentence.
    const { view, snapshot } = await readReportView(request([briefWith()]))

    expect(view.guarantee.state).toBe('omitted')
    expect(snapshot.isPublishable).toBe(false)
  })
})
