/**
 * Does a report's evidence carry the guarantee, holding the other checks aside?
 *
 * These tests pin the one question the live scan evaluation could not answer
 * after EV-4: runs #2 and #3 both reported `examples=0/0`, and nothing in the
 * summary said whether their briefs were still backed by a post observation
 * through the research sources. See `evidence-backing.ts` for why that
 * distinction decides eligibility.
 */

import { describe, expect, test } from 'vitest'

import type { OriginalityVerdict } from '../originality/gate'
import { UNWRITTEN_BRIEF_COMPONENTS } from '../scripts/brief-fields'
import type { VideoIdea } from '../scripts/video-idea'

import { measureEvidenceBacking, unresolvedFormatNames } from './evidence-backing'
import type { EvidenceClass } from './gate'

function verdict(): OriginalityVerdict {
  return {
    outcome: 'passed',
    similarity: 0,
    limit: 0.3,
    longestPhrase: { phrase: '', words: 0 },
    phraseWordLimit: 7,
    copiedSentences: [],
    reasons: [],
    attempt: 1,
    isTerminal: false,
    comparedAgainst: [],
    notComparedAgainst: [],
  }
}

/**
 * One reference. `relevance` is load-bearing: the gate requires a stated reason
 * before an observation counts, so a blank one is a distinct failure from a
 * missing source.
 */
function ref(classification: EvidenceClass, relevance = 'Same objection, same niche.') {
  return {
    sourceRef: `https://example.test/${classification}`,
    relevance,
    classification,
    limitations: null,
  }
}

/** A brief with every §7.1 component the agent writes, and chosen evidence. */
function brief(formatName: string, evidence: readonly ReturnType<typeof ref>[]): VideoIdea {
  return {
    title: `${formatName} — the one about recall`,
    formatName,
    hook: 'Your dog ignores you at the park. Here is why.',
    beats: [
      { label: 'Hook', text: 'Your dog ignores you at the park.' },
      { label: 'Setup', text: 'Most owners repeat the cue, louder.' },
      { label: 'Payoff', text: 'Reward the turn, not the arrival.' },
      { label: 'Call to action', text: 'Try it on one walk this week.' },
    ],
    footage: ['Wide shot at the park'],
    fact: 'We train force-free in Austin.',
    originality: verdict(),
    ...UNWRITTEN_BRIEF_COMPONENTS,
    objective: {
      goal: 'Book more recall-problem owners into a first session.',
      audience: 'Owners whose dog ignores them off-lead.',
    },
    evidence,
    creativeDirection: {
      targetSeconds: 35,
      pacing: 'Two beats before the five-second mark.',
      captionStyle: 'Burned in, sentence case.',
      brandTone: 'Calm, never scolding.',
      bRoll: null,
    },
    clientFacts: { factRefs: ['force-free'], cta: 'Book a first session.' },
  }
}

