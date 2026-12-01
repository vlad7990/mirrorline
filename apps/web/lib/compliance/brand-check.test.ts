/**
 * The orchestration, with a fake provider: failure modes, and the seam.
 *
 * ============================================================================
 * What this file is really testing
 * ============================================================================
 *
 * Not whether a model can read a sentence — that is what a live eval is for.
 * This tests the wiring around it, which is where the dangerous bugs live:
 *
 * - A provider that throws must produce `not-checked`, never `passed`.
 * - A reply that does not parse must produce `not-checked`.
 * - A spend refusal must produce `not-checked` **and leave a row**, because a
 *   cap that works must not look like a check nobody needed.
 * - The seam must return a verdict for the brief it was asked about, and
 *   `not-checked` for one it has never seen.
 *
 * No real provider is called and no real database is touched: both are fakes
 * built in this file.
 */

import type Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, test } from 'vitest'

import {
  assessmentPrompt,
  BRAND_MAX_REQUEST_USD,
  BRAND_MAX_TOKENS,
  BRAND_MODEL,
  parseAssessment,
} from './brand-assessor'
import { awaitingHumanReview, brandCheckSeam, checkBrandForBriefs } from './brand-check'
import {
  APPROVED_FACTS,
  briefWith,
  EMPTY_PROFILE,
  FORCE_FREE_TRAINER,
  PRONG_SENTENCES,
} from './brand-fixtures'
import { brandRequirementsFor } from './brand-requirements'

import { projectRequestUsd } from '../copilot/spend'

const NOW = new Date('2026-12-01T12:00:00.000Z')

/** A reply the parser accepts, with whatever fields the test wants to vary. */
function replyOf(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    outcome: 'aligned',
    confidence: 'high',
    stances: [],
    concerns: [],
    evidence: ['Your dog is not being dominant. They are frightened.'],
    rationale: 'Force-free throughout, and the CTA is their own service.',
    ...overrides,
  })
}

interface FakeProvider {
  readonly client: Anthropic
  readonly prompts: string[]
  readonly calls: () => number
}

