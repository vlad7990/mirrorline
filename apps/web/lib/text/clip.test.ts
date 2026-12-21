import { describe, expect, test } from 'vitest'

import { clipText, repairCut } from './clip'

describe('clipText (D210)', () => {
  test('short text is untouched, long text ends on a whole word', () => {
    expect(clipText('Says always.', 40)).toBe('Says always.')
    expect(clipText('one two three four five six seven', 16)).toBe('one two three…')
  })
})

describe('repairCut (D210)', () => {
  test('a field cut at its cap loses the broken word and says so', () => {
    const cut = `${'word '.repeat(34)}care, since SPI`
    expect(cut.length).toBe(185)
    expect(repairCut(cut, 185).endsWith('care, since…')).toBe(true)
  })

  test('a finished sentence, or a short one, is left alone', () => {
    expect(repairCut('Fits well.', 10)).toBe('Fits well.')
    expect(repairCut('Fits well', 240)).toBe('Fits well')
  })
})
