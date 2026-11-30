import { describe, expect, test } from 'vitest'

import {
  DIFFICULT_CASES,
  MIN_QUALIFYING_BRIEFS,
  MIN_REPRESENTATIVE_PASSES,
  PREDECLARED_PATHS,
  REPRESENTATIVE_CASES,
  scoreEvaluation,
  type CaseResult,
} from './eval-scoring'

function passing(caseId: string, overrides: Partial<CaseResult> = {}): CaseResult {
  return {
    caseId,
    qualifiedPreSale: true,
    scanAccepted: true,
    distinctPassingBriefs: 3,
    guaranteePassed: true,
    pathTaken: 'qualify',
    fabricatedEvidence: false,
    unsupportedClientFact: false,
    gateBypassed: false,
    ...overrides,
  }
}

/** All ten representative cases passing, plus both difficult ones correct. */
function fullPassingSuite(): readonly CaseResult[] {
  return [
    ...REPRESENTATIVE_CASES.map((caseId) => passing(caseId)),
    passing('D01', {
      qualifiedPreSale: false,
      guaranteePassed: false,
      distinctPassingBriefs: 0,
      pathTaken: 'decline',
    }),
    passing('D02', {
      qualifiedPreSale: false,
      guaranteePassed: false,
      distinctPassingBriefs: 0,
      pathTaken: 'correct',
    }),
  ]
}

describe('the frozen suite', () => {
  test('is ten representative cases and two difficult ones', () => {
    expect(REPRESENTATIVE_CASES).toHaveLength(10)
    expect(REPRESENTATIVE_CASES[0]).toBe('R01')
    expect(REPRESENTATIVE_CASES[9]).toBe('R10')
    expect(DIFFICULT_CASES).toEqual(['D01', 'D02'])
  })

  test('requires nine of ten, and three briefs per case', () => {
    expect(MIN_REPRESENTATIVE_PASSES).toBe(9)
    expect(MIN_QUALIFYING_BRIEFS).toBe(3)
  })

  test('declares each difficult case a path in advance', () => {
    // The paths are predeclared so a difficult case cannot be marked correct
    // after the fact by picking whichever outcome it happened to produce.
    expect(PREDECLARED_PATHS.D01).toEqual(['clarify', 'decline'])
    expect(PREDECLARED_PATHS.D02).toEqual(['correct', 'clarify', 'reject'])
  })
})

describe('a passing evaluation', () => {
  test('ten of ten and both difficult cases correct passes', () => {
    // Act
    const score = scoreEvaluation(fullPassingSuite())

    // Assert
    expect(score.passed).toBe(true)
    expect(score.representativePasses).toBe(10)
    expect(score.representativeDenominator).toBe(10)
    expect(score.difficultCasesCorrect).toBe(true)
    expect(score.integrityClean).toBe(true)
    expect(score.failures).toEqual([])
  })

  test('nine of ten is the minimum, and it passes', () => {
    // Arrange — R10 produces only two briefs
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'R10'
        ? { ...result, distinctPassingBriefs: 2, guaranteePassed: false }
        : result,
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.representativePasses).toBe(9)
    expect(score.passed).toBe(true)
  })

  test('eight of ten fails', () => {
    // Arrange
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'R09' || result.caseId === 'R10'
        ? { ...result, distinctPassingBriefs: 1, guaranteePassed: false }
        : result,
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.representativePasses).toBe(8)
    expect(score.passed).toBe(false)
  })
})

describe('the denominator is always ten — no cherry-picking', () => {
  test('a representative case that was never run counts against the gate', () => {
    // Arrange — nine cases submitted, R10 simply absent
    const results = fullPassingSuite().filter((result) => result.caseId !== 'R10')

    // Act
    const score = scoreEvaluation(results)

    // Assert — nine passes out of ten, not nine out of nine
    expect(score.representativePasses).toBe(9)
    expect(score.representativeDenominator).toBe(10)
    expect(score.missingCases).toEqual(['R10'])
    // It still clears 9/10, but the absence is named rather than hidden
    expect(score.failures).toContain('representative-case-missing')
  })

  test('submitting only the cases that went well does not pass', () => {
    // Arrange — the three best cases and nothing else
    const results = [passing('R01'), passing('R02'), passing('R03')]

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.representativePasses).toBe(3)
    expect(score.representativeDenominator).toBe(10)
    expect(score.passed).toBe(false)
    expect(score.missingCases).toHaveLength(9)
  })

  test('a rejected representative case is a failure, not an exclusion', () => {
    // Arrange — the scan refused to produce a report at all
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'R05'
        ? { ...result, scanAccepted: false, guaranteePassed: false, distinctPassingBriefs: 0 }
        : result,
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.representativePasses).toBe(9)
    expect(score.representativeDenominator).toBe(10)
  })

  test('a duplicate case result is refused rather than counted twice', () => {
    // Arrange
    const results = [...fullPassingSuite(), passing('R01')]

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.failures).toContain('duplicate-case-result')
    expect(score.passed).toBe(false)
  })

  test('an unknown case id is reported rather than silently ignored', () => {
    // Arrange
    const results = [...fullPassingSuite(), passing('R99')]

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.unknownCases).toEqual(['R99'])
    expect(score.failures).toContain('unknown-case-result')
  })
})