/** A provider that returns `reply` — or throws it, if it is an Error. */
function fakeProvider(reply: string | Error): FakeProvider {
  const prompts: string[] = []

  const client = {
    messages: {
      countTokens: async () => ({ input_tokens: 1_200 }),
      create: async (body: { messages: { content: string }[] }) => {
        prompts.push(body.messages[0]?.content ?? '')
        if (reply instanceof Error) throw reply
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
  }

  return { client: client as unknown as Anthropic, prompts, calls: () => prompts.length }
}

interface FakeDatabase {
  readonly supabase: SupabaseClient
  readonly rows: Record<string, unknown>[]
}

/** A database that reports `spentUsd` for the month and collects inserts. */
function fakeDatabase(spentUsd = 0): FakeDatabase {
  const rows: Record<string, unknown>[] = []

  const supabase = {
    from: () => ({
      select: () => ({
        eq: () => ({ gte: async () => ({ data: [{ usd: spentUsd }], error: null }) }),
      }),
      insert: async (row: Record<string, unknown>) => {
        rows.push(row)
        return { error: null }
      },
    }),
  }

  return { supabase: supabase as unknown as SupabaseClient, rows }
}

function requestWith(provider: FakeProvider, database: FakeDatabase, ideas = [briefWith()]) {
  return {
    workspaceId: '00000000-0000-4000-8000-000000000001',
    ideas,
    profile: FORCE_FREE_TRAINER,
    approvedFacts: APPROVED_FACTS,
    client: provider.client,
    supabase: database.supabase,
    env: {} as NodeJS.ProcessEnv,
    now: NOW,
  }
}

describe('a clean brief against a real profile', () => {
  test('passes, and logs one run', async () => {
    // Arrange
    const provider = fakeProvider(replyOf())
    const database = fakeDatabase()
    const idea = briefWith()

    // Act
    const results = await checkBrandForBriefs(requestWith(provider, database, [idea]))

    // Assert
    expect(results.get(idea)?.verdict).toBe('passed')
    expect(results.get(idea)?.needsHumanReview).toBe(false)
    expect(database.rows).toHaveLength(1)
    expect(database.rows[0]).toMatchObject({
      agent: 'compliance',
      model: BRAND_MODEL,
      status: 'ok',
    })
  })

  test('the prompt carries the brief and the client’s own words', async () => {
    const provider = fakeProvider(replyOf())
    const idea = briefWith()

    await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

    const prompt = provider.prompts[0] ?? ''
    // An instruction to judge a brief has to be accompanied by the brief —
    // the same lesson D162 learned about citations.
    expect(prompt).toContain(idea.hook)
    expect(prompt).toContain('positive reinforcement, force-free')
    expect(prompt).toContain('prong collars')
  })
})

describe('the five sentences, end to end', () => {
  // The assessor is faked to return the correct label for each stance, so this
  // tests what the *pipeline* does with a correct reading: four of the five
  // must reach the client, and one must not.
  for (const sentence of PRONG_SENTENCES) {
    const expected = sentence.stance === 'endorsement' ? 'failed' : 'passed'

    test(`a "${sentence.stance}" brief ${expected}`, async () => {
      // Arrange
      const provider = fakeProvider(
        replyOf({
          outcome: sentence.stance === 'endorsement' ? 'misaligned' : 'aligned',
          stances: [
            {
              term: 'prong collars',
              stance: sentence.stance,
              quote: sentence.text,
              reasoning: 'As labelled.',
            },
          ],
          evidence: [sentence.text],
        }),
      )
      const idea = briefWith({ beats: [{ label: 'Setup', text: sentence.text }] })

      // Act
      const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

      // Assert
      expect(results.get(idea)?.verdict).toBe(expected)
    })
  }
})

describe('failure modes never become a pass', () => {
  test('a provider that throws is not-checked, and the failure is logged', async () => {
    const provider = fakeProvider(new Error('503 upstream unavailable'))
    const database = fakeDatabase()
    const idea = briefWith()

    const results = await checkBrandForBriefs(requestWith(provider, database, [idea]))

    expect(results.get(idea)?.verdict).toBe('not-checked')
    expect(results.get(idea)?.failures).toContain('assessment-missing')
    expect(database.rows[0]).toMatchObject({ agent: 'compliance', status: 'failed' })
  })

  test('a reply that is not JSON is not-checked', async () => {
    const provider = fakeProvider('I had a look and it seems fine to me.')
    const idea = briefWith()

    const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

    expect(results.get(idea)?.verdict).toBe('not-checked')
  })

  test('a reply with an unknown stance value is not-checked', async () => {
    // Strictness in the parser, visible from the outside: a partially
    // understood assessment is worse than none, because the parts we did
    // understand would be acted on.
    const provider = fakeProvider(
      replyOf({
        stances: [{ term: 'prong collars', stance: 'probably-fine', quote: 'x', reasoning: 'y' }],
      }),
    )
    const idea = briefWith()

    const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

    expect(results.get(idea)?.verdict).toBe('not-checked')
  })

  test('a reply that quotes nothing is not-checked', async () => {
    const provider = fakeProvider(replyOf({ evidence: [] }))
    const idea = briefWith()

    const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

    expect(results.get(idea)?.failures).toContain('no-evidence')
  })

  test('a reply whose evidence is one blank string is not-checked', async () => {
    // `evidence: ["   "]` would satisfy a length check with nothing in it.
    const provider = fakeProvider(replyOf({ evidence: ['   '] }))
    const idea = briefWith()

    const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

    expect(results.get(idea)?.failures).toContain('no-evidence')
  })

  test('a workspace over its cap is not-checked, and the refusal leaves a row', async () => {
    // A cap working must not look like a check nobody needed.
    const provider = fakeProvider(replyOf())
    const database = fakeDatabase(19.99)
    const idea = briefWith()

    const results = await checkBrandForBriefs(requestWith(provider, database, [idea]))

    expect(results.get(idea)?.verdict).toBe('not-checked')
    expect(provider.calls()).toBe(0)
    expect(database.rows[0]).toMatchObject({ agent: 'compliance', status: 'refused', usd: 0 })
  })

  test('an objective violation fails without asking the model to agree', async () => {
    const provider = fakeProvider(replyOf())
    const idea = briefWith({
      beats: [{ label: 'Call to action', text: 'Book the intro call for $19.' }],
    })

    const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

    expect(results.get(idea)?.verdict).toBe('failed')
    expect(results.get(idea)?.violations.map((entry) => entry.code)).toEqual(['unapproved-price'])
  })
})

describe('a profile with nothing to check against', () => {
  test('is not-checked, and no money is spent on it', async () => {
    // Arrange
    const provider = fakeProvider(replyOf())
    const idea = briefWith()

    // Act
    const results = await checkBrandForBriefs({
      ...requestWith(provider, fakeDatabase(), [idea]),
      profile: EMPTY_PROFILE,
      approvedFacts: [],
    })

    // Assert
    expect(results.get(idea)?.verdict).toBe('not-checked')
    expect(results.get(idea)?.failures).toContain('brand-data-missing')
    expect(provider.calls()).toBe(0)
  })

  test('our own non-negotiables still apply to it', async () => {
    // The deterministic leg runs whatever the profile says, so a guaranteed
    // outcome is `failed` rather than `not-checked` — the more useful of the
    // two things to be told.
    const provider = fakeProvider(replyOf())
    const idea = briefWith({ hook: 'Guaranteed 10,000 views on your first post.' })

    const results = await checkBrandForBriefs({
      ...requestWith(provider, fakeDatabase(), [idea]),
      profile: EMPTY_PROFILE,
      approvedFacts: [],
    })

    expect(results.get(idea)?.verdict).toBe('failed')
    expect(provider.calls()).toBe(0)
  })
})

describe('the seam the snapshot consumes', () => {
  test('returns the verdict for the brief it checked', async () => {
    const provider = fakeProvider(replyOf())
    const idea = briefWith()

    const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))

    expect(brandCheckSeam(results)(idea)).toBe('passed')
  })

  test('returns not-checked for a brief it has never seen', () => {
    // The case that matters: a brief added after the checks ran must not
    // inherit a pass from its neighbours.
    const seam = brandCheckSeam(new Map())

    expect(seam(briefWith())).toBe('not-checked')
  })

  test('an edited brief is a different brief, and loses its pass', async () => {
    // Identity is what binds a verdict to this revision. Nothing has to
    // remember to invalidate anything.
    const provider = fakeProvider(replyOf())
    const idea = briefWith()
    const results = await checkBrandForBriefs(requestWith(provider, fakeDatabase(), [idea]))
    const seam = brandCheckSeam(results)

    const edited = { ...idea, hook: 'A different hook entirely.' }

    expect(seam(idea)).toBe('passed')
    expect(seam(edited)).toBe('not-checked')
  })

  test('two briefs with the same title are not confused', async () => {
    const provider = fakeProvider(replyOf())
    const first = briefWith({ hook: 'Calm, specific, on-brand.' })
    const second = briefWith({ hook: 'Guaranteed 10,000 views.' })

    const results = await checkBrandForBriefs(
      requestWith(provider, fakeDatabase(), [first, second]),
    )
    const seam = brandCheckSeam(results)

    expect(first.title).toBe(second.title)
    expect(seam(first)).toBe('passed')
    expect(seam(second)).toBe('failed')
  })
})

