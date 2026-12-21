import { describe, expect, test } from 'vitest'

import { keyDatesBetween, keyDatesFor } from './key-dates'

function on(year: number, name: string): string | undefined {
  return keyDatesFor(year).find((day) => day.name === name)?.date
}

describe('key dates (D211)', () => {
  test('moving holidays land on the right days', () => {
    expect(on(2026, 'Thanksgiving')).toBe('2026-11-26')
    expect(on(2026, 'Black Friday')).toBe('2026-11-27')
    expect(on(2026, 'Cyber Monday')).toBe('2026-11-30')
    expect(on(2027, 'Memorial Day')).toBe('2027-05-31')
    expect(on(2027, 'Easter')).toBe('2027-03-28')
    expect(on(2027, 'Martin Luther King Jr. Day')).toBe('2027-01-18')
    expect(on(2027, 'Mother’s Day')).toBe('2027-05-09')
  })

  test('a range crosses the new year', () => {
    expect(keyDatesBetween('2026-12-21', '2027-01-03').map((day) => day.name)).toEqual([
      'Christmas Eve',
      'Christmas Day',
      'New Year’s Eve',
      'New Year’s Day',
    ])
  })
})
