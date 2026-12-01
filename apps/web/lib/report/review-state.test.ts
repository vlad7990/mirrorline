/**
 * What a reviewer is shown, and the one thing they must never be able to do.
 *
 * The governance assertion is `an approval cannot improve a verdict`. Every
 * other test here is about the four states staying distinguishable; that one is
 * about the bypass the directive forbids — *"Do not allow human review to
 * silently bypass mandatory evidence, originality, compliance or commercial
 * guarantee requirements"* — and it is the test to read first if this file ever
 * changes.
 */

import { describe, expect, test } from 'vitest'

import {
  APPROVED_FACTS,
  FORCE_FREE_TRAINER,
  assessmentWith,
  briefWith,
} from '../compliance/brand-fixtures'
import { brandRequirementsFor } from '../compliance/brand-requirements'
import type { BrandReviewRecord } from '../compliance/brand-review'
import type { StoredBrandAssessment } from '../compliance/brand-validation'
import { brandChecksFromStored, revisionFor } from '../compliance/brand-validation'
import { briefAsText } from '../compliance/brief-text'
import type { VideoIdea } from '../scripts/video-idea'

import { awaitingReview, awaitingValidation, reviewStates } from './review-state'

const REQUIREMENTS = brandRequirementsFor(FORCE_FREE_TRAINER, APPROVED_FACTS)

/** An assessment that quotes nothing, so it cannot pass and needs a person. */
const UNQUOTED = assessmentWith({ evidence: [] })

function storedFor(
  idea: VideoIdea,
  overrides: Partial<StoredBrandAssessment> = {},
): StoredBrandAssessment {
  return { ...revisionFor(idea, REQUIREMENTS), assessment: assessmentWith(), ...overrides }
}

function reviewFor(
  idea: VideoIdea,
  decision: BrandReviewRecord['decision'] = 'approved',
  overrides: Partial<BrandReviewRecord> = {},
): BrandReviewRecord {
  return {
    ...revisionFor(idea, REQUIREMENTS),
    decision,
    rationale: 'Read it; the prohibition is her own position.',
    reviewedBy: '00000000-0000-4000-8000-00000000beef',
    reviewedAt: '2026-12-01T12:00:00.000Z',
    ...overrides,
  }
}

function states(input: {
  readonly ideas: readonly VideoIdea[]
  readonly stored?: readonly StoredBrandAssessment[]
  readonly reviews?: readonly BrandReviewRecord[]
}) {
  const stored = input.stored ?? []

  return reviewStates({
    reportId: 'report-1',
    ideas: input.ideas,
    requirements: REQUIREMENTS,
    stored,
    reviews: input.reviews ?? [],
    results: brandChecksFromStored({ ideas: input.ideas, requirements: REQUIREMENTS, stored }),
  })
}

describe('the four states are distinguishable', () => {
  test('a brief with no record at all is unvalidated', () => {
    const [state] = states({ ideas: [briefWith()] })

    expect(state?.state).toBe('unvalidated')
    expect(state?.reason).toBe('This brief has not been brand-checked yet.')
    expect(state?.verdict).toBe('not-checked')
  })

  test('a brief whose record went stale says what moved', () => {
    const idea = briefWith()

    const [state] = states({
      ideas: [idea],
      stored: [storedFor(idea, { policyVersion: '1999-01-01' })],
    })

    expect(state?.state).toBe('stale')
    expect(state?.staleness).toEqual(['policy-changed'])
    expect(state?.reason).toContain('our brand checks changed')
  })

  test('a validated brief that cannot pass needs review, in the checker’s own words', () => {
    const idea = briefWith()

    const [state] = states({ ideas: [idea], stored: [storedFor(idea, { assessment: UNQUOTED })] })

    expect(state?.state).toBe('needs-review')
    expect(state?.reason).toBe(state?.result?.summary)
  })

  test('a validated brief that passed is settled and says nothing', () => {
    const idea = briefWith()

    const [state] = states({ ideas: [idea], stored: [storedFor(idea)] })

    expect(state?.state).toBe('settled')
    expect(state?.verdict).toBe('passed')
    expect(state?.reason).toBeNull()
  })
})

describe('an approval cannot improve a verdict', () => {
  test('the verdict is unchanged by a decision', () => {
    // The whole governance point. An accepted brief whose assessment quoted
    // nothing is still a brief whose assessment quoted nothing.
    const idea = briefWith()
    const stored = [storedFor(idea, { assessment: UNQUOTED })]

    const [before] = states({ ideas: [idea], stored })
    const [after] = states({ ideas: [idea], stored, reviews: [reviewFor(idea)] })

    expect(before?.verdict).not.toBe('passed')
    expect(after?.verdict).toBe(before?.verdict)
    expect(after?.failures).toEqual(before?.failures)
  })

  test('the decision is shown with its rationale, rather than applied', () => {
    const idea = briefWith()

    const [state] = states({
      ideas: [idea],
      stored: [storedFor(idea, { assessment: UNQUOTED })],
      reviews: [reviewFor(idea)],
    })

    // Settled for the *reviewer* — nobody else has to look at it — while the
    // verdict underneath is untouched.
    expect(state?.state).toBe('settled')
    expect(state?.verdict).not.toBe('passed')
    expect(state?.reason).toContain('Accepted by a person')
    expect(state?.reason).toContain('her own position')
  })

  test('a decision about an older revision is not in force', () => {
    // Revision-bound approval, on the read side. The schema already refuses to
    // keep one past a change; this is the same rule where a surface could
    // otherwise still show it.
    const idea = briefWith()
    const stale = reviewFor(idea, 'approved', { briefRevision: 'a'.repeat(64) })

    const [state] = states({
      ideas: [idea],
      stored: [storedFor(idea, { assessment: UNQUOTED })],
      reviews: [stale],
    })

    expect(state?.review).toBeNull()
    expect(state?.state).toBe('needs-review')
  })
})

describe('what the reviewer is given to read', () => {
  test('the brief exactly as the assessor read it', () => {
    // So a quote can be checked against the bytes that were sent rather than
    // against a second presentation of the same data.
    const idea = briefWith()

    const [state] = states({ ideas: [idea] })

    expect(state?.briefText).toBe(briefAsText(idea))
  })

  test('the assessment’s own quotes, kept rather than summarised', () => {
    const idea = briefWith()

    const [state] = states({ ideas: [idea], stored: [storedFor(idea)] })

    expect(state?.result?.assessment?.evidence.length).toBeGreaterThan(0)
  })

  test('the brief id matches the one the report prints', () => {
    const idea = briefWith()

    const [state] = states({ ideas: [idea] })

    expect(state?.briefId).toBe('report-1:0')
  })
})

describe('the two narrowings', () => {
  test('separate the briefs needing a person from those needing a payment', () => {
    const unchecked = briefWith({ hook: 'Never checked.' })
    const flagged = briefWith({ hook: 'Checked and flagged.' })
    const clean = briefWith({ hook: 'Checked and clean.' })

    const all = states({
      ideas: [unchecked, flagged, clean],
      stored: [storedFor(flagged, { assessment: UNQUOTED }), storedFor(clean)],
    })

    expect(awaitingReview(all)).toHaveLength(1)
    expect(awaitingValidation(all)).toHaveLength(1)
    expect(awaitingValidation(all)[0]?.state).toBe('unvalidated')
  })
})
