import 'server-only'

import { monthStartIso } from '@/lib/agents/ledger'
import { nextStep, pathToFirstPost, type PathStep } from '@/lib/calendar/pipeline'
import { readPipeline } from '@/lib/calendar/read-pipeline'
import { monthlyCapUsd } from '@/lib/copilot/spend'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { isVideoEnabled } from '@/lib/video/feature-flag'
import { readShellFacts } from '@/lib/workspace/read-shell'

import type { AgentKey, RunRow } from './roster'

export interface AgentsRead {
  /** This month's runs, newest first; null on a failed read. */
  readonly runs: readonly RunRow[] | null
  readonly monthUsd: number | null
  readonly capUsd: number
  readonly videoEnabled: boolean
  /** One sentence per agent about its latest real work, or none. */
  readonly lastWork: Partial<Record<AgentKey, string>>
  readonly waiting: {
    readonly ideas: number
    readonly toFilm: number
    readonly next: PathStep | null
  }
}

const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

export async function readAgents(now: Date = new Date()): Promise<AgentsRead> {
  const supabase = await createSupabaseServerClient()
  const month = monthStartIso(now)

  const [runs, report, drafts, gate, renders, pipeline, shell] = await Promise.all([
    supabase
      .from('agent_runs')
      .select('id, agent, status, usd, web_searches, reason, created_at')
      .gte('created_at', month)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('niche_reports')
      .select('niche, status, created_at')
      .order('created_at', { ascending: false })
      .limit(1),
    supabase.from('drafts').select('id', { count: 'exact', head: true }).gte('created_at', month),
    supabase.from('drafts').select('originality_outcome, status').gte('created_at', month),
    supabase.from('renders').select('id', { count: 'exact', head: true }).eq('status', 'ready'),
    readPipeline(),
    readShellFacts(),
  ])

  const runRows = runs.error
    ? null
    : ((runs.data ?? []) as Record<string, unknown>[]).map(
        (row): RunRow => ({
          id: String(row.id),
          agent: String(row.agent),
          status: row.status === 'failed' || row.status === 'refused' ? row.status : 'ok',
          usd: Number(row.usd) || 0,
          searches: Number(row.web_searches) || 0,
          reason: typeof row.reason === 'string' ? row.reason : null,
          created_at: String(row.created_at),
        }),
      )
  const monthUsd = runRows === null ? null : runRows.reduce((total, row) => total + row.usd, 0)

  const lastWork: Partial<Record<AgentKey, string>> = {}
  const latest = (report.data?.[0] ?? null) as { niche: string; status: string; created_at: string } | null
  if (!report.error && latest) {
    lastWork.trend_scout =
      latest.status === 'complete'
        ? `Finished the Niche Scan of “${latest.niche}” on ${DAY.format(new Date(latest.created_at))}.`
        : latest.status === 'failed'
          ? `The last Niche Scan, of “${latest.niche}”, did not finish.`
          : `Scanning “${latest.niche}” now.`
  }
  if (!drafts.error && (drafts.count ?? 0) > 0) {
    lastWork.remake_producer = `Wrote ${drafts.count} ${drafts.count === 1 ? 'idea' : 'ideas'} for you this month.`
  }
  if (!gate.error) {
    const rows = (gate.data ?? []) as { originality_outcome: string | null; status: string }[]
    const checked = rows.filter((row) => row.originality_outcome !== null).length
    const passed = rows.filter((row) => row.originality_outcome === 'passed').length
    if (checked > 0) {
      lastWork.compliance = `Checked ${checked} ${checked === 1 ? 'idea' : 'ideas'} this month; ${passed} passed the Originality Gate.`
    }
  }
  if (!renders.error && (renders.count ?? 0) > 0) {
    lastWork.multiplier = `Has ${renders.count} ${renders.count === 1 ? 'clip' : 'clips'} ready.`
  }

  const videoEnabled = isVideoEnabled()
  const path = pathToFirstPost(pipeline.counts, shell.connections?.connected ?? null, { videoEnabled })

  return {
    runs: runRows,
    monthUsd,
    capUsd: monthlyCapUsd(),
    videoEnabled,
    lastWork,
    waiting: { ideas: pipeline.counts.ideasWaiting, toFilm: pipeline.counts.readyToFilm, next: nextStep(path) },
  }
}
