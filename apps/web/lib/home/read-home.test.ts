import { describe, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { clockLabel, episodeTitleFrom, liveTodayVideo } from './read-home'

const POST = {
  id: 'p1',
  cutId: 'r1',
  date: '2026-12-20',
  timeLabel: '9:00 am',
  time24: '09:00',
  platform: 'instagram' as const,
  platformLabel: 'Instagram',
  title: 'Why the ABS light lies',
  status: 'scheduled' as const,
  statusLabel: 'Scheduled',
  hasAiScenes: false,
  thumbnailColor: '#000',
}

describe('read-home helpers', () => {
  test('clockLabel', () => {
    expect(clockLabel(3134)).toBe('52:14')
    expect(clockLabel(3725)).toBe('1:02:05')
    expect(clockLabel(null)).toBeNull()
  })

  test('episodeTitleFrom drops the extension only', () => {
    expect(episodeTitleFrom('Episode 12 - ECU basics.mp4')).toBe('Episode 12 - ECU basics')
  })

  test('a real post never borrows a sample still', () => {
    const video = liveTodayVideo(POST, undefined, undefined)
    expect(video.posterSrc).toBeNull()
    expect(video.origin).toBe('clip')
  })

  test('a post with generated scenes is a remake', () => {
    expect(liveTodayVideo({ ...POST, hasAiScenes: true }, undefined, undefined).origin).toBe(
      'remake',
    )
  })
})
