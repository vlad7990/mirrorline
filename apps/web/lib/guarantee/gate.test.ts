import { describe, expect, test } from 'vitest'

import {
  GUARANTEE_POLICY_VERSION,
  GUARANTEE_TEXT,
  MIN_QUALIFYING_FORMATS,
  checkGuarantee,
  type BriefEvidence,
  type BriefOutcome,
  type GateBrief,
  type GuaranteeOutcome,
} from './gate'

/**
 * The brief outcome at `index`, or a failed test.
 *
 * `noUncheckedIndexedAccess` is on, so `outcome.briefs[0]` is
 * `BriefOutcome | undefined`. Throwing rather than using `!` keeps the real
 * failure legible: a gate that returned fewer rows than briefs is a bug worth
 * seeing by name, not a null-assertion crash three lines later.
 */
function briefAt(outcome: GuaranteeOutcome, index: number): BriefOutcome {
  const row = outcome.briefs[index]
  if (!row) throw new Error(`the gate returned no brief outcome at index ${index}`)
  return row
}

/**
 * A brief that passes everything, so each test can break exactly one thing.
 *
 * A factory rather than a shared constant: the gate's whole job is to answer
 * differently for slightly different input, and a shared object that one test
 * mutated would make the next test's answer a lie.
 */
function postEvidence(id = 'ev_1'): BriefEvidence {
  return {
    evidenceId: id,
    sourceRef: `https://www.instagram.com/p/${id}/`,
    classification: 'post_observation',
    relevance: 'Same correction structure, same service as her reactive-dog work',
  }
}

function passingBrief(overrides: Partial<GateBrief> = {}): GateBrief {
  return {
    briefId: 'brief_1',
    formatName: 'Common mistake correction',
    isComplete: true,
    evidence: [postEvidence()],
    profileFit: 'She already offers private consultations for reactive dogs',
    fact: 'passed',
    originality: 'passed',
    brand: 'passed',
    ...overrides,
  }
}

/** Three passing briefs for three genuinely different formats. */
function threeDistinctBriefs(): readonly GateBrief[] {
  return [
    passingBrief({ briefId: 'brief_1', formatName: 'Common mistake correction' }),
    passingBrief({
      briefId: 'brief_2',
      formatName: 'Whiteboard number',
      evidence: [postEvidence('ev_2')],
    }),
    passingBrief({
      briefId: 'brief_3',
      formatName: 'Dated client progress',
      evidence: [postEvidence('ev_3')],
    }),
  ]
}

describe('the approved wording', () => {
  test('is the Chapter 9 sentence, exactly', () => {
    expect(GUARANTEE_TEXT).toBe(
      'MirrorLine will identify at least three evidence-backed content formats tailored to your business, each accompanied by a complete, ready-to-film brief, or we will refund your $79.',
    )
  })

  test('promises three, and the gate requires three', () => {
    // Arrange / Act
    const promised = GUARANTEE_TEXT.includes('at least three')

    // Assert — the sentence and the threshold cannot drift apart
    expect(promised).toBe(true)
    expect(MIN_QUALIFYING_FORMATS).toBe(3)
  })
})

describe('passing the guarantee', () => {
  test('three distinct passing briefs pass, and name their brief ids', () => {
    // Arrange
    const briefs = threeDistinctBriefs()

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.guaranteePassed).toBe(true)
    expect(outcome.qualifyingFormatCount).toBe(3)
    expect(outcome.qualifyingBriefIds).toEqual(['brief_1', 'brief_2', 'brief_3'])
    expect(outcome.refundIntent).toBe(false)
  })

  test('a fourth valid brief is reported without changing the verdict', () => {
    // Arrange
    const briefs = [
      ...threeDistinctBriefs(),
      passingBrief({
        briefId: 'brief_4',
        formatName: 'Twenty minute answer',
        evidence: [postEvidence('ev_4')],
      }),
    ]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.guaranteePassed).toBe(true)
    expect(outcome.qualifyingFormatCount).toBe(4)
  })

  test('carries the policy version, so a stored outcome says which rules judged it', () => {
    // Act
    const outcome = checkGuarantee(threeDistinctBriefs())

    // Assert
    expect(outcome.policyVersion).toBe(GUARANTEE_POLICY_VERSION)
    expect(outcome.minimumRequired).toBe(MIN_QUALIFYING_FORMATS)
  })
})