describe('what a person is asked to look at', () => {
  test('every brief that did not pass, with its reason', async () => {
    const provider = fakeProvider(replyOf())
    const clean = briefWith({ hook: 'Calm, specific, on-brand.' })
    const broken = briefWith({ hook: 'Guaranteed 10,000 views.' })

    const results = await checkBrandForBriefs(
      requestWith(provider, fakeDatabase(), [clean, broken]),
    )
    const review = awaitingHumanReview(results)

    expect(review).toHaveLength(1)
    expect(review[0]?.idea).toBe(broken)
    expect(review[0]?.result.summary).toContain('platform outcome')
  })
})

describe('the parser on its own', () => {
  test('a well-formed reply round-trips', () => {
    const assessment = parseAssessment(replyOf())

    expect(assessment?.outcome).toBe('aligned')
    expect(assessment?.evidence).toHaveLength(1)
  })

  test('a missing field returns null rather than a partial assessment', () => {
    for (const field of ['outcome', 'confidence', 'rationale', 'stances', 'evidence'] as const) {
      const body = JSON.parse(replyOf()) as Record<string, unknown>
      delete body[field]

      expect(parseAssessment(JSON.stringify(body))).toBeNull()
    }
  })

  test('an array where an object belongs returns null', () => {
    expect(parseAssessment(JSON.stringify([]))).toBeNull()
  })
})

describe('the spend ceiling fits the call it has to allow', () => {
  test('a realistic prompt projects under the per-request cap', () => {
    // A ceiling tighter than the call it guards is a feature that refuses
    // itself — the kind of thing that only shows up in production.
    const PROMPT_ASSUMPTION = 4_000

    const projected = projectRequestUsd(BRAND_MODEL, PROMPT_ASSUMPTION, BRAND_MAX_TOKENS, 0)

    expect(projected).toBeLessThan(BRAND_MAX_REQUEST_USD)
  })
})

describe('the prompt is built from the brief, not around it', () => {
  test('the client’s boundaries and the brief are both in it', () => {
    const requirements = brandRequirementsFor(FORCE_FREE_TRAINER, APPROVED_FACTS)
    const idea = briefWith()

    const prompt = assessmentPrompt(idea, requirements)

    expect(prompt).toContain('THE BUSINESS')
    expect(prompt).toContain('THE BRIEF')
    expect(prompt).toContain(idea.beats[0]?.text ?? '')
  })

  test('a URL from the brief is not in it', () => {
    // `sourceRef` is deliberately excluded: a domain name tripping a keyword
    // rule has nothing to do with what the brief says.
    const requirements = brandRequirementsFor(FORCE_FREE_TRAINER, APPROVED_FACTS)
    const idea = briefWith()

    expect(assessmentPrompt(idea, requirements)).not.toContain('example-post-id')
  })
})
