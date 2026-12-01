/**
 * The fail-closed matrix: every way a brief does not pass.
 *
 * One test per route to a non-pass, because the routes are the specification.
 * The `passed` tests are the exception that proves the rest: they are the only
 * combinations of inputs in this file that produce one.
 */

import { describe, expect, test } from 'vitest'

import {
  APPROVED_FACTS,
  assessmentWith,
  EMPTY_PROFILE,
  FORCE_FREE_TRAINER,
} from './brand-fixtures'
import type { ObjectiveViolation } from './brand-objective'
import { brandRequirementsFor } from './brand-requirements'
import { brandVerdictFrom } from './brand-verdict'

const requirements = brandRequirementsFor(FORCE_FREE_TRAINER, APPROVED_FACTS)
const noRequirements = brandRequirementsFor(EMPTY_PROFILE, [])

const A_VIOLATION: ObjectiveViolation = {
  code: 'unapproved-price',
  where: 'the call to action',
  quote: '$19',
  why: 'A price we were not given is a price we invented.',
}

describe('passed is the only state with no failures', () => {
  test('brand data, no violation, a confident evidenced aligned assessment', () => {
    // Arrange — all six conditions met.
    const assessment = assessmentWith()

    // Act
    const result = brandVerdictFrom({ requirements, violations: [], assessment })

    // Assert
    expect(result.verdict).toBe('passed')
    expect(result.failures).toEqual([])
    expect(result.needsHumanReview).toBe(false)
    expect(result.summary).toContain('mentions none of their prohibited terms')
  })

  test('a brief that prohibits a prohibited term passes', () => {
    // The directive's case, at the verdict layer: a prohibition is on-brand.
    const assessment = assessmentWith({
      stances: [
        {
          term: 'prong collars',
          stance: 'prohibition',
          quote: 'Never use a prong collar on a reactive dog.',
          reasoning: 'The brief tells the viewer not to use one, which is their own position.',
        },
      ],
    })

    const result = brandVerdictFrom({ requirements, violations: [], assessment })

    expect(result.verdict).toBe('passed')
    expect(result.summary).toContain('on-brand')
  })

  test('criticism, education and alternatives all pass', () => {
    for (const stance of ['criticism', 'educational', 'alternative'] as const) {
      const assessment = assessmentWith({
        stances: [
          {
            term: 'prong collars',
            stance,
            quote: 'A prong collar suppresses the bark and leaves the fear.',
            reasoning: 'Argues against it.',
          },
        ],
      })

      expect(brandVerdictFrom({ requirements, violations: [], assessment }).verdict).toBe('passed')
    }
  })
})

describe('failed — we looked, and the brief is wrong', () => {
  test('an objective violation fails', () => {
    const result = brandVerdictFrom({
      requirements,
      violations: [A_VIOLATION],
      assessment: assessmentWith(),
    })

    expect(result.verdict).toBe('failed')
    expect(result.failures).toContain('objective-violation')
    expect(result.summary).toContain('$19')
  })

  test('a misaligned assessment fails', () => {
    const result = brandVerdictFrom({
      requirements,
      violations: [],
      assessment: assessmentWith({ outcome: 'misaligned' }),
    })

    expect(result.verdict).toBe('failed')
    expect(result.failures).toContain('assessment-misaligned')
  })

  test('an endorsement fails even when the assessment said aligned', () => {
    // The assessor is allowed to be wrong about the overall call. It is not
    // allowed to label an endorsement and then wave it through.
    const result = brandVerdictFrom({
      requirements,
      violations: [],
      assessment: assessmentWith({
        outcome: 'aligned',
        stances: [
          {
            term: 'prong collars',
            stance: 'endorsement',
            quote: 'Use a prong collar for a reactive dog.',
            reasoning: 'It advocates using one.',
          },
        ],
      }),
    })

    expect(result.verdict).toBe('failed')
    expect(result.failures).toContain('assessment-misaligned')
    expect(result.summary).toContain('advocates for "prong collars"')
  })

  test('failed outranks not-checked', () => {
    // A brief with an invented price *and* no assessment is wrong, and "could
    // not check" would be the softer and less true of the two statements.
    const result = brandVerdictFrom({ requirements, violations: [A_VIOLATION], assessment: null })

    expect(result.verdict).toBe('failed')
    expect(result.failures).toEqual(['objective-violation', 'assessment-missing'])
  })
})