describe('failing closed', () => {
  test('no briefs at all fails and sets refund intent', () => {
    // Act
    const outcome = checkGuarantee([])

    // Assert
    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.qualifyingFormatCount).toBe(0)
    expect(outcome.qualifyingBriefIds).toEqual([])
    expect(outcome.refundIntent).toBe(true)
  })

  test('two passing briefs is a failure, not a near miss', () => {
    // Arrange
    const briefs = threeDistinctBriefs().slice(0, 2)

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.qualifyingFormatCount).toBe(2)
    expect(outcome.refundIntent).toBe(true)
  })

  test('an incomplete brief does not qualify', () => {
    // Arrange
    const briefs = [
      passingBrief({ briefId: 'brief_1', isComplete: false }),
      ...threeDistinctBriefs().slice(1),
    ]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.qualifyingFormatCount).toBe(2)
    expect(outcome.guaranteePassed).toBe(false)
    expect(briefAt(outcome, 0).failures).toContain('brief-incomplete')
  })

  test('a brief with no stated profile fit does not qualify', () => {
    // Arrange
    const briefs = [passingBrief({ profileFit: null }), ...threeDistinctBriefs().slice(1)]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(briefAt(outcome, 0).qualifies).toBe(false)
    expect(briefAt(outcome, 0).failures).toContain('profile-fit-missing')
  })

  test('every failure on one brief is reported, not just the first', () => {
    // Arrange
    const broken = passingBrief({
      isComplete: false,
      evidence: [],
      profileFit: null,
      fact: 'failed',
    })

    // Act
    const outcome = checkGuarantee([broken])

    // Assert — a writer correcting this needs the whole list in one pass
    expect(briefAt(outcome, 0).failures).toEqual(
      expect.arrayContaining([
        'brief-incomplete',
        'evidence-missing',
        'profile-fit-missing',
        'fact-check-failed',
      ]),
    )
  })
})

describe('what counts as evidence-backed', () => {
  test('industry guidance alone does not qualify a format', () => {
    // Arrange — a real, permitted source that is still somebody's opinion
    const guidanceOnly = passingBrief({
      evidence: [
        {
          evidenceId: 'ev_g1',
          sourceRef: 'https://blog.example.com/short-video-tips',
          classification: 'industry_guidance',
          relevance: 'General advice about hooks',
        },
      ],
    })

    // Act
    const outcome = checkGuarantee([guidanceOnly])

    // Assert
    expect(briefAt(outcome, 0).qualifies).toBe(false)
    expect(briefAt(outcome, 0).failures).toContain('evidence-guidance-only')
  })

  test('a post observation alongside guidance does qualify', () => {
    // Arrange
    const mixed = passingBrief({
      evidence: [
        {
          evidenceId: 'ev_g1',
          sourceRef: 'https://blog.example.com/short-video-tips',
          classification: 'industry_guidance',
          relevance: 'General advice about hooks',
        },
        postEvidence('ev_2'),
      ],
    })

    // Act
    const outcome = checkGuarantee([mixed])

    // Assert
    expect(briefAt(outcome, 0).qualifies).toBe(true)
  })

  test('an unavailable source is not evidence', () => {
    // Arrange
    const unavailable = passingBrief({
      evidence: [
        {
          evidenceId: 'ev_u1',
          sourceRef: 'https://www.tiktok.com/@someone/video/1',
          classification: 'unavailable',
          relevance: null,
        },
      ],
    })

    // Act
    const outcome = checkGuarantee([unavailable])

    // Assert
    expect(briefAt(outcome, 0).failures).toContain('evidence-missing')
  })

  test('a post observation with no stated relevance does not count', () => {
    // Arrange — a bare link is not an argument that the format fits
    const noRelevance = passingBrief({
      evidence: [{ ...postEvidence(), relevance: null }],
    })

    // Act
    const outcome = checkGuarantee([noRelevance])

    // Assert
    expect(noRelevance.evidence).toHaveLength(1)
    expect(briefAt(outcome, 0).failures).toContain('evidence-not-relevant')
  })
})

describe('an unrun check is never a clean one', () => {
  test.each([
    ['fact', 'fact-check-not-run'],
    ['originality', 'originality-not-run'],
    ['brand', 'brand-check-not-run'],
  ] as const)('a %s check that never ran fails closed', (check, code) => {
    // Arrange
    const unchecked = passingBrief({ [check]: 'not-checked' })

    // Act
    const outcome = checkGuarantee([unchecked])

    // Assert
    expect(briefAt(outcome, 0).qualifies).toBe(false)
    expect(briefAt(outcome, 0).failures).toContain(code)
  })

  test.each([
    ['fact', 'fact-check-failed'],
    ['originality', 'originality-failed'],
    ['brand', 'brand-check-failed'],
  ] as const)('a %s check that failed fails', (check, code) => {
    // Arrange
    const failed = passingBrief({ [check]: 'failed' })

    // Act
    const outcome = checkGuarantee([failed])

    // Assert
    expect(briefAt(outcome, 0).failures).toContain(code)
  })
})

