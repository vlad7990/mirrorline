/**
 * The three passes, in English.
 *
 * The line that matters most is the one between rewriting and reporting.
 * Invisible characters and slop words are swapped; **sentence shapes are
 * reported and never touched**, and a test says so, because the obvious
 * "improvement" is to start rewriting them.
 */

import { describe, expect, test } from 'vitest'

import { humanize, scanStructures } from './humanize'
import { INVISIBLE, LEXICAL, STRUCTURES, TYPOGRAPHIC } from './slop'

describe('the lexicon survived the port', () => {
  test('every table has entries', () => {
    expect(INVISIBLE.length).toBeGreaterThan(0)
    expect(TYPOGRAPHIC.length).toBeGreaterThan(0)
    expect(LEXICAL.length).toBeGreaterThan(0)
    expect(STRUCTURES.length).toBeGreaterThan(0)
  })

  test('every invisible rule has a real codepoint range', () => {
    for (const rule of INVISIBLE) {
      expect(rule.to).toBeGreaterThanOrEqual(rule.from)
      expect(rule.from).toBeGreaterThan(0)
    }
  })

  test('every structure pattern compiles, with no Python-only inline flag left', () => {
    // The port's one translation. Upstream writes `(?i)`, `(?im)` and `(?m)`;
    // JavaScript has no inline form, so the group is lifted into `flags`. A
    // pattern that still carried one would throw "Invalid group" at the first
    // caption that reached it, which is how this was found.
    for (const rule of STRUCTURES) {
      expect(rule.pattern).not.toMatch(/^\(\?[a-z]+\)/)
      expect(() => new RegExp(rule.pattern, rule.flags)).not.toThrow()
    }
  })

  test('the lifted flags are only ones JavaScript understands', () => {
    for (const rule of STRUCTURES) {
      expect(rule.flags).toMatch(/^[imsu]*$/)
    }
  })
})

describe('pass one, invisible characters', () => {
  test('deletes a zero-width space and reports it', () => {
    const result = humanize('hello​world')

    expect(result.text).toBe('helloworld')
    expect(result.invisible.length).toBeGreaterThan(0)
    expect(result.changed).toBe(true)
  })

  test('sweeps up a format character the named list does not cover', () => {
    // Any remaining Cf character is invisible by definition, so the named
    // list is followed by a sweep rather than trusted to be complete.
    const result = humanize('a⁠b')

    expect(result.text).not.toContain('⁠')
  })

  test('leaves ordinary text exactly alone', () => {
    const plain = 'A perfectly ordinary sentence about dogs.'

    expect(humanize(plain).text).toBe(plain)
    expect(humanize(plain).changed).toBe(false)
  })
})

describe('pass two, typography', () => {
  test('an em dash becomes a comma', () => {
    expect(humanize('I tried — and failed.').text).toBe('I tried, and failed.')
  })

  test('an en dash between numbers becomes a hyphen', () => {
    expect(humanize('It took 5–10 minutes.').text).toBe('It took 5-10 minutes.')
  })

  test('curly quotes become straight ones', () => {
    expect(humanize('“quoted”').text).toBe('"quoted"')
  })

  test('a comma is not inserted in front of existing punctuation', () => {
    expect(humanize('I tried —. Then stopped.').text).not.toContain(',.')
  })
})

describe('pass three, the slop lexicon', () => {
  test('a slop word is replaced and the hit is reported', () => {
    const entry = LEXICAL.find((rule) => rule.replace !== '' && /^[a-z]+$/.test(rule.find))
    expect(entry).toBeDefined()

    const result = humanize(`We ${entry?.find} this daily.`)

    expect(result.lexical.map((hit) => hit.name)).toContain(entry?.find)
  })

  test('capitalisation is preserved', () => {
    const entry = LEXICAL.find((rule) => rule.replace !== '' && /^[a-z]+$/.test(rule.find))
    const find = entry?.find ?? ''
    const sentenceCase = find.charAt(0).toUpperCase() + find.slice(1)

    const result = humanize(`${sentenceCase} is the word.`)
    const firstWord = result.text.split(' ')[0] ?? ''

    expect(firstWord.charAt(0)).toBe(firstWord.charAt(0).toUpperCase())
  })

  test('a URL is never edited, whatever it contains', () => {
    const url = 'https://example.com/delve-into-the-realm?x=1'
    const result = humanize(`Read ${url} today.`)

    expect(result.text).toContain(url)
  })
})

describe('structures are reported and never rewritten', () => {
  test('the "not just X, it\'s Y" shape is found', () => {
    const found = scanStructures("It's not just a tool, it's a whole philosophy.")

    expect(found.length).toBeGreaterThan(0)
    expect(found[0]?.fix.length).toBeGreaterThan(0)
  })

  test('finding a structure leaves the sentence untouched', () => {
    // The guarantee that separates this module from an editor. Upstream's
    // reasoning, kept: a sentence's shape needs judgement to change.
    const sentence = "It's not just a tool, it's a whole philosophy."
    const result = humanize(sentence)

    expect(result.structures.length).toBeGreaterThan(0)
    expect(result.text).toBe(sentence)
    expect(result.changed).toBe(false)
  })

  test('clean copy reports no structures', () => {
    expect(scanStructures('We fix car modules in Hollywood.')).toEqual([])
  })
})

describe('the whole thing', () => {
  test('reports every pass separately, so a reader can see what was done', () => {
    const result = humanize('We​ tried — and it was a game changer.')

    expect(result).toHaveProperty('invisible')
    expect(result).toHaveProperty('typographic')
    expect(result).toHaveProperty('lexical')
    expect(result).toHaveProperty('structures')
  })

  test('empty input is empty output, not a crash', () => {
    expect(humanize('').text).toBe('')
    expect(humanize('').changed).toBe(false)
  })
})