describe('measureEvidenceBacking', () => {
  test('counts references by class rather than as one total', () => {
    // Arrange
    const ideas = [
      brief('The correction', [ref('post_observation'), ref('industry_guidance')]),
      brief('The myth', [ref('industry_guidance'), ref('unavailable')]),
    ]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.briefs).toBe(2)
    expect(backing.postObservations).toBe(1)
    expect(backing.guidanceRefs).toBe(2)
    expect(backing.unavailableRefs).toBe(1)
  })

  test('a brief backed only by guidance does not count toward the guarantee', () => {
    // Arrange — exactly EV-4's open question: references survived grounding,
    // but every one of them is a published guide.
    const ideas = [
      brief('The correction', [ref('industry_guidance')]),
      brief('The myth', [ref('industry_guidance')]),
      brief('The walkthrough', [ref('industry_guidance')]),
    ]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.postBackedBriefs).toBe(0)
    expect(backing.distinctPostBackedFormats).toBe(0)
    expect(backing.wouldQualifyOnEvidence).toBe(false)
    expect(backing.failureCodes).toContain('evidence-guidance-only')
  })

  test('three distinct post-backed formats clear the evidence dimension', () => {
    // Arrange
    const ideas = [
      brief('The correction', [ref('post_observation')]),
      brief('The myth', [ref('post_observation'), ref('industry_guidance')]),
      brief('The walkthrough', [ref('post_observation')]),
    ]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.postBackedBriefs).toBe(3)
    expect(backing.distinctPostBackedFormats).toBe(3)
    expect(backing.wouldQualifyOnEvidence).toBe(true)
    expect(backing.failureCodes).toEqual([])
  })

  test('three post-backed briefs on one format are one format, not three', () => {
    // Arrange — the undercount the gate deliberately accepts: distinctness is
    // counted on the format name, so three hooks on one format is one.
    const ideas = [
      brief('The correction', [ref('post_observation')]),
      brief('The correction', [ref('post_observation')]),
      brief('The correction', [ref('post_observation')]),
    ]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.postBackedBriefs).toBe(3)
    expect(backing.distinctPostBackedFormats).toBe(1)
    expect(backing.wouldQualifyOnEvidence).toBe(false)
  })

  test('an observation with no stated relevance is not a supporting observation', () => {
    // Arrange — a bare link proves a post exists; the gate is checking that it
    // argues for *this* format.
    const ideas = [
      brief('The correction', [ref('post_observation', '   ')]),
      brief('The myth', [ref('post_observation')]),
      brief('The walkthrough', [ref('post_observation')]),
    ]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.postObservations).toBe(3)
    expect(backing.postBackedBriefs).toBe(2)
    expect(backing.failureCodes).toContain('evidence-not-relevant')
  })

  test('a brief with no evidence at all reports missing, not guidance-only', () => {
    // Arrange
    const ideas = [brief('The correction', [])]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.failureCodes).toContain('evidence-missing')
    expect(backing.failureCodes).not.toContain('evidence-guidance-only')
  })

  test('a brief whose evidence is null is measured, not skipped', () => {
    // Arrange — a report written before D162 has no evidence field at all, and
    // must read as unbacked rather than vanish from the denominator.
    const ideas = [{ ...brief('The correction', []), evidence: null }]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.briefs).toBe(1)
    expect(backing.postBackedBriefs).toBe(0)
    expect(backing.failureCodes).toContain('evidence-missing')
  })

  test('no briefs is not a pass', () => {
    // Arrange / Act
    const backing = measureEvidenceBacking([])

    // Assert
    expect(backing.briefs).toBe(0)
    expect(backing.wouldQualifyOnEvidence).toBe(false)
  })

  test('failure codes are deduplicated and stable, so a summary line is comparable', () => {
    // Arrange
    const ideas = [
      brief('The correction', [ref('industry_guidance')]),
      brief('The myth', [ref('industry_guidance')]),
      brief('The walkthrough', []),
    ]

    // Act
    const backing = measureEvidenceBacking(ideas)

    // Assert
    expect(backing.failureCodes).toEqual(['evidence-guidance-only', 'evidence-missing'])
  })

  test('the input is not mutated', () => {
    // Arrange
    const ideas = [brief('The correction', [ref('post_observation')])]
    const before = JSON.stringify(ideas)

    // Act
    measureEvidenceBacking(ideas)

    // Assert
    expect(JSON.stringify(ideas)).toBe(before)
  })
})

describe('unresolvedFormatNames', () => {
  test('a brief built on a format the report never analysed is named', () => {
    // Arrange — the shape EV-4's fixture had: three briefs, one analysed format.
    const ideas = [
      brief('The correction', [ref('post_observation')]),
      brief('The myth', [ref('post_observation')]),
      brief('The walkthrough', [ref('post_observation')]),
    ]

    // Act
    const unresolved = unresolvedFormatNames(ideas, ['The correction'])

    // Assert
    expect(unresolved).toEqual(['The myth', 'The walkthrough'])
  })

  test('every format resolving is the empty answer, not a null one', () => {
    const ideas = [brief('The correction', []), brief('The myth', [])]

    expect(unresolvedFormatNames(ideas, ['The correction', 'The myth'])).toEqual([])
  })

  test('a report with no formats at all leaves every brief unresolved', () => {
    expect(unresolvedFormatNames([brief('The correction', [])], [])).toEqual(['The correction'])
  })

  test('surrounding whitespace is not a different format', () => {
    // Two legs writing the same name should not disagree over a trailing space.
    expect(unresolvedFormatNames([brief('The correction', [])], ['  The correction  '])).toEqual([])
  })

  test('the same unresolved format is reported once', () => {
    const ideas = [brief('The myth', []), brief('The myth', [])]

    expect(unresolvedFormatNames(ideas, ['The correction'])).toEqual(['The myth'])
  })

  test('no briefs resolves to nothing rather than throwing', () => {
    expect(unresolvedFormatNames([], ['The correction'])).toEqual([])
  })
})