describe('distinct formats, not repeated hooks', () => {
  test('three hooks of one format count once', () => {
    // Arrange — SC-06. Three complete, passing, genuinely different briefs
    // that are all the same underlying pattern.
    const briefs = [
      passingBrief({ briefId: 'brief_1', formatName: 'Common mistake correction' }),
      passingBrief({
        briefId: 'brief_2',
        formatName: 'Common mistake correction',
        evidence: [postEvidence('ev_2')],
      }),
      passingBrief({
        briefId: 'brief_3',
        formatName: 'Common mistake correction',
        evidence: [postEvidence('ev_3')],
      }),
    ]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.qualifyingFormatCount).toBe(1)
    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.refundIntent).toBe(true)
  })

  test('the duplicates are still valid briefs, and say which one they repeat', () => {
    // Arrange
    const briefs = [
      passingBrief({ briefId: 'brief_1', formatName: 'Common mistake correction' }),
      passingBrief({
        briefId: 'brief_2',
        formatName: 'Common mistake correction',
        evidence: [postEvidence('ev_2')],
      }),
    ]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert — "already represented" is not the same fault as "bad brief"
    expect(briefAt(outcome, 1).qualifies).toBe(true)
    expect(briefAt(outcome, 1).failures).toEqual([])
    expect(briefAt(outcome, 1).countedAsFormat).toBe(false)
    expect(briefAt(outcome, 1).sameFormatAs).toBe('brief_1')
    expect(briefAt(outcome, 0).countedAsFormat).toBe(true)
    expect(briefAt(outcome, 0).sameFormatAs).toBe(null)
  })

  test('casing and punctuation do not make a second format', () => {
    // Arrange
    const briefs = [
      passingBrief({ briefId: 'brief_1', formatName: 'Common mistake correction' }),
      passingBrief({
        briefId: 'brief_2',
        formatName: '  common-mistake   CORRECTION!  ',
        evidence: [postEvidence('ev_2')],
      }),
    ]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.qualifyingFormatCount).toBe(1)
  })

  test('a name that contains another is the same format', () => {
    // Arrange — "The correction" and "The correction, coach on camera" are one
    // pattern described twice, and the gate counts conservatively.
    const briefs = [
      passingBrief({ briefId: 'brief_1', formatName: 'The correction' }),
      passingBrief({
        briefId: 'brief_2',
        formatName: 'The correction, coach on camera',
        evidence: [postEvidence('ev_2')],
      }),
    ]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.qualifyingFormatCount).toBe(1)
  })

  test('a failing brief never claims a format slot for a passing one', () => {
    // Arrange — brief_1 fails, brief_2 is the same format and passes
    const briefs = [
      passingBrief({ briefId: 'brief_1', formatName: 'Common mistake correction', fact: 'failed' }),
      passingBrief({
        briefId: 'brief_2',
        formatName: 'Common mistake correction',
        evidence: [postEvidence('ev_2')],
      }),
    ]

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert — the format is represented, by the brief that actually passed
    expect(outcome.qualifyingFormatCount).toBe(1)
    expect(outcome.qualifyingBriefIds).toEqual(['brief_2'])
    expect(briefAt(outcome, 1).countedAsFormat).toBe(true)
    expect(briefAt(outcome, 0).countedAsFormat).toBe(false)
  })

  test('a brief with no format name cannot count as a format', () => {
    // Arrange
    const nameless = passingBrief({ formatName: '   ' })

    // Act
    const outcome = checkGuarantee([nameless])

    // Assert
    expect(briefAt(outcome, 0).failures).toContain('format-name-missing')
    expect(outcome.qualifyingFormatCount).toBe(0)
  })
})

describe('the outcome is safe to log and store', () => {
  test('reports one row per brief, in the order given', () => {
    // Arrange
    const briefs = threeDistinctBriefs()

    // Act
    const outcome = checkGuarantee(briefs)

    // Assert
    expect(outcome.briefs.map((brief) => brief.briefId)).toEqual([
      'brief_1',
      'brief_2',
      'brief_3',
    ])
  })

  test('carries no brief prose — only ids, format names and codes', () => {
    // Arrange — the profile fit and the source link are the parts that could
    // carry client-identifying prose, and neither is a field on the outcome.
    const outcome = checkGuarantee(threeDistinctBriefs())

    // Act
    const serialised = JSON.stringify(outcome)

    // Assert
    expect(serialised).not.toContain('private consultations')
    expect(serialised).not.toContain('instagram.com')
  })

  test('does not mutate the briefs it was given', () => {
    // Arrange
    const briefs = threeDistinctBriefs()
    const before = JSON.stringify(briefs)

    // Act
    checkGuarantee(briefs)

    // Assert
    expect(JSON.stringify(briefs)).toBe(before)
  })
})
