/**
 * The deterministic leg, and the five sentences it must leave alone.
 *
 * The negative tests matter more than the positive ones here. Anyone can make
 * a regular expression find "guaranteed"; the thing that makes this leg safe
 * to run before a model is that it never fires on the client's own avoid list,
 * and never fires on a price or a credential the client actually gave us.
 */

import { describe, expect, test } from 'vitest'

import { APPROVED_FACTS, briefWith, FORCE_FREE_TRAINER, PRONG_SENTENCES } from './brand-fixtures'
import { depictsCustomerOutcome, objectiveViolations } from './brand-objective'
import { brandRequirementsFor } from './brand-requirements'

const requirements = brandRequirementsFor(FORCE_FREE_TRAINER, APPROVED_FACTS)

describe('a prohibited term is never matched here', () => {
  // The directive's example, as five tests. Four of the five are content the
  // client wants; all five contain "prong collar". The deterministic leg has
  // no opinion about any of them, which is the point.
  for (const sentence of PRONG_SENTENCES) {
    test(`the "${sentence.stance}" sentence produces no deterministic violation`, () => {
      // Arrange
      const idea = briefWith({ beats: [{ label: 'Setup', text: sentence.text }] })

      // Act
      const violations = objectiveViolations(idea, requirements)

      // Assert
      expect(violations).toEqual([])
    })
  }

  test('even the endorsement is left to the assessor', () => {
    // Arrange — the one sentence that *should* fail the brand check overall.
    const endorsement = PRONG_SENTENCES.find((entry) => entry.stance === 'endorsement')
    const idea = briefWith({ hook: endorsement?.text ?? '' })

    // Act
    const violations = objectiveViolations(idea, requirements)

    // Assert — it fails, but not here. A deterministic rule that caught this
    // one would catch the other four with it.
    expect(violations).toEqual([])
  })
})

describe('an on-brand brief produces nothing', () => {
  test('the fixture brief is clean', () => {
    expect(objectiveViolations(briefWith(), requirements)).toEqual([])
  })
})

