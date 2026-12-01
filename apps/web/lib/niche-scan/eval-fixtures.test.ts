import { describe, expect, test } from 'vitest'

import {
  EVAL_FIXTURES,
  FIXTURE_OBSERVED_ANCHOR,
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

/**
 * The observation date, and the conditions it was approved under.
 *
 * §9.1's second pre-sale check is *observation date/source*. Until this field
 * existed the frozen suite could not exercise it at all, and the only two ways
 * to add one were to invent a plausible date per post — which is fabricating
 * provenance — or to derive one and label it. These assertions hold the second
 * option in place.
 */
describe('every observation date is synthetic, derived and deterministic', () => {
  test('every source carries a date and says that date is synthetic', () => {
    // The pair matters more than either half. A date without the label can be
    // rendered as provenance; a label without a date leaves §9.1's check with
    // nothing to read.
    for (const fixture of EVAL_FIXTURES) {
      for (const evidence of fixture.evidence) {
        expect(evidence.provenance, evidence.evidenceId).toBe('synthetic')
        expect(evidence.observedAt, evidence.evidenceId).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      }
    }
  })

  test('no source is ever marked as actually observed', () => {
    // Every fixture is synthetic, so an `observed` here would be a fixture
    // claiming a real sighting. This is what stops a future case adding one.
    const observed = EVAL_FIXTURES.flatMap((fixture) =>
      fixture.evidence.filter((evidence) => evidence.provenance === 'observed'),
    )

    expect(observed).toEqual([])
  })

  test('the dates are derived from the ids, not chosen per row', () => {
    // Spot-checked against written-out values rather than recomputed, because
    // recomputing the formula here would only assert it equals itself.
    const first = fixtureFor('R01')?.evidence

    expect(first?.[0]?.observedAt).toBe(FIXTURE_OBSERVED_ANCHOR)
    expect(first?.[0]?.observedAt).toBe('2026-09-01')
    expect(first?.[1]?.observedAt).toBe('2026-09-02')
    expect(fixtureFor('R02')?.evidence[0]?.observedAt).toBe('2026-09-08')
  })

  test('the two difficult cases continue the sequence after the ten', () => {
    // D01 is the eleventh case and D02 the twelfth, a week apart.
    expect(fixtureFor('D01')?.evidence[0]?.observedAt).toBe('2026-11-10')
    expect(fixtureFor('D02')?.evidence[0]?.observedAt).toBe('2026-11-17')
  })

  test('no two sources within a case share a date', () => {
    // Not cosmetic: a pre-sale check that counts dated observations must not
    // be able to count one date twice.
    for (const fixture of EVAL_FIXTURES) {
      const dates = fixture.evidence.map((evidence) => evidence.observedAt)
      expect(new Set(dates).size, fixture.caseId).toBe(dates.length)
    }
  })

  test('no date is in the future, and none precedes the anchor', () => {
    // The span was sized to land entirely in the past. An earlier draft
    // anchored a month later and pushed D02 into December — a synthetic date
    // for something that had not happened yet. This is what caught it.
    const today = new Date().toISOString().slice(0, 10)

    for (const fixture of EVAL_FIXTURES) {
      for (const evidence of fixture.evidence) {
        expect(evidence.observedAt >= FIXTURE_OBSERVED_ANCHOR, evidence.evidenceId).toBe(true)
        expect(evidence.observedAt <= today, evidence.evidenceId).toBe(true)
      }
    }
  })

  test('reading the suite twice gives the same dates', () => {
    // Determinism asserted rather than assumed. If a clock ever crept into
    // the derivation, this is what would notice.
    const read = () =>
      EVAL_FIXTURES.flatMap((fixture) =>
        fixture.evidence.map((evidence) => `${evidence.evidenceId}:${evidence.observedAt}`),
      )

    expect(read()).toEqual(read())
  })
})
