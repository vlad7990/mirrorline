import { describe, expect, test } from 'vitest'

import { toReviewPost } from './review-posts'

describe('toReviewPost', () => {
  test('prints the stored day, not the day before', () => {
    expect(
      toReviewPost({
        id: 'a',
        platform: 'youtube',
        title: 'Board repair reveal',
        scheduled_date: '2026-12-21',
        scheduled_time24: '14:15',
      }),
    ).toEqual({
      id: 'a',
      title: 'Board repair reveal',
      platformLabel: 'YouTube Shorts',
      whenLabel: 'Mon 21 Dec · 14:15',
    })
  })

  test('a malformed date falls back to the time alone', () => {
    expect(
      toReviewPost({
        id: 'b',
        platform: 'tiktok',
        title: 'x',
        scheduled_date: 'soon',
        scheduled_time24: '09:00',
      }).whenLabel,
    ).toBe('09:00')
  })
})
