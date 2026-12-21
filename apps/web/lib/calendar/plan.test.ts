import { describe, expect, test } from 'vitest'

import { planFromPatterns, plannedWeekdays } from './plan'

describe('posting plan (D211)', () => {
  test("SPIK's own Niche Scan sentence becomes a plan of three a week", () => {
    const plan = planFromPatterns([
      { text: 'Module-repair shop accounts post irregularly', basis: 'posts' },
      {
        text: 'Post 3 to 5 short videos per week filmed on a phone between jobs rather than polished monthly videos',
        basis: 'guidance',
      },
    ])
    expect(plan).toMatchObject({ perWeek: 3, rangeLabel: '3 to 5', isGuidance: true })
  })

  test('words and single numbers count; nothing weekly means no plan', () => {
    expect(planFromPatterns([{ text: 'Aim for four reels a week.', basis: 'posts' }])?.perWeek).toBe(4)
    expect(planFromPatterns([{ text: 'Post daily at lunch.', basis: 'guidance' }])).toBeNull()
  })

  test('slots spread through the week', () => {
    expect(plannedWeekdays(3)).toEqual([1, 3, 5])
    expect(plannedWeekdays(1)).toEqual([3])
    expect(plannedWeekdays(7)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
})
