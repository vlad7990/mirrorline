/**
 * The flow map (D217): the seven agents on a fixed pipeline, and the
 * handoffs that really happened on it.
 *
 * A pulse is drawn only for a handoff in the run log — one agent's run
 * followed by the next agent's on the same piece of work. An idle system
 * gives an empty list, and an empty list draws a still map.
 */

import type { AgentKey, RunRow } from './roster'

export type Department = 'research' | 'content' | 'gate' | 'growth'

export const DEPARTMENTS: readonly { readonly key: Department; readonly name: string; readonly agents: readonly AgentKey[] }[] = [
  { key: 'research', name: 'Research', agents: ['trend_scout'] },
  { key: 'content', name: 'Content', agents: ['remake_producer', 'multiplier'] },
  { key: 'gate', name: 'Quality gate', agents: ['compliance'] },
  { key: 'growth', name: 'Client & growth', agents: ['client_concierge', 'publisher', 'performance_analyst'] },
]

export interface Edge {
  readonly from: AgentKey
  readonly to: AgentKey
  /** What travels on it, in the client's words. */
  readonly carries: string
}

/**
 * Every connection on the map. Remake Producer → Compliance is drawn as well
 * as the route through Multiplier because it is how ideas travel today: an
 * idea is checked before anybody films it. Neither route skips the gate.
 */
export const EDGES: readonly Edge[] = [
  { from: 'trend_scout', to: 'remake_producer', carries: 'formats that work' },
  { from: 'remake_producer', to: 'multiplier', carries: 'an approved idea' },
  { from: 'remake_producer', to: 'compliance', carries: 'new ideas to check' },
  { from: 'multiplier', to: 'compliance', carries: 'cut clips to check' },
  { from: 'client_concierge', to: 'compliance', carries: 'your files' },
  { from: 'compliance', to: 'publisher', carries: 'approved work' },
  { from: 'publisher', to: 'performance_analyst', carries: 'results' },
  { from: 'performance_analyst', to: 'remake_producer', carries: 'lessons' },
]

/** True when some path reaches Publisher without passing Compliance. */
export function bypassesGate(edges: readonly Edge[]): boolean {
  const starts = new Set<AgentKey>(edges.map((edge) => edge.from).filter((key) => key !== 'compliance'))
  for (const start of starts) {
    const seen = new Set<AgentKey>([start])
    const queue: AgentKey[] = [start]
    while (queue.length > 0) {
      const at = queue.shift() as AgentKey
      for (const edge of edges) {
        if (edge.from !== at || edge.to === 'compliance' || seen.has(edge.to)) continue
        if (edge.to === 'publisher') return true
        seen.add(edge.to)
        queue.push(edge.to)
      }
    }
  }
  return false
}

const RUN_NODE: Record<string, AgentKey> = {
  trend_scout: 'trend_scout',
  remake_producer: 'remake_producer',
  compliance: 'compliance',
}

export interface Handoff {
  readonly id: string
  readonly from: AgentKey
  readonly to: AgentKey
  readonly at: string
  readonly carries: string
}

/** Runs closer than this belong to the same piece of work. */
const SAME_WORK_MS = 30 * 60 * 1000

function edgeOf(from: AgentKey, to: AgentKey): Edge | undefined {
  return EDGES.find((candidate) => candidate.from === from && candidate.to === to)
}

/**
 * Handoffs from the run log, oldest first. Failed or refused runs hand
 * nothing on.
 *
 * Two facts about how the agents log, checked against the repo:
 * - The Niche Scan calls the Remake Producer from inside itself and writes
 *   the Trend Scout's row when the whole scan ends, so the producer's row
 *   comes *first*. A Trend Scout run and a producer run within half an hour
 *   are one handoff, Scout → Producer, whichever row is older.
 * - Compliance writes no run row: the Originality Gate runs inside the
 *   producer's run, on every idea it keeps. A finished producer run is
 *   therefore also a handoff to Compliance, drawn right after it.
 */
export function handoffsFrom(runs: readonly RunRow[]): readonly Handoff[] {
  const done = runs
    .filter((row) => row.status === 'ok' && RUN_NODE[row.agent])
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  const scouts = done.filter((row) => row.agent === 'trend_scout')
  const producers = done.filter((row) => row.agent === 'remake_producer')
  const out: Handoff[] = []
  const used = new Set<string>()

  for (const producer of producers) {
    const scout = scouts.find(
      (row) => !used.has(row.id) && Math.abs(Date.parse(row.created_at) - Date.parse(producer.created_at)) <= SAME_WORK_MS,
    )
    const first = edgeOf('trend_scout', 'remake_producer') as Edge
    const gate = edgeOf('remake_producer', 'compliance') as Edge
    if (scout) {
      used.add(scout.id)
      out.push({ id: `${scout.id}>${producer.id}`, from: 'trend_scout', to: 'remake_producer', at: producer.created_at, carries: first.carries })
    }
    out.push({ id: `${producer.id}>gate`, from: 'remake_producer', to: 'compliance', at: producer.created_at, carries: gate.carries })
  }
  return out
}
