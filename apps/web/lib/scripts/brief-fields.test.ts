/**
 * The seven §7.1 components, parsed.
 *
 * The tests worth reading twice are the ones about **which way a parser fails
 * when it is unsure**. Three of these fields feed the guarantee gate, so a
 * generous parser does not produce a slightly-wrong brief — it produces a
 * brief that qualifies when it should not:
 *
 * - an unreadable evidence class must land on `industry_guidance`, never on
 *   the `post_observation` the gate counts;
 * - an unreadable verdict must land on `not-checked`, never on `passed`;
 * - a nonsense target length must fail rather than be clamped to something
 *   plausible.
 *
 * Each of those has a test asserting the *safe* direction specifically, rather
 * than only asserting that a good input parses.
 */

import { describe, expect, it } from 'vitest'

import {
  UNWRITTEN_BRIEF_COMPONENTS,
  parseClientFacts,
  parseCreativeDirection,
  parseEvidenceRef,
  parseEvidenceRefs,
  parseHandoff,
  parseObjective,
  parseRestrictions,
  parseValidation,
} from './brief-fields'

describe('objective', () => {
  it('parses a goal and an audience', () => {
    expect(
      parseObjective({ goal: 'Book more first sessions', audience: 'Owners off-lead' }),
    ).toEqual({ goal: 'Book more first sessions', audience: 'Owners off-lead' })
  })

  it('trims surrounding whitespace', () => {
    expect(parseObjective({ goal: '  Book more  ', audience: ' Owners ' })).toEqual({
      goal: 'Book more',
      audience: 'Owners',
    })
  })

  it.each([
    ['a goal with no audience', { goal: 'Book more first sessions' }],
    ['an audience with no goal', { audience: 'Owners off-lead' }],
    ['an empty goal', { goal: '   ', audience: 'Owners' }],
    ['not an object', 'Book more first sessions'],
    ['an array', [{ goal: 'g', audience: 'a' }]],
    ['null', null],
  ])('refuses %s', (_label, input) => {
    expect(parseObjective(input)).toBeNull()
  })
})

describe('evidence', () => {
  it('parses a reference with its relevance and limitations', () => {
    expect(
      parseEvidenceRef({
        sourceRef: 'https://example.com/post/1',
        relevance: 'A comparable trainer runs this weekly.',
        classification: 'post_observation',
        limitations: 'One account, four weeks.',
      }),
    ).toEqual({
      sourceRef: 'https://example.com/post/1',
      relevance: 'A comparable trainer runs this weekly.',
      classification: 'post_observation',
      limitations: 'One account, four weeks.',
    })
  })

  it('accepts snake_case, because a model writes both', () => {
    const parsed = parseEvidenceRef({ source_ref: 'https://example.com/a', relevance: 'Why.' })

    expect(parsed?.sourceRef).toBe('https://example.com/a')
  })

  it('treats a missing limitations field as "none stated" rather than inventing one', () => {
    expect(
      parseEvidenceRef({ sourceRef: 'https://example.com/a', relevance: 'Why.' })?.limitations,
    ).toBeNull()
  })

  it.each([
    ['a bare link with no relevance argument', { sourceRef: 'https://example.com/a' }],
    ['a relevance argument with no link', { relevance: 'Because it works.' }],
    ['not an object', 'https://example.com/a'],
  ])('refuses %s', (_label, input) => {
    expect(parseEvidenceRef(input)).toBeNull()
  })

  it('defaults an unreadable class to guidance, never to a post observation', () => {
    // The safe direction. `post_observation` is what the gate counts toward a
    // qualifying brief, so a typo must not manufacture one.
    const parsed = parseEvidenceRef({
      sourceRef: 'https://example.com/a',
      relevance: 'Why.',
      classification: 'a_post_i_definitely_saw',
    })

    expect(parsed?.classification).toBe('industry_guidance')
  })

  it('reads a class written with spaces or hyphens', () => {
    const parsed = parseEvidenceRef({
      sourceRef: 'https://example.com/a',
      relevance: 'Why.',
      classification: 'Post Observation',
    })

    expect(parsed?.classification).toBe('post_observation')
  })

  it('drops unparseable entries from a list rather than failing the list', () => {
    const parsed = parseEvidenceRefs([
      { sourceRef: 'https://example.com/a', relevance: 'Why.' },
      { sourceRef: 'https://example.com/b' },
      null,
    ])

    expect(parsed).toHaveLength(1)
    expect(parsed[0]?.sourceRef).toBe('https://example.com/a')
  })

  it('caps the list at six', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      sourceRef: `https://example.com/${index}`,
      relevance: 'Why.',
    }))

    expect(parseEvidenceRefs(many)).toHaveLength(6)
  })

  it('reads a non-array as no evidence', () => {
    expect(parseEvidenceRefs('https://example.com/a')).toEqual([])
  })
})

