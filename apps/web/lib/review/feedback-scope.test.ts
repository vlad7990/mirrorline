import { describe, expect, test } from 'vitest'

import { normalizeNiche, sameNicheReportIds } from './feedback-scope'

describe('feedback scope (D191)', () => {
  test('keeps reports in the newest report’s niche only', () => {
    expect(
      sameNicheReportIds([
        { id: 'spik-2', niche: 'ECU repair in South Florida' },
        { id: 'spik-1', niche: 'ECU  repair in south florida.' },
        { id: 'dogs', niche: 'independent dog trainers' },
      ]),
    ).toEqual(['spik-2', 'spik-1'])
  })

  test('no reports, no scope', () => {
    expect(sameNicheReportIds([])).toEqual([])
    expect(normalizeNiche(' Wedding-Photographers! ')).toBe('wedding photographers')
  })
})