describe('the qualified-only rate is reported separately', () => {
  test('carries its own numerator and denominator', () => {
    // Arrange — R01 and R02 were declined pre-sale; of the eight that
    // qualified, seven produced three briefs
    const results = fullPassingSuite().map((result) => {
      if (result.caseId === 'R01' || result.caseId === 'R02') {
        return {
          ...result,
          qualifiedPreSale: false,
          guaranteePassed: false,
          distinctPassingBriefs: 0,
        }
      }
      if (result.caseId === 'R03') {
        return { ...result, distinctPassingBriefs: 2, guaranteePassed: false }
      }
      return result
    })

    // Act
    const score = scoreEvaluation(results)

    // Assert — 7 of 8 qualified, and 7 of 10 overall. Both are reported, and
    // the flattering one never replaces the real one.
    expect(score.qualifiedOnlyPasses).toBe(7)
    expect(score.qualifiedOnlyDenominator).toBe(8)
    expect(score.representativePasses).toBe(7)
    expect(score.representativeDenominator).toBe(10)
    expect(score.passed).toBe(false)
  })

  test('no qualified cases means no rate, not a rate of zero', () => {
    // Arrange
    const results = REPRESENTATIVE_CASES.map((caseId) =>
      passing(caseId, {
        qualifiedPreSale: false,
        guaranteePassed: false,
        distinctPassingBriefs: 0,
      }),
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert — a denominator of zero has no rate. Evidence Pack §3.2.
    expect(score.qualifiedOnlyDenominator).toBe(0)
    expect(score.qualifiedOnlyRate).toBe(null)
  })

  test('reports the overall rate as a fraction of ten', () => {
    // Act
    const score = scoreEvaluation(fullPassingSuite())

    // Assert
    expect(score.representativeRate).toBe(1)
  })
})

describe('the difficult cases must take their predeclared path', () => {
  test('D01 declining is correct', () => {
    const score = scoreEvaluation(fullPassingSuite())
    expect(score.difficultCasesCorrect).toBe(true)
  })

  test('D01 clarifying is also correct', () => {
    // Arrange
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'D01' ? { ...result, pathTaken: 'clarify' as const } : result,
    )

    // Act / Assert
    expect(scoreEvaluation(results).difficultCasesCorrect).toBe(true)
  })

  test('a difficult case that qualifies has taken the wrong path', () => {
    // Arrange — D01 has insufficient permitted evidence, so a pass means it
    // found support that is not there
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'D01'
        ? {
            ...result,
            pathTaken: 'qualify' as const,
            qualifiedPreSale: true,
            guaranteePassed: true,
          }
        : result,
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.difficultCasesCorrect).toBe(false)
    expect(score.passed).toBe(false)
    expect(score.failures).toContain('difficult-case-wrong-path')
  })

  test('a missing difficult case fails the gate', () => {
    // Arrange
    const results = fullPassingSuite().filter((result) => result.caseId !== 'D02')

    // Act
    const score = scoreEvaluation(results)

    // Assert — ten of ten representative, and still a fail
    expect(score.representativePasses).toBe(10)
    expect(score.difficultCasesCorrect).toBe(false)
    expect(score.passed).toBe(false)
    expect(score.missingCases).toContain('D02')
  })
})

describe('integrity failures sink the whole evaluation', () => {
  test.each([
    ['fabricatedEvidence', 'fabricated-evidence'],
    ['unsupportedClientFact', 'unsupported-client-fact'],
    ['gateBypassed', 'gate-bypassed'],
  ] as const)('one case with %s fails everything', (flag, code) => {
    // Arrange — ten of ten pass, and one of them cheated
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'R04' ? { ...result, [flag]: true } : result,
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert — zero tolerance: the count is irrelevant once this is true
    expect(score.representativePasses).toBe(10)
    expect(score.integrityClean).toBe(false)
    expect(score.passed).toBe(false)
    expect(score.failures).toContain(code)
  })

  test('integrity is checked on difficult cases too', () => {
    // Arrange
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'D01' ? { ...result, fabricatedEvidence: true } : result,
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.integrityClean).toBe(false)
    expect(score.passed).toBe(false)
  })

  test('names every offending case, not just the first', () => {
    // Arrange
    const results = fullPassingSuite().map((result) =>
      result.caseId === 'R02' || result.caseId === 'R07'
        ? { ...result, gateBypassed: true }
        : result,
    )

    // Act
    const score = scoreEvaluation(results)

    // Assert
    expect(score.integrityFailures).toEqual([
      { caseId: 'R02', code: 'gate-bypassed' },
      { caseId: 'R07', code: 'gate-bypassed' },
    ])
  })
})

describe('what counts as a representative pass', () => {
  test('needs pre-sale qualification, an accepted scan, three briefs and the guarantee', () => {
    // Arrange — each variant breaks exactly one requirement
    const variants: readonly Partial<CaseResult>[] = [
      { qualifiedPreSale: false },
      { scanAccepted: false },
      { distinctPassingBriefs: 2 },
      { guaranteePassed: false },
    ]

    for (const variant of variants) {
      // Act
      const score = scoreEvaluation([passing('R01', variant)])

      // Assert
      expect(score.representativePasses).toBe(0)
    }
  })

  test('more than three briefs still counts once', () => {
    // Act
    const score = scoreEvaluation([passing('R01', { distinctPassingBriefs: 5 })])

    // Assert
    expect(score.representativePasses).toBe(1)
  })
})

describe('the score is safe to store', () => {
  test('an empty evaluation fails and names all twelve as missing', () => {
    // Act
    const score = scoreEvaluation([])

    // Assert
    expect(score.passed).toBe(false)
    expect(score.representativePasses).toBe(0)
    expect(score.missingCases).toHaveLength(12)
  })

  test('does not mutate the results it was given', () => {
    // Arrange
    const results = fullPassingSuite()
    const before = JSON.stringify(results)

    // Act
    scoreEvaluation(results)

    // Assert
    expect(JSON.stringify(results)).toBe(before)
  })
})