describe('creative direction', () => {
  const full = {
    targetSeconds: 32,
    pacing: 'One idea per beat.',
    captionStyle: 'Burned in, two lines.',
    brandTone: 'Calm.',
  }

  it('parses the four required fields', () => {
    expect(parseCreativeDirection(full)).toEqual({ ...full, bRoll: null })
  })

  it('rounds a fractional length rather than refusing it', () => {
    expect(parseCreativeDirection({ ...full, targetSeconds: 31.6 })?.targetSeconds).toBe(32)
  })

  it.each([
    ['too short to be a video', 3],
    ['longer than any short', 400],
    ['not a number', '30 seconds'],
    ['NaN', Number.NaN],
  ])('refuses a target length that is %s', (_label, targetSeconds) => {
    // Refused rather than clamped. A model that asked for a 3-second or
    // 7-minute "short" misunderstood the task, and quietly rewriting it to 30
    // would hide that.
    expect(parseCreativeDirection({ ...full, targetSeconds })).toBeNull()
  })

  it.each(['pacing', 'captionStyle', 'brandTone'])('refuses a brief with no %s', (field) => {
    expect(parseCreativeDirection({ ...full, [field]: '  ' })).toBeNull()
  })

  it('keeps a B-roll suggestion when one is given', () => {
    expect(parseCreativeDirection({ ...full, bRoll: 'Wide of the park' })?.bRoll).toBe(
      'Wide of the park',
    )
  })
})

describe('client facts', () => {
  it('parses references and a CTA', () => {
    expect(
      parseClientFacts({ factRefs: ['$150 per session'], cta: 'Ask about a session.' }),
    ).toEqual({ factRefs: ['$150 per session'], cta: 'Ask about a session.' })
  })

  it('refuses a brief with no CTA', () => {
    expect(parseClientFacts({ factRefs: ['$150 per session'] })).toBeNull()
  })

  it('keeps an empty reference list rather than refusing the component', () => {
    // Grounding is what empties this when a model cited facts we do not hold,
    // and such a brief must survive to be *reported* incomplete rather than
    // vanish as a parse failure.
    expect(parseClientFacts({ factRefs: [], cta: 'Ask.' })).toEqual({ factRefs: [], cta: 'Ask.' })
  })

  it('caps references at eight', () => {
    const many = Array.from({ length: 12 }, (_, index) => `fact ${index}`)

    expect(parseClientFacts({ factRefs: many, cta: 'Ask.' })?.factRefs).toHaveLength(8)
  })
})

describe('restrictions', () => {
  it('parses an avoid-list, consent and AI disclosure', () => {
    expect(
      parseRestrictions({
        avoid: ['prong collars'],
        consent: 'Own footage.',
        aiDisclosure: 'None.',
      }),
    ).toEqual({ avoid: ['prong collars'], consent: 'Own footage.', aiDisclosure: 'None.' })
  })

  it('treats an empty avoid-list as a real answer', () => {
    expect(parseRestrictions({ consent: 'Own footage.', aiDisclosure: 'None.' })?.avoid).toEqual([])
  })

  it.each(['consent', 'aiDisclosure'])('refuses a brief with no %s', (field) => {
    const base: Record<string, unknown> = { consent: 'Own footage.', aiDisclosure: 'None.' }
    base[field] = '  '

    expect(parseRestrictions(base)).toBeNull()
  })
})

describe('validation', () => {
  it('parses the four verdicts', () => {
    expect(
      parseValidation({
        completeness: 'passed',
        originality: 'passed',
        fact: 'failed',
        brand: 'passed',
      }),
    ).toEqual({
      completeness: 'passed',
      originality: 'passed',
      fact: 'failed',
      brand: 'passed',
      withheldReasons: [],
    })
  })

  it.each([
    ['absent', undefined],
    ['unreadable', 'probably fine'],
    ['a boolean', true],
    ['null', null],
  ])('reads a %s verdict as not-checked, never as passed', (_label, value) => {
    // D126: there is no fourth value meaning "probably fine", and the gate
    // fails `not-checked` with its own code.
    expect(parseValidation({ fact: value })?.fact).toBe('not-checked')
  })

  it('keeps the reasons an idea was withheld', () => {
    expect(
      parseValidation({ withheldReasons: ['the fact was not in the profile'] })?.withheldReasons,
    ).toEqual(['the fact was not in the profile'])
  })
})

describe('handoff', () => {
  it('parses a brief id and version', () => {
    expect(parseHandoff({ briefId: 'report-1:0', version: 2 })).toEqual({
      briefId: 'report-1:0',
      version: 2,
      approvalRef: null,
    })
  })

  it('defaults an absent version to the first', () => {
    expect(parseHandoff({ briefId: 'report-1:0' })?.version).toBe(1)
  })

  it('refuses a brief with no id', () => {
    expect(parseHandoff({ version: 1 })).toBeNull()
  })

  it.each([0, -3])('refuses version %s as a malformed identity', (version) => {
    expect(parseHandoff({ briefId: 'report-1:0', version })).toBeNull()
  })

  it('keeps an approval reference when one exists', () => {
    expect(parseHandoff({ briefId: 'r:0', approvalRef: 'approval-9' })?.approvalRef).toBe(
      'approval-9',
    )
  })
})

describe('the absent-components constant', () => {
  it('is all seven, all null', () => {
    expect(UNWRITTEN_BRIEF_COMPONENTS).toEqual({
      objective: null,
      evidence: null,
      creativeDirection: null,
      clientFacts: null,
      restrictions: null,
      validation: null,
      handoff: null,
    })
  })

  it('names exactly the seven components the original four fields do not cover', () => {
    // If §7.1 ever grows a component, this fails and names the gap rather than
    // letting a new component quietly default to "carried".
    expect(Object.keys(UNWRITTEN_BRIEF_COMPONENTS).sort()).toEqual([
      'clientFacts',
      'creativeDirection',
      'evidence',
      'handoff',
      'objective',
      'restrictions',
      'validation',
    ])
  })
})
