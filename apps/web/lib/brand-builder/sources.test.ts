import { strToU8, zipSync } from 'fflate'
import { describe, expect, test } from 'vitest'

import { officeText } from './extract'
import { answersBrief, parseAnswers } from './questionnaire'
import { checkFile, isSocial, normaliseUrl, searchableDomains, type BrandSource } from './sources'

const source = (kind: BrandSource['kind'], url: string): BrandSource => ({ id: url, kind, label: url, url, addedAt: '' })

describe('brand builder sources (D219)', () => {
  test('social profiles are recorded, never searched; local addresses are refused', () => {
    expect(isSocial(normaliseUrl('instagram.com/spikauto') as URL)).toBe(true)
    expect(normaliseUrl('http://localhost:3000')).toBeNull()
    expect(
      searchableDomains([
        source('link', 'https://www.spikauto.com/about'),
        source('link', 'https://www.instagram.com/spikauto'),
        source('reference-link', 'stripe.com'),
      ]),
    ).toEqual(['spikauto.com', 'stripe.com'])
  })

  test('files: the right types and sizes only', () => {
    expect(checkFile({ type: 'application/pdf', size: 10, name: 'a.pdf' })).toMatchObject({ ok: true, extension: 'pdf' })
    expect(checkFile({ type: '', size: 10, name: 'Deck.PPTX' })).toMatchObject({ ok: true, extension: 'pptx' })
    expect(checkFile({ type: 'video/mp4', size: 10, name: 'a.mp4' }).ok).toBe(false)
    expect(checkFile({ type: 'image/png', size: 11 * 1024 * 1024, name: 'a.png' }).ok).toBe(false)
  })

  test('reads the words out of a deck', () => {
    const deck = zipSync({
      'ppt/slides/slide2.xml': strToU8('<p:sld><a:p><a:r><a:t>Second &amp; last</a:t></a:r></a:p></p:sld>'),
      'ppt/slides/slide1.xml': strToU8('<p:sld><a:p><a:r><a:t>SPIK</a:t></a:r><a:r><a:t> ECU repair</a:t></a:r></a:p></p:sld>'),
    })
    expect(officeText(deck, 'pptx')).toBe('[Slide 1]\nSPIK ECU repair\n\n[Slide 2]\nSecond & last')
  })

  test('questionnaire answers are kept to known questions and read as words', () => {
    const answers = parseAnswers({ formal: 20, adjectives: ['Precise', 'Nope', 'Fast'], hack: 'x', oneLine: ' ECU repair ' })
    expect(answers).toEqual({ formal: 20, adjectives: ['Precise', 'Fast'], oneLine: 'ECU repair' })
    expect(answersBrief(answers)).toContain('Tone: leans Casual')
  })
})
