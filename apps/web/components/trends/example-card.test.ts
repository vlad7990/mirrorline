import { describe, expect, test } from 'vitest'

import { isStatedHook, shortSourceNote } from './example-card'

describe('example cards (D181)', () => {
  test('hide the scan’s placeholders for a hook it could not read', () => {
    expect(isStatedHook('unstated')).toBe(false)
    expect(isStatedHook(' Unknown ')).toBe(false)
    expect(isStatedHook('')).toBe(false)
    expect(isStatedHook(null)).toBe(false)
    expect(isStatedHook('question')).toBe(true)
  })

  test('shorten a source note to how it was found', () => {
    expect(
      shortSourceNote(
        "Found via TikTok search 'ECU repair tiktok board level'; no view/length numbers shown on the page.",
      ),
    ).toBe('Found via TikTok search')
    expect(shortSourceNote('Sample data — not a real source')).toBe(
      'Sample data — not a real source',
    )
  })
})
