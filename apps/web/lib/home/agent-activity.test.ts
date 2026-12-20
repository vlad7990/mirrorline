import { describe, expect, test } from 'vitest'

import { draftEvents, relativeTime, renderEvents, scanEvents, toFeedLines } from './agent-activity'

const NOW = new Date('2026-12-20T16:00:00Z')

describe('agent activity (D187)', () => {
  test('a scan, an idea, a refusal and an approval each read as what happened', () => {
    const events = [
      ...scanEvents([
        { id: 's', niche: 'ECU repair', status: 'complete', created_at: '2026-12-19T10:00:00Z' },
      ]),
      ...draftEvents([
        {
          id: 'a',
          title: 'Board repair reveal',
          status: 'approved',
          originality_outcome: 'passed',
          created_at: '2026-12-19T10:05:00Z',
          approved_at: '2026-12-20T15:00:00Z',
        },
        {
          id: 'b',
          title: 'Copied hook',
          status: 'blocked',
          originality_outcome: 'blocked',
          created_at: '2026-12-19T10:06:00Z',
          approved_at: null,
        },
      ]),
    ]
    const lines = toFeedLines(events, NOW, 10)
    expect(lines.map((line) => line.agentName)).toEqual([
      'You',
      'Compliance',
      'Remake Producer',
      'Trend Scout',
    ])
    expect(lines[0]?.message).toBe('Approved “Board repair reveal” to film')
    expect(lines[0]?.timeLabel).toBe('1 h ago')
  })

  test('a queued render is not news yet; a cut carries its verdict', () => {
    const events = renderEvents([
      { id: 'q', title: 'x', status: 'queued', verdict: null, created_at: '2026-12-20T15:00:00Z' },
      { id: 'r', title: 'Clip 1', status: 'ready', verdict: 'passed', created_at: '2026-12-20T15:00:00Z' },
    ])
    expect(events.map((event) => event.message)).toEqual(['Cut “Clip 1” · passed compliance'])
  })

  test('relative times', () => {
    expect(relativeTime('2026-12-20T15:59:30Z', NOW)).toBe('just now')
    expect(relativeTime('2026-12-20T15:30:00Z', NOW)).toBe('30 min ago')
    expect(relativeTime('2026-12-19T12:00:00Z', NOW)).toBe('yesterday')
    expect(relativeTime('2026-12-14T12:00:00Z', NOW)).toBe('Dec 14')
  })
})