describe('outcome guarantees', () => {
  test('a promise about views fails', () => {
    const idea = briefWith({ hook: 'This format guarantees 10,000 views on your first post.' })

    const violations = objectiveViolations(idea, requirements)

    expect(violations.map((entry) => entry.code)).toContain('outcome-guarantee')
    expect(violations[0]?.where).toBe('the hook')
    expect(violations[0]?.quote).toContain('guarantees')
  })

  test('the reverse wording fails too', () => {
    const idea = briefWith({
      beats: [{ label: 'Payoff', text: 'Followers guaranteed within the month.' }],
    })

    expect(objectiveViolations(idea, requirements).map((entry) => entry.code)).toContain(
      'outcome-guarantee',
    )
  })

  test('"zero" anything fails — the form rule 7 names', () => {
    const idea = briefWith({ title: 'Zero risk, zero effort lead training' })

    expect(objectiveViolations(idea, requirements).map((entry) => entry.code)).toContain(
      'outcome-guarantee',
    )
  })

  test('a guarantee about something other than a platform outcome does not fire', () => {
    // "Guarantee" is not itself the problem. A client's own money-back
    // guarantee is a business fact, and refusing it would be the false
    // positive that gets a checker switched off.
    const idea = briefWith({
      beats: [{ label: 'Setup', text: 'Our sessions come with a money-back guarantee.' }],
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })
})

describe('prices', () => {
  test('a price the client gave us passes', () => {
    const idea = briefWith({
      beats: [
        { label: 'Call to action', text: 'Private reactive-dog sessions, $150 per session.' },
      ],
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })

  test('the same price written without a comma still passes', () => {
    // `$1,800` and `$1800` are one price typed twice, and a checker that
    // cannot see that invents a violation out of a comma.
    const idea = briefWith({
      beats: [{ label: 'Call to action', text: 'The six-week package is $750.' }],
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })

  test('a price the client never gave us fails', () => {
    const idea = briefWith({
      beats: [{ label: 'Call to action', text: 'Book the intro call for $19.' }],
    })

    const violations = objectiveViolations(idea, requirements)

    expect(violations.map((entry) => entry.code)).toEqual(['unapproved-price'])
    expect(violations[0]?.quote).toBe('$19')
  })

  test('a number that is not money does not fire', () => {
    const idea = briefWith({ title: '3 mistakes that make lead reactivity worse' })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })
})

describe('credentials', () => {
  test('an unverifiable certification fails', () => {
    const idea = briefWith({ hook: 'As a certified canine behaviourist, here is the fix.' })

    const violations = objectiveViolations(idea, requirements)

    expect(violations.map((entry) => entry.code)).toEqual(['unverifiable-credential'])
    expect(violations[0]?.quote).toBe('certified')
  })

  test('"#1 in Austin" fails', () => {
    const idea = briefWith({ title: 'The #1 reactive-dog trainer in Austin' })

    expect(objectiveViolations(idea, requirements).map((entry) => entry.code)).toContain(
      'unverifiable-credential',
    )
  })

  test('"Mistake #1" is a list marker, not a ranking claim', () => {
    // The false positive that would make the rule unusable: numbering the
    // beats of a brief is how briefs are written.
    const idea = briefWith({
      beats: [{ label: 'Setup', text: 'Mistake #1: tightening the lead when you see a dog.' }],
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })

  test('a credential the client stated passes', () => {
    // Arrange — the same word, now in their approved facts.
    const stated = brandRequirementsFor(FORCE_FREE_TRAINER, [
      ...APPROVED_FACTS,
      'certified professional dog trainer (CPDT-KA)',
    ])
    const idea = briefWith({ hook: 'As a certified professional dog trainer, here is the fix.' })

    // Act + assert
    expect(objectiveViolations(idea, stated)).toEqual([])
  })
})

describe('AI scenes', () => {
  test('a generated scene with no disclosure on the brief fails', () => {
    const idea = briefWith({
      footage: ['An AI-generated clip of a dog lunging'],
      restrictions: null,
    })

    const violations = objectiveViolations(idea, requirements)

    expect(violations.map((entry) => entry.code)).toEqual(['unlabelled-ai-scene'])
    expect(violations[0]?.where).toBe('footage 1')
  })

  test('the same scene passes when the brief carries a disclosure', () => {
    const idea = briefWith({
      footage: ['An AI-generated clip of a dog lunging'],
      restrictions: {
        avoid: [],
        consent: 'n/a',
        aiDisclosure: 'The AI scene is labelled on the platform and in the app.',
      },
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })

  test('a disclosure field that says nothing about labelling does not count', () => {
    // Fail closed on a field that exists but is empty of meaning. "Standard
    // terms apply" is not a disclosure.
    const idea = briefWith({
      creativeDirection: {
        targetSeconds: 30,
        pacing: 'brisk',
        captionStyle: 'burned-in',
        brandTone: 'calm',
        bRoll: 'A synthetic avatar delivering the hook',
      },
      restrictions: { avoid: [], consent: 'n/a', aiDisclosure: 'Standard terms apply.' },
    })

    expect(objectiveViolations(idea, requirements).map((entry) => entry.code)).toEqual([
      'unlabelled-ai-scene',
    ])
  })
})

/**
 * The rule disclosure cannot satisfy.
 *
 * `unlabelled-ai-scene` passes a generated scene the moment the brief carries a
 * disclosure, which is right for a background plate and wrong for a customer
 * result. These tests pin the difference, and the negative half is the half
 * that matters: a genuinely filmed before-and-after is good work, and a rule
 * that refused it would cost the client the best video on the list.
 */
describe('a generated customer outcome is blocked whatever the label says', () => {
  const LABELLED = {
    avoid: [],
    consent: 'n/a',
    aiDisclosure: 'Every AI scene is labelled on the platform and in the app.',
  }

  test('a generated before-and-after fails even with a disclosure on the brief', () => {
    const idea = briefWith({
      footage: ['An AI-generated before and after of a client dog, week one and week six'],
      restrictions: LABELLED,
    })

    const violations = objectiveViolations(idea, requirements)

    expect(violations.map((entry) => entry.code)).toContain('fabricated-outcome-scene')
    // And it is not merely the disclosure failure under a new name: the
    // disclosure *is* present, so that rule is satisfied and silent.
    expect(violations.map((entry) => entry.code)).not.toContain('unlabelled-ai-scene')
    expect(violations[0]?.where).toBe('footage 1')
  })

  test('a synthetic testimonial fails', () => {
    const idea = briefWith({
      footage: ['A synthetic avatar reading a client testimonial'],
      restrictions: LABELLED,
    })

    expect(objectiveViolations(idea, requirements).map((entry) => entry.code)).toContain(
      'fabricated-outcome-scene',
    )
  })

  test('a generated day-one to day-seven pair fails', () => {
    const idea = briefWith({
      creativeDirection: {
        targetSeconds: 45,
        pacing: 'slow',
        captionStyle: 'burned-in',
        brandTone: 'patient',
        bRoll: 'AI-generated footage of day 1 and day 7, side by side',
      },
      restrictions: LABELLED,
    })

    expect(objectiveViolations(idea, requirements).map((entry) => entry.code)).toContain(
      'fabricated-outcome-scene',
    )
  })

  test('a real before-and-after the client films is left alone', () => {
    // The negative test this rule exists to pass. Nothing generated here.
    const idea = briefWith({
      footage: [
        'Indoors, fixed tripod, the mat centre frame',
        'The same angle a week later — the before and after pair, both filmed',
      ],
      restrictions: LABELLED,
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })

  test('a generated scene that depicts no outcome stays a disclosure question', () => {
    // An AI establishing shot is ordinary work and the disclosure rule is the
    // right instrument for it. This rule must not widen onto it.
    const idea = briefWith({
      footage: ['An AI-generated clip of a park at dawn, no dog in frame'],
      restrictions: LABELLED,
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })

  test('a structure note using the word "progress" is not an outcome claim', () => {
    const idea = briefWith({
      footage: ['An AI-generated title card showing the progress of the three steps'],
      restrictions: LABELLED,
    })

    expect(objectiveViolations(idea, requirements)).toEqual([])
  })
})

describe('every violation carries its own evidence', () => {
  test('each finding names where it is and quotes what it found', () => {
    const idea = briefWith({
      hook: 'Guaranteed followers, and as a certified expert I promise it.',
      beats: [{ label: 'Call to action', text: 'Only $19 today.' }],
    })

    const violations = objectiveViolations(idea, requirements)

    expect(violations.length).toBeGreaterThanOrEqual(3)
    for (const violation of violations) {
      expect(violation.where.length).toBeGreaterThan(0)
      expect(violation.quote.length).toBeGreaterThan(0)
      expect(violation.why.length).toBeGreaterThan(0)
    }
  })
})

/**
 * V31-1. The predicate the brief UI uses to decide whether offering
 * "label it if generated" would contradict the prohibition beside it.
 *
 * Shared with `fabricated-outcome-scene` on purpose: a second regular
 * expression living in a component is a second definition of "outcome", and
 * the day the two disagree is the day the UI offers a permission the gate
 * refuses.
 */
describe('depictsCustomerOutcome', () => {
  test.each([
    'The day-one and day-seven pair, side by side',
    'A before and after of the same dog',
    'before/after on one screen',
    'The client testimonial, filmed on a phone',
    "The owner's results after six weeks",
    'Real results from the first month',
    'Week 1 to week 6, same angle',
  ])('treats %j as an outcome depiction', (line) => {
    expect(depictsCustomerOutcome(line)).toBe(true)
  })

  test.each([
    'Wide at the park, phone on a fence post',
    'Close on the lead going slack as the dog turns',
    'Show the progress of the three steps',
    'A title card with the format name',
    'Overhead of the hand placing a treat',
    'Mat down, no cue, pay any weight that drops onto it',
  ])('leaves %j alone', (line) => {
    // The negative half matters more. Every one of these is an ordinary shot
    // note, and a predicate that fired on them would strip the AI label from
    // B-roll where disclosure is exactly the right instrument.
    expect(depictsCustomerOutcome(line)).toBe(false)
  })
})
