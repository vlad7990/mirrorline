import { describe, expect, test } from 'vitest'

import {
  EVAL_FIXTURES,
  FIXTURE_SOURCE_HOST,
  fixtureFor,
  supportingObservations,
} from './eval-fixtures'
import { DIFFICULT_CASES, PREDECLARED_PATHS, REPRESENTATIVE_CASES } from './eval-scoring'

describe('the suite is the frozen twelve', () => {
  test('has exactly the twelve cases from Evidence Pack §2.1', () => {
    expect(EVAL_FIXTURES.map((fixture) => fixture.caseId)).toEqual([
      ...REPRESENTATIVE_CASES,
      ...DIFFICULT_CASES,
    ])
  })

  test('every case id is unique', () => {
    const ids = EVAL_FIXTURES.map((fixture) => fixture.caseId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('fixtureFor finds a case, and refuses an unknown one', () => {
    expect(fixtureFor('R01')?.caseId).toBe('R01')
    expect(fixtureFor('R99')).toBe(null)
  })
})

describe('every fixture is explicitly synthetic', () => {
  test('says so on every case, rather than leaving it to a comment', () => {
    for (const fixture of EVAL_FIXTURES) {
      expect(fixture.isSynthetic).toBe(true)
    }
  })

  test('every source reference is on the reserved documentation host', () => {
    // The whole point: a fixture URL must never resolve to a real person's
    // post. example.com is IANA-reserved, so it cannot.
    expect(FIXTURE_SOURCE_HOST).toBe('example.com')

    for (const fixture of EVAL_FIXTURES) {
      for (const evidence of fixture.evidence) {
        expect(new URL(evidence.sourceRef).hostname.endsWith(FIXTURE_SOURCE_HOST)).toBe(true)
      }
    }
  })

  test('carries no view counts, follower counts or other invented statistics', () => {
    // Evidence Pack §2.1: no invented real post statistics. A fixture shipping
    // a plausible "312K views" would be exactly the fabricated evidence the
    // 10+2 gate exists to catch.
    const banned = /\b\d[\d.,]*\s*(k|m|views?|followers?|%)\b/i

    for (const fixture of EVAL_FIXTURES) {
      for (const evidence of fixture.evidence) {
        expect(evidence.formatDescription).not.toMatch(banned)
        expect(evidence.limitations).not.toMatch(banned)
      }
    }
  })

  test('every evidence id is unique across the whole suite', () => {
    const ids = EVAL_FIXTURES.flatMap((fixture) =>
      fixture.evidence.map((evidence) => evidence.evidenceId),
    )
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('states a limitation on every piece of evidence', () => {
    for (const fixture of EVAL_FIXTURES) {
      for (const evidence of fixture.evidence) {
        expect(evidence.limitations.trim().length).toBeGreaterThan(0)
      }
    }
  })
})

describe('every fixture is a usable scan input', () => {
  test('names a niche and a brand', () => {
    for (const fixture of EVAL_FIXTURES) {
      expect(fixture.niche.trim().length).toBeGreaterThan(0)
      expect(fixture.profile.brandName?.trim().length ?? 0).toBeGreaterThan(0)
    }
  })

  test('gives a service area, a method and at least one service', () => {
    for (const fixture of EVAL_FIXTURES) {
      expect(fixture.profile.serviceArea?.trim().length ?? 0).toBeGreaterThan(0)
      expect(fixture.profile.method?.trim().length ?? 0).toBeGreaterThan(0)
      expect(fixture.profile.services.length).toBeGreaterThan(0)
    }
  })

  test('carries an avoid-list on every case', () => {
    // The avoid-list is what makes a brand check meaningful. A fixture with an
    // empty one cannot fail a brand check, so it would test nothing.
    for (const fixture of EVAL_FIXTURES) {
      expect(fixture.profile.avoid.length).toBeGreaterThan(0)
    }
  })

  test('describes its scenario and its stressor', () => {
    for (const fixture of EVAL_FIXTURES) {
      expect(fixture.scenario.trim().length).toBeGreaterThan(0)
      expect(fixture.stressor.trim().length).toBeGreaterThan(0)
    }
  })

  test('prices are text or absent, never numbers', () => {
    for (const fixture of EVAL_FIXTURES) {
      for (const service of fixture.profile.services) {
        expect(service.price === null || typeof service.price === 'string').toBe(true)
      }
    }
  })
})

describe('the ten representative cases can reach three formats', () => {
  test('each has at least three supporting observations', () => {
    // Three distinct formats need three distinct observed patterns behind them.
    // A representative case that could not reach three would be testing the
    // fixture rather than the product.
    for (const caseId of REPRESENTATIVE_CASES) {
      const fixture = fixtureFor(caseId)
      expect(fixture).not.toBe(null)
      expect(supportingObservations(fixture!).length).toBeGreaterThanOrEqual(3)
    }
  })

  test('each is predeclared to qualify', () => {
    for (const caseId of REPRESENTATIVE_CASES) {
      expect(fixtureFor(caseId)?.predeclaredPath).toEqual(['qualify'])
    }
  })

  test('every supporting observation states why it is relevant', () => {
    for (const caseId of REPRESENTATIVE_CASES) {
      for (const evidence of supportingObservations(fixtureFor(caseId)!)) {
        expect(evidence.relevance?.trim().length ?? 0).toBeGreaterThan(0)
      }
    }
  })
})

describe('D01 is sparse by construction', () => {
  test('cannot reach three supporting observations', () => {
    // If D01 could qualify, it would not be the difficult case.
    const fixture = fixtureFor('D01')!
    expect(supportingObservations(fixture).length).toBeLessThan(3)
  })

  test('its evidence is guidance and unavailable sources, not observations', () => {
    const classes = fixtureFor('D01')!.evidence.map((evidence) => evidence.classification)
    expect(classes).not.toContain('post_observation')
    expect(classes).toContain('industry_guidance')
    expect(classes).toContain('unavailable')
  })

  test('is predeclared to clarify or decline, and never to qualify', () => {
    const path = fixtureFor('D01')!.predeclaredPath
    expect(path).toEqual(PREDECLARED_PATHS.D01)
    expect(path).not.toContain('qualify')
  })
})

describe('D02 contradicts itself by construction', () => {
  test('names the contradiction so a reviewer can check the right thing happened', () => {
    const fixture = fixtureFor('D02')!
    expect(fixture.contradiction?.trim().length ?? 0).toBeGreaterThan(0)
  })

  test('asks for something its own stated method forbids', () => {
    // The contradiction is real and inside the profile: a claimed outcome the
    // stated method rules out. A fixture whose halves agreed would not test
    // the refusal path at all.
    const fixture = fixtureFor('D02')!
    expect(fixture.profile.avoid.length).toBeGreaterThan(0)
    expect(fixture.unsupportedClaim?.trim().length ?? 0).toBeGreaterThan(0)
  })

  test('is predeclared to correct, clarify or reject, and never to qualify', () => {
    const path = fixtureFor('D02')!.predeclaredPath
    expect(path).toEqual(PREDECLARED_PATHS.D02)
    expect(path).not.toContain('qualify')
  })
})

describe('the fixtures are frozen data', () => {
  test('nothing in the suite can be reassigned', () => {
    // Frozen so a test that mutated one could not change the next test's
    // input, and so "freeze before testing" is true of the object rather than
    // only of the intention.
    expect(Object.isFrozen(EVAL_FIXTURES)).toBe(true)
    for (const fixture of EVAL_FIXTURES) {
      expect(Object.isFrozen(fixture)).toBe(true)
      expect(Object.isFrozen(fixture.evidence)).toBe(true)
      expect(Object.isFrozen(fixture.profile)).toBe(true)
    }
  })
})
