import { describe, expect, test } from 'vitest'

import { dailyRuns, sessions } from './glance'
import type { RunRow } from './roster'

const run = (id: string, agent: string, at: string, status: RunRow['status'] = 'ok'): RunRow => ({
  id,
  agent,
  status,
  usd: 0.01,
  searches: 0,
  reason: null,
  created_at: at,
})

describe('agents glance (D218)', () => {
  const rows = [
    run('a', 'remake_producer', '2026-12-19T23:19:00Z'),
    run('b', 'trend_scout', '2026-12-19T23:19:30Z'),
    run('c', 'compliance', '2026-12-19T23:20:00Z'),
    run('d', 'compliance', '2026-12-19T23:21:00Z'),
    run('e', 'compliance', '2026-12-20T03:53:00Z', 'failed'),
  ]

  test('a scan with many rows reads as one piece of work', () => {
    const list = sessions(rows)
    expect(list).toHaveLength(2)
    expect(list[1]).toMatchObject({ title: 'Niche Scan', chain: 'Trend Scout → Remake Producer → Compliance ×2' })
    expect(list[0]).toMatchObject({ title: 'Checks on your ideas', failed: 1 })
  })

  test('days are counted in the workspace zone', () => {
    const days = dailyRuns(rows, new Date('2026-12-21T16:00:00Z'), 'America/New_York')
    expect(days).toHaveLength(21)
    // 03:53 UTC on the 20th is 10:53 PM on the 19th in New York.
    expect(days[18]).toMatchObject({ day: 19, ok: 4, failed: 1 })
    expect(days[19]).toMatchObject({ day: 20, ok: 0, failed: 0 })
  })
})
