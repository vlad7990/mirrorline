import { describe, expect, test } from 'vitest'

import { EMPTY_PROFILE } from '../workspace/client-profile'

import { EMPTY_KIT, kitHealth, parseKit, contrast, readableOn } from './kit'

describe('brand kit (D219)', () => {
  test('an empty kit is empty — no fallback to anyone else’s colours', () => {
    expect(parseKit(null)).toEqual(EMPTY_KIT)
    const health = kitHealth({ kit: EMPTY_KIT, profile: EMPTY_PROFILE, hasLogo: false })
    expect(health.percent).toBe(0)
  })

  test('parses defensively: bad hex and unknown styles are dropped', () => {
    const kit = parseKit({
      colors: [{ name: 'Teal', hex: '#12545a', role: 'primary' }, { hex: 'red' }],
      caption_style: 'comic-sans',
      words_always: ['ECU', '', 'tuning'],
    })
    expect(kit.colors).toEqual([{ name: 'Teal', hex: '#12545A', role: 'primary' }])
    expect(kit.captionStyle).toBeNull()
    expect(kit.wordsAlways).toEqual(['ECU', 'tuning'])
  })

  test('health counts what is real', () => {
    const health = kitHealth({
      kit: { ...EMPTY_KIT, captionStyle: 'clean-minimal' },
      profile: { ...EMPTY_PROFILE, brandName: 'SPIK' },
      hasLogo: true,
    })
    expect(health.percent).toBe(30)
  })
})

describe('readableOn', () => {
  test('keeps the wanted colour when it can be read, and never leaves text that cannot', () => {
    expect(readableOn('#14171C', '#FFFFFF')).toBe('#FFFFFF')
    expect(readableOn('#1F8A8C', '#FFFFFF')).toBe('#000000')
    for (const hex of ['#FFFFFF', '#FFE600', '#808080', '#757575', '#1F8A8C', '#E8A33D', '#000000']) {
      expect(contrast(hex, readableOn(hex, '#FFFFFF'))).toBeGreaterThanOrEqual(4.5)
    }
  })
})
