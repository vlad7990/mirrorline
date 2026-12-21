import { describe, expect, test } from 'vitest'

import { bypassesGate, EDGES, handoffsFrom } from './flow'
import type { RunRow } from './roster'

const run = (id: string, agent: string, at: string, status: RunRow['status'] = 'ok'): RunRow => ({
  id,
  agent,
  status,
  usd: 0,
  searches: 0,
  reason: null,
  created_at: at,
})

describe('flow map (D217)', () => {
  test('no path reaches Publisher except through Compliance', () => {
    expect(bypassesGate(EDGES)).toBe(false)
    expect(bypassesGate([...EDGES, { from: 'multiplier', to: 'publisher', carries: 'x' }])).toBe(true)
  })

  test('a scan hands on in order; an idle log gives no pulses', () => {
    const events = handoffsFrom([
      run('c', 'compliance', '2026-12-19T22:05:00Z'),
      run('a', 'trend_scout', '2026-12-19T22:00:00Z'),
      run('b', 'remake_producer', '2026-12-19T22:03:00Z'),
    ])
    expect(events.map((event) => `${event.from}>${event.to}`)).toEqual([
      'trend_scout>remake_producer',
      'remake_producer>compliance',
    ])
    expect(handoffsFrom([])).toEqual([])
  })

  test('a failed run or a long gap hands nothing on', () => {
    expect(
      handoffsFrom([run('a', 'trend_scout', '2026-12-19T22:00:00Z', 'failed'), run('b', 'remake_producer', '2026-12-19T22:03:00Z')]),
    ).toEqual([])
    expect(
      handoffsFrom([run('a', 'trend_scout', '2026-12-19T20:00:00Z'), run('b', 'remake_producer', '2026-12-19T22:03:00Z')]),
    ).toEqual([])
  })
})
