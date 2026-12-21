import { describe, expect, test } from 'vitest'

import { MAX_PHRASE, parseKit } from '../brand-kit/kit'
import { draftJson, parseDraft } from './draft'

const TAGLINE = 'The intelligence inside the vehicle. Restored.'

describe('parseDraft', () => {
  test('a brand phrase is kept whole, through storage and the applied kit', () => {
    const draft = parseDraft({ wordsAlways: [TAGLINE], neverWords: ['anti-theft or immobilizer circumvention of any kind'] })
    expect(draft?.kit.wordsAlways).toEqual([TAGLINE])
    expect(draft?.neverWords).toEqual(['anti-theft or immobilizer circumvention of any kind'])
    expect(parseDraft(draftJson(draft!))).toEqual(draft)
    expect(parseKit({ words_always: draft?.kit.wordsAlways }).wordsAlways).toEqual([TAGLINE])
  })

  test('a phrase over the limit is left out, never cut', () => {
    expect(parseDraft({ wordsAlways: ['ECU', 'x'.repeat(MAX_PHRASE + 1)] })?.kit.wordsAlways).toEqual(['ECU'])
  })

  test('a long note ends at a word, and reading it twice changes nothing', () => {
    const draft = parseDraft({ couldNotDecide: ['colour codes, '.repeat(40)] })
    const line = draft?.couldNotDecide[0] ?? ''
    expect(line.length).toBeLessThanOrEqual(300)
    expect(line).toMatch(/(colour|codes)…$/)
    expect(parseDraft(draftJson(draft!))?.couldNotDecide).toEqual([line])
  })
})