describe('not-checked — we could not form an opinion', () => {
  test('no assessment at all', () => {
    const result = brandVerdictFrom({ requirements, violations: [], assessment: null })

    expect(result.verdict).toBe('not-checked')
    expect(result.failures).toEqual(['assessment-missing'])
    expect(result.summary).toContain('checker problem, not a problem with the brief')
  })

  test('no brand data to check against', () => {
    const result = brandVerdictFrom({
      requirements: noRequirements,
      violations: [],
      assessment: assessmentWith(),
    })

    expect(result.verdict).toBe('not-checked')
    expect(result.failures).toContain('brand-data-missing')
  })

  test('an assessment with no evidence cannot pass', () => {
    // The requirement the directive is most explicit about. A reply that
    // quoted nothing may have been about a different brief entirely.
    const result = brandVerdictFrom({
      requirements,
      violations: [],
      assessment: assessmentWith({ evidence: [] }),
    })

    expect(result.verdict).toBe('not-checked')
    expect(result.failures).toContain('no-evidence')
    expect(result.summary).toContain('quoted nothing from the brief')
  })

  test('low confidence cannot pass', () => {
    const result = brandVerdictFrom({
      requirements,
      violations: [],
      assessment: assessmentWith({ confidence: 'low' }),
    })

    expect(result.verdict).toBe('not-checked')
    expect(result.failures).toContain('low-confidence')
  })

  test('an uncertain outcome cannot pass', () => {
    const result = brandVerdictFrom({
      requirements,
      violations: [],
      assessment: assessmentWith({ outcome: 'uncertain' }),
    })

    expect(result.verdict).toBe('not-checked')
    expect(result.failures).toContain('assessment-uncertain')
  })

  test('an unclear stance on a prohibited term cannot pass', () => {
    // The ambiguous-context case. The brief mentions something the client
    // refuses to recommend and the assessor could not tell what it was doing
    // about it — which is exactly a brief for a person to read.
    const result = brandVerdictFrom({
      requirements,
      violations: [],
      assessment: assessmentWith({
        stances: [
          {
            term: 'e-collars',
            stance: 'unclear',
            quote: 'Some people use an e-collar at this stage.',
            reasoning: 'Reports the practice without saying whether to do it.',
          },
        ],
      }),
    })

    expect(result.verdict).toBe('not-checked')
    expect(result.failures).toContain('stance-unclear')
    expect(result.summary).toContain('A person needs to read this')
  })

  test('every non-pass asks for a person', () => {
    const states = [
      brandVerdictFrom({ requirements, violations: [], assessment: null }),
      brandVerdictFrom({ requirements, violations: [A_VIOLATION], assessment: null }),
      brandVerdictFrom({ requirements: noRequirements, violations: [], assessment: null }),
      brandVerdictFrom({
        requirements,
        violations: [],
        assessment: assessmentWith({ evidence: [] }),
      }),
    ]

    for (const state of states) {
      expect(state.needsHumanReview).toBe(true)
      expect(state.failures.length).toBeGreaterThan(0)
      expect(state.summary.length).toBeGreaterThan(0)
    }
  })
})

describe('the summary is written for a person', () => {
  test('more than one violation says how many', () => {
    const result = brandVerdictFrom({
      requirements,
      violations: [A_VIOLATION, { ...A_VIOLATION, quote: '$29' }],
      assessment: null,
    })

    expect(result.summary).toContain('1 more like it')
  })
})
