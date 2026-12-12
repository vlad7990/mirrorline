/**
 * The hook checks, in English.
 *
 * Upstream's own tests are Korean and are not ported; these are written
 * against the ported behaviour. What they aim at is the two ends of the
 * measurement upstream published: the thing it does well — catching a
 * greeting, a preamble, a line with nothing in it — and the thing it does not,
 * which is telling two decent hooks apart. The second is tested as a
 * *refusal*: the product-facing function must not hand anyone a number.
 */

import { describe, expect, test } from 'vitest'

import { hookWarnings, rankHooks, scoreHook } from './hook-score'

const STRONG = 'I lost $18,000 on one missing contract.'

describe('the five properties', () => {
  test('a concrete, short, high-stakes line scores well on all of them', () => {
    const { checks, dealbreakers } = scoreHook(STRONG)

    expect(dealbreakers).toEqual([])
    expect(checks.LENGTH.score).toBeGreaterThanOrEqual(70)
    expect(checks.SPECIFICITY.score).toBeGreaterThanOrEqual(70)
    expect(checks.STAKES.score).toBeGreaterThanOrEqual(70)
    expect(checks.FRONTLOAD.score).toBeGreaterThanOrEqual(70)
  })

  test('length: a line too long to say in a breath is marked down', () => {
    const long =
      'So today I wanted to talk to you about the seventeen different things that I have ' +
      'learned over the last several years about running a business properly'

    expect(scoreHook(long).checks.LENGTH.score).toBeLessThan(50)
  })

  test('specificity: nothing checkable scores near the floor', () => {
    const vague = scoreHook('This changed everything for my business.')

    expect(vague.checks.SPECIFICITY.score).toBeLessThan(30)
    expect(vague.checks.SPECIFICITY.detail).toContain('nothing checkable')
  })

  test('specificity: a spoken number counts, not just a digit', () => {
    // Upstream's reason for the spoken-number set: "twenty grand" is as
    // concrete as "$20,000", and counting digits alone missed it.
    expect(scoreHook('I lost twenty grand on one contract.').checks.SPECIFICITY.score)
      .toBeGreaterThan(scoreHook('I lost it all on one contract.').checks.SPECIFICITY.score)
  })

  test('stakes: a line with nothing at risk is marked down', () => {
    const flat = scoreHook('Here is how we run our weekly planning meeting.')

    expect(flat.checks.STAKES.score).toBeLessThanOrEqual(70)
  })

  test('frontload: a weak opener is penalised even when the payload arrives', () => {
    const weak = scoreHook('So basically I lost $18,000 on a contract.')
    const direct = scoreHook('I lost $18,000 on a contract.')

    expect(weak.checks.FRONTLOAD.score).toBeLessThan(direct.checks.FRONTLOAD.score)
    expect(weak.checks.FRONTLOAD.detail).toContain('weak opener')
  })

  test('address: speaking to the viewer beats speaking about nobody', () => {
    expect(scoreHook('You are losing money on this.').checks.ADDRESS.score).toBe(100)
    expect(scoreHook('Stop doing this.').checks.ADDRESS.score).toBe(90)
    expect(scoreHook('Businesses lose money on this.').checks.ADDRESS.score).toBe(35)
  })
})

describe('dealbreakers', () => {
  test('"stop scrolling" is called out by name', () => {
    expect(scoreHook('Stop scrolling, this one matters.').dealbreakers[0]).toContain(
      'Asking for attention proves you have not earned it',
    )
  })

  test('a video preamble is called out', () => {
    expect(scoreHook("In this video I'll show you how to fix it.").dealbreakers).not.toEqual([])
  })

  test('a greeting is called out', () => {
    expect(scoreHook('Hey guys, welcome back.').dealbreakers[0]).toContain('Greeting')
  })

  test('a hashtag or an emoji in the hook is called out', () => {
    expect(scoreHook('I lost $18,000 #business').dealbreakers.join(' ')).toContain('Hashtag')
    expect(scoreHook('I lost $18,000 🔥').dealbreakers.join(' ')).toContain('Emoji')
  })
})

describe('what the product is allowed to show', () => {
  test('hookWarnings returns sentences, never a number', () => {
    const notes = hookWarnings('Hey guys, welcome back to the channel.')

    expect(notes.length).toBeGreaterThan(0)
    for (const note of notes) {
      expect(typeof note.message).toBe('string')
      expect(note).not.toHaveProperty('score')
      expect(note).not.toHaveProperty('verdict')
      expect(note).not.toHaveProperty('prediction')
    }
  })

  test('a hook with nothing wrong produces no notes, which is not praise', () => {
    // An empty list means nothing stood out. It is deliberately not a pass:
    // the measurement cannot support one.
    expect(hookWarnings(STRONG)).toEqual([])
  })

  test('an empty string is not an error and not a warning', () => {
    expect(hookWarnings('   ')).toEqual([])
  })

  test('the notes name the property to fix', () => {
    const notes = hookWarnings('It really changed things for everyone involved.')

    expect(notes.map((note) => note.check)).toContain('SPECIFICITY')
  })
})

describe('ranking a batch', () => {
  test('puts the stronger hook first', () => {
    const ranked = rankHooks(['Hey guys, welcome back!', STRONG])

    expect(ranked[0]?.text).toBe(STRONG)
  })

  test('is stable, so a tie keeps the writer’s own order', () => {
    const same = ['I lost $18,000 on a contract.', 'I lost $18,000 on a contract.']
    const ranked = rankHooks([...same, 'Hey guys!'])

    expect(ranked.slice(0, 2).map((entry) => entry.text)).toEqual(same)
  })

  test('an empty batch is an empty ranking', () => {
    expect(rankHooks([])).toEqual([])
  })
})
