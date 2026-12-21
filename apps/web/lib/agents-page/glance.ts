/**
 * The month at a glance and the grouped log (D218), from the run log alone.
 *
 * - `dailyRuns`: runs per day of the month so far, in the workspace's zone,
 *   split by outcome — the strip under the glance tiles.
 * - `sessions`: runs grouped into pieces of work (runs less than half an hour
 *   apart), so a scan that wrote 12 rows reads as one line, "Niche Scan:
 *   Trend Scout → Remake Producer → Compliance ×9", with the rows inside it.
 */

import { AGENT_LABEL, type RunRow } from './roster'

export interface DayRuns {
  /** YYYY-MM-DD in the workspace's zone. */
  readonly date: string
  readonly day: number
  readonly ok: number
  readonly failed: number
}

function localDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

export function dailyRuns(runs: readonly RunRow[], now: Date, timeZone: string): readonly DayRuns[] {
  const today = localDate(now.toISOString(), timeZone)
  const [year, month, day] = today.split('-').map(Number) as [number, number, number]
  const out: DayRuns[] = []
  for (let d = 1; d <= day; d += 1) {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const mine = runs.filter((row) => localDate(row.created_at, timeZone) === date)
    out.push({
      date,
      day: d,
      ok: mine.filter((row) => row.status === 'ok').length,
      failed: mine.filter((row) => row.status !== 'ok').length,
    })
  }
  return out
}

export interface Session {
  readonly id: string
  readonly startedAt: string
  readonly endedAt: string
  /** What the work was, in the client's words. */
  readonly title: string
  /** "Trend Scout → Remake Producer → Compliance ×9" */
  readonly chain: string
  readonly usd: number
  readonly failed: number
  readonly rows: readonly RunRow[]
}

const GAP_MS = 30 * 60 * 1000

function titleFor(agents: ReadonlySet<string>): string {
  if (agents.has('trend_scout')) return 'Niche Scan'
  if (agents.has('remake_producer')) return 'New video ideas'
  if (agents.has('brand_builder')) return 'Brand kit draft'
  if (agents.has('copilot')) return 'Questions for Milo'
  if (agents.has('compliance')) return 'Checks on your ideas'
  return 'Agent work'
}

const ORDER = ['trend_scout', 'remake_producer', 'compliance', 'brand_builder', 'copilot']

/** Newest session first; rows inside oldest first. */
export function sessions(runs: readonly RunRow[]): readonly Session[] {
  const sorted = [...runs].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const groups: RunRow[][] = []
  for (const row of sorted) {
    const last = groups[groups.length - 1]
    const previous = last?.[last.length - 1]
    if (last && previous && Date.parse(row.created_at) - Date.parse(previous.created_at) <= GAP_MS) last.push(row)
    else groups.push([row])
  }
  return groups
    .map((rows): Session => {
      const agents = new Set(rows.map((row) => row.agent))
      const chain = ORDER.filter((agent) => agents.has(agent))
        .concat([...agents].filter((agent) => !ORDER.includes(agent)))
        .map((agent) => {
          const count = rows.filter((row) => row.agent === agent).length
          return `${AGENT_LABEL[agent] ?? 'An agent'}${count > 1 ? ` ×${count}` : ''}`
        })
        .join(' → ')
      return {
        id: rows[0]?.id ?? 'empty',
        startedAt: rows[0]?.created_at ?? '',
        endedAt: rows[rows.length - 1]?.created_at ?? '',
        title: titleFor(agents),
        chain,
        usd: rows.reduce((total, row) => total + row.usd, 0),
        failed: rows.filter((row) => row.status !== 'ok').length,
        rows,
      }
    })
    .reverse()
}
