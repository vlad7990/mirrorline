import { describe, expect, test } from 'vitest'

import { monthAt, monthGrid } from './month'

describe('month grid (D211)', () => {
  test('December 2026 starts on a Tuesday and fills five Monday-first weeks', () => {
    const weeks = monthGrid(2026, 12)
    expect(weeks).toHaveLength(5)
    expect(weeks[0]?.[0]).toMatchObject({ date: '2026-11-30', inMonth: false })
    expect(weeks[0]?.[1]).toMatchObject({ date: '2026-12-01', inMonth: true })
    expect(weeks[4]?.[6]).toMatchObject({ date: '2027-01-03', inMonth: false })
  })

  test('walking months crosses years', () => {
    expect(monthAt('2026-12-20', 1)).toEqual({ year: 2027, month: 1 })
    expect(monthAt('2026-01-05', -1)).toEqual({ year: 2025, month: 12 })
  })
})
