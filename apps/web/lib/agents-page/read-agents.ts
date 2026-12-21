import 'server-only'

import { monthStartIso } from '@/lib/agents/ledger'
import { nextStep, pathToFirstPost, type PathStep } from '@/lib/calendar/pipeline'
import { readPipeline } from '@/lib/calendar/read-pipeline'
import { monthlyCapUsd } from '@/lib/copilot/spend'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { isVideoEnabled } from '@/lib/video/feature-flag'
import { readShellFacts } from '@/lib/workspace/read-shell'

import { readDraftsNeedingReview } from '@/lib/drafts/read-drafts'
import { reportTimeZone } from '@/lib/workspace/timezone'

import type { JobSignal } from './board'
import type { AgentKey, RunRow } from './roster'

/** An idea waiting on the client, with the checks it passed, in words. Oldest first. */
export interface WaitingIdea {
  readonly id: string
  readonly title: string
  readonly checks: readonly string[]
}

export interface AgentsRead {
  /** This month's runs, newest first; null on a failed read. */
  readonly runs: readonly RunRow[] | null
  readonly monthUsd: number | null
  readonly capUsd: number
  readonly videoEnabled: boolean
  /** One sentence per agent about its latest real work, or none. */
  readonly lastWork: Partial<Record<AgentKey, string>>
  readonly jobs: readonly JobSignal[]
  /** This month's ideas: written, checked by the gate, passed. Null on a failed read. */
  readonly ideas: { readonly written: number; readonly checked: number; readonly passed: number } | null
  /** Ideas that passed every check, oldest first; null on a failed read. */
  readonly waitingIdeas: readonly WaitingIdea[] | null
  readonly timeZone: string
  readonly workspaceName: string
  /** When this read happened, for the stale line. */
  readonly readAt: string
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

  const [runs, report, drafts, gate, renders, pipeline, shell, jobs, waitingDrafts, workspace] = await Promise.all([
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
    supabase.from('jobs').select('kind, status, created_at').order('created_at', { ascending: false }).limit(20),
    readDraftsNeedingReview().catch(() => null),
    supabase.from('workspaces').select('timezone').order('created_at').limit(1).maybeSingle(),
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

  const gateRows = gate.error ? null : ((gate.data ?? []) as { originality_outcome: string | null }[])
  const ideas =
    drafts.error || gateRows === null
      ? null
      : {
          written: drafts.count ?? 0,
          checked: gateRows.filter((row) => row.originality_outcome !== null).length,
          passed: gateRows.filter((row) => row.originality_outcome === 'passed').length,
        }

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

  const niche = !report.error && latest ? latest.niche : null
  const jobSignals: JobSignal[] = jobs.error
    ? []
    : ((jobs.data ?? []) as Record<string, unknown>[])
        .filter((row) => row.kind === 'niche-scan' || row.kind === 'render-cuts')
        .map((row) => ({
          kind: row.kind as JobSignal['kind'],
          status: (['queued', 'running', 'complete', 'failed'].includes(String(row.status)) ? row.status : 'complete') as JobSignal['status'],
          createdAt: String(row.created_at),
          subject: row.kind === 'niche-scan' ? niche : null,
          // No job writes a step count today, so none is claimed.
          steps: null,
        }))

  const waitingIdeas =
    waitingDrafts === null
      ? null
      : waitingDrafts
          .filter((draft) => draft.originality?.outcome === 'passed')
          .map((draft) => {
            const verdict = draft.originality
            const checks: string[] = []
            if (verdict) {
              checks.push(`Original wording: ${Math.round(verdict.similarity)}% overlap with the closest source, limit ${verdict.limit}%`)
              checks.push(`Longest shared phrase: ${verdict.longestPhrase.words} words, limit ${verdict.phraseWordLimit}`)
            }
            checks.push('Facts and claims checked against your profile')
            checks.push('Format only — no one else’s script, footage or voice')
            return { id: draft.id, title: draft.title, checks }
          })

  return {
    ideas,
    jobs: jobSignals,
    waitingIdeas,
    timeZone: reportTimeZone(typeof workspace.data?.timezone === 'string' ? workspace.data.timezone : null),
    workspaceName: shell.workspaceName,
    readAt: now.toISOString(),
    runs: runRows,
    monthUsd,
    capUsd: monthlyCapUsd(),
    videoEnabled,
    lastWork,
    waiting: { ideas: pipeline.counts.ideasWaiting, toFilm: pipeline.counts.readyToFilm, next: nextStep(path) },
  }
}
