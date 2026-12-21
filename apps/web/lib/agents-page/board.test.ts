import { describe, expect, test } from 'vitest'

import { deriveBoard, FORBIDDEN_WORDS, headerSummary, runLine, type BoardInputs } from './board'
import { ROSTER, type AgentKey, type RunRow } from './roster'

const run = (agent: string, status: RunRow['status'], at: string, extra: Partial<RunRow> = {}): RunRow => ({
  id: `${agent}-${at}`,
  agent,
  status,
  usd: 0.01,
  searches: 0,
  reason: null,
  created_at: at,
  ...extra,
})

const LIVE = new Set<AgentKey>(['trend_scout', 'remake_producer', 'compliance', 'performance_analyst'])

function boards(inputs: BoardInputs) {
  return ROSTER.map((agent) => deriveBoard(agent.key, inputs))
}

describe('agent board derivation (D217)', () => {
  test("SPIK today: Compliance waits only while ideas wait; the rest idle or not running", () => {
    const inputs: BoardInputs = {
      running: LIVE,
      jobs: [{ kind: 'niche-scan', status: 'complete', createdAt: '2026-12-19T22:00:00Z', subject: 'ECU repair', steps: null }],
      waiting: [{ id: 'd1', title: 'The Cluster'}],
      runs: [
        run('trend_scout', 'ok', '2026-12-19T22:03:00Z', { searches: 26, reason: 'model claude-sonnet' }),
        run('remake_producer', 'ok', '2026-12-19T22:04:00Z'),
        run('compliance', 'ok', '2026-12-19T22:05:00Z'),
      ],
    }
    const all = boards(inputs)
    const state = (key: AgentKey) => all.find((board) => board.key === key)?.state
    expect(state('compliance')).toBe('waiting')
    expect(state('trend_scout')).toBe('idle')
    expect(state('publisher')).toBe('not-running')
    expect(headerSummary(all).line).toBe('7 agents · 1 waiting on you · 3 idle · 3 not running yet')
    // Header counts are the grid's states, by construction.
    const counts = headerSummary(all).counts
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(7)
  })

  test('a running scan is working; with no step signal the bar is indeterminate, never a percentage', () => {
    const board = deriveBoard('trend_scout', {
      running: LIVE,
      jobs: [{ kind: 'niche-scan', status: 'running', createdAt: '2026-12-21T10:00:00Z', subject: 'ECU repair', steps: null }],
      waiting: [],
      runs: [],
    })
    expect(board).toMatchObject({ state: 'working', indeterminate: true, steps: null })
    expect(board.activity).toBe('Researching “ECU repair” now')
  })

  test('a failed job outranks everything', () => {
    const board = deriveBoard('trend_scout', {
      running: LIVE,
      jobs: [{ kind: 'niche-scan', status: 'failed', createdAt: '2026-12-21T10:00:00Z', subject: 'ECU repair', steps: null }],
      waiting: [],
      runs: [],
    })
    expect(board.state).toBe('attention')
  })

  test('no rendered line carries a model name, an id or internal words', () => {
    const lines = [
      runLine(run('trend_scout', 'ok', 'x', { searches: 3, reason: 'claude-sonnet-4 projected $0.31' })),
      runLine(run('copilot', 'refused', 'x', { reason: 'month at $20 of $20 cap' })),
      runLine(run('remake_producer', 'failed', 'x', { reason: 'worker 1b2c3d4e-0000-0000 crashed' })),
    ]
    for (const line of lines) for (const word of FORBIDDEN_WORDS) expect(line).not.toMatch(word)
    expect(lines[1]).toBe('Held back: the monthly cap was reached')
  })
})
