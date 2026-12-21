import { describe, expect, test } from 'vitest'

import { filterRuns, monthFor, ROSTER, stateOf, type RunRow } from './roster'

const run = (id: string, agent: string, status: RunRow['status'], usd: number, at: string): RunRow => ({
  id,
  agent,
  status,
  usd,
  searches: 0,
  reason: null,
  created_at: at,
})

describe('agents roster (D216)', () => {
  test('seven agents, each with what it never does', () => {
    expect(ROSTER).toHaveLength(7)
    for (const agent of ROSTER) expect(agent.never.length).toBeGreaterThan(10)
  })

  test('only what runs today is called live', () => {
    expect(stateOf('trend_scout', { videoEnabled: false })).toBe('live')
    expect(stateOf('multiplier', { videoEnabled: false })).toBe('switched-off')
    expect(stateOf('multiplier', { videoEnabled: true })).toBe('live')
    expect(stateOf('publisher', { videoEnabled: true })).toBe('not-built')
  })

  test('a month is counted from the real run log', () => {
    const rows = [
      run('a', 'trend_scout', 'ok', 0.6, '2026-12-19T10:00:00Z'),
      run('b', 'remake_producer', 'ok', 0.05, '2026-12-19T10:03:00Z'),
      run('c', 'trend_scout', 'failed', 0.1, '2026-12-20T10:00:00Z'),
    ]
    const month = monthFor('trend_scout', rows)
    expect(month).toMatchObject({ runs: 2, failed: 1 })
    expect(month.usd).toBeCloseTo(0.7)
    expect(month.last?.id).toBe('c')
    expect(monthFor('publisher', rows).runs).toBe(0)
    expect(filterRuns(rows, 'trend_scout', 'ok').map((row) => row.id)).toEqual(['a'])
  })
})
