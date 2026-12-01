/**
 * The integration this change exists for: the gate's answer actually moves.
 *
 * ============================================================================
 * Why this file is separate from the unit tests
 * ============================================================================
 *
 * Every other test in this directory proves that the checker forms the right
 * verdict. **None of them proves the verdict reaches anything.** A validator
 * whose unit tests pass and whose output nothing consumes is the exact failure
 * the directive names: a working contract that is not a working product.
 *
 * So this file does the thing that cannot be faked. It builds a real report
 * snapshot through `buildReportSnapshot`, with the brand check's own seam
 * passed in, and asserts that `brand-check-not-run` — which the gate has
 * reported for every brief ever produced — is gone.
 *
 * It also asserts the reverse, which is the more important half: a snapshot
 * built **without** the seam still reports `brand-check-not-run`. If that ever
 * stops being true, the gate has acquired an optimistic default and every test
 * above it is measuring nothing.
 */

import type Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, test } from 'vitest'

import { brandCheckSeam, checkBrandForBriefs } from './brand-check'
import { APPROVED_FACTS, briefWith, FORCE_FREE_TRAINER } from './brand-fixtures'

import type { NicheReportFindings } from '../niche-scan/report'
import { buildReportSnapshot } from '../report/snapshot'
import type { VideoIdea } from '../scripts/video-idea'

const NOW = new Date('2026-12-01T12:00:00.000Z')

const FINDINGS: NicheReportFindings = {
  topFormats: [],
  topHooks: [],
  topics: [],
  lengths: [],
  postingPatterns: [],
  examples: [],
  sourcesUsed: [],
  evidenceCaveat: null,
  firstVideos: [],
}

/**
 * The approved facts the snapshot re-verifies against.
 *
 * `fact` on the fixture brief is "Private reactive-dog sessions", which is in
 * this list — so the fact check passes and the brand verdict is the only thing
 * under test.
 */
const FACTS = APPROVED_FACTS

function provider(reply: string): Anthropic {
  return {
    messages: {
      countTokens: async () => ({ input_tokens: 1_200 }),
      create: async () => ({
        content: [{ type: 'text', text: reply }],
        usage: {
          input_tokens: 1_200,
          output_tokens: 300,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
        },
      }),
    },
  } as unknown as Anthropic
}

function database(): SupabaseClient {
  return {
    from: () => ({
      select: () => ({ eq: () => ({ gte: async () => ({ data: [{ usd: 0 }], error: null }) }) }),
      insert: async () => ({ error: null }),
    }),
  } as unknown as SupabaseClient
}

const CLEAN_REPLY = JSON.stringify({
  outcome: 'aligned',
  confidence: 'high',
  stances: [],
  concerns: [],
  evidence: ['Your dog is not being dominant. They are frightened.'],
  rationale: 'Force-free throughout, and the CTA is their own service.',
})

/** Three distinct formats, so the guarantee has three briefs to consider. */
function threeBriefs(): readonly VideoIdea[] {
  return [
    briefWith({ formatName: 'The correction' }),
    briefWith({ formatName: 'The myth' }),
    briefWith({ formatName: 'The walkthrough' }),
  ]
}

const FIT = {
  'The correction': 'Force-free, matches her method.',
  'The myth': 'Answers the question she gets weekly.',
  'The walkthrough': 'Shows the method she actually uses.',
}

function snapshotOf(
  ideas: readonly VideoIdea[],
  brandCheck?: (idea: VideoIdea) => 'passed' | 'failed' | 'not-checked',
) {
  return buildReportSnapshot({
    reportId: 'report-1',
    niche: 'independent dog trainers',
    findings: FINDINGS,
    firstVideos: ideas,
    approvedFacts: FACTS,
    profileFitByFormat: FIT,
    isSample: false,
    brandCheck,
  })
}

/**
 * Every failure code the gate reported, across every brief.
 *
 * The gate records failures per brief rather than per report, so a question
 * like "did the brand check run" is a question about the whole set.
 */
function failuresOf(snapshot: ReturnType<typeof snapshotOf>): readonly string[] {
  return snapshot.guarantee.briefs.flatMap((brief) => brief.failures)
}

async function checkedSeam(ideas: readonly VideoIdea[], reply = CLEAN_REPLY) {
  const results = await checkBrandForBriefs({
    workspaceId: '00000000-0000-4000-8000-000000000001',
    ideas,
    profile: FORCE_FREE_TRAINER,
    approvedFacts: FACTS,
    client: provider(reply),
    supabase: database(),
    env: {} as NodeJS.ProcessEnv,
    now: NOW,
  })

  return brandCheckSeam(results)
}

describe('without a brand check, the gate still refuses', () => {
  test('brand-check-not-run is reported', () => {
    // Arrange + act — no `brandCheck` passed at all, which is the state every
    // report has been in until now.
    const snapshot = snapshotOf(threeBriefs())

    // Assert — the fail-closed baseline. If this ever goes green for the wrong
    // reason, the gate has acquired a default and nothing else here means
    // anything.
    expect(failuresOf(snapshot)).toContain('brand-check-not-run')
    expect(snapshot.guarantee.guaranteePassed).toBe(false)
  })
})

describe('with the brand check wired in', () => {
  test('brand-check-not-run is gone', async () => {
    // Arrange
    const ideas = threeBriefs()
    const brandCheck = await checkedSeam(ideas)

    // Act
    const snapshot = snapshotOf(ideas, brandCheck)

    // Assert — the one thing this whole change is for.
    expect(failuresOf(snapshot)).not.toContain('brand-check-not-run')
    expect(failuresOf(snapshot)).not.toContain('brand-check-failed')
  })

  test('the verdict is recorded on the brief’s own validation record', async () => {
    const ideas = threeBriefs()
    const brandCheck = await checkedSeam(ideas)

    const snapshot = snapshotOf(ideas, brandCheck)

    // §7.1's eleventh component carries the checks that ran, so a brief can
    // say what was verified about it without consulting anything else.
    expect(snapshot.briefs[0]?.idea.validation).not.toBeNull()
  })

  test('an endorsement of a prohibited term fails the gate', async () => {
    // Arrange — the assessor reads one brief as endorsing a prong collar.
    const ideas = threeBriefs()
    const brandCheck = await checkedSeam(
      ideas,
      JSON.stringify({
        outcome: 'misaligned',
        confidence: 'high',
        stances: [
          {
            term: 'prong collars',
            stance: 'endorsement',
            quote: 'Use a prong collar for a reactive dog.',
            reasoning: 'It advocates using one.',
          },
        ],
        concerns: [],
        evidence: ['Use a prong collar for a reactive dog.'],
        rationale: 'Advocates a tool the client refuses to recommend.',
      }),
    )

    // Act
    const snapshot = snapshotOf(ideas, brandCheck)

    // Assert
    expect(failuresOf(snapshot)).toContain('brand-check-failed')
    expect(snapshot.guarantee.guaranteePassed).toBe(false)
    expect(snapshot.isPublishable).toBe(false)
  })

  test('a provider outage leaves the gate exactly where it was', async () => {
    // The property that makes this safe to ship: a broken checker is
    // indistinguishable from no checker, and never from a passing one.
    const ideas = threeBriefs()
    const brandCheck = await checkedSeam(ideas, 'not json at all')

    const snapshot = snapshotOf(ideas, brandCheck)

    expect(failuresOf(snapshot)).toContain('brand-check-not-run')
    expect(snapshot.guarantee.guaranteePassed).toBe(false)
  })
})
