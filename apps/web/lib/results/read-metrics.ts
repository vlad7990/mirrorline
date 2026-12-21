import 'server-only'

import { monthStartIso } from '@/lib/agents/ledger'
import { monthlyCapUsd } from '@/lib/copilot/spend'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'

import {
  periods,
  type Counted,
  type OperationsCounts,
  type ProductionCounts,
  type QualityCounts,
  type RangeDays,
} from './metrics'

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>
type Window = { readonly from: string; readonly to: string }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Narrow = (query: any) => any

/** One count in a window, or null on a failed read. RLS scopes the rows. */
async function count(
  supabase: Client,
  table: string,
  column: string,
  window: Window,
  narrow: Narrow = (query) => query,
): Promise<number | null> {
  const { count: total, error } = await narrow(
    supabase.from(table).select('id', { count: 'exact', head: true }),
  )
    .gte(column, window.from)
    .lt(column, window.to)
  return error ? null : (total ?? 0)
}

async function both(
  supabase: Client,
  windows: ReturnType<typeof periods>,
  table: string,
  column: string,
  narrow?: Narrow,
): Promise<Counted | null> {
  const [current, previous] = await Promise.all([
    count(supabase, table, column, windows.current, narrow),
    count(supabase, table, column, windows.previous, narrow),
  ])
  return current === null || previous === null ? null : { current, previous }
}

/** Refused by an agent: rejected or blocked, and not a client's own decline. */
async function heldBackIn(supabase: Client, window: Window): Promise<number | null> {
  const { data, error } = await supabase
    .from('drafts')
    .select('id')
    .in('status', ['rejected', 'blocked'])
    .gte('created_at', window.from)
    .lt('created_at', window.to)
  if (error) return null
  const ids = ((data ?? []) as { id: string }[]).map((row) => row.id)
  if (ids.length === 0) return 0
  const declined = await supabase.from('draft_feedback').select('draft_id').in('draft_id', ids)
  if (declined.error) return null
  return ids.length - (declined.data ?? []).length
}

export interface ResultsMetrics {
  readonly production: ProductionCounts
  readonly quality: QualityCounts
  readonly operations: OperationsCounts
}

export async function readResultsMetrics(days: RangeDays, now: Date = new Date()): Promise<ResultsMetrics> {
  const supabase = await createSupabaseServerClient()
  const windows = periods(now, days)

  const [
    ideasWritten,
    ideasApproved,
    footageUploaded,
    clipsMade,
    postsPublished,
    gateChecked,
    gatePassed,
    heldNow,
    heldBefore,
    declinedByYou,
    scans,
    failedRuns,
    month,
  ] = await Promise.all([
    both(supabase, windows, 'drafts', 'created_at'),
    both(supabase, windows, 'drafts', 'approved_at'),
    both(supabase, windows, 'video_assets', 'created_at'),
    both(supabase, windows, 'renders', 'created_at', (q) => q.eq('status', 'ready')),
    both(supabase, windows, 'scheduled_posts', 'created_at', (q) =>
      q.in('status', ['published', 'published-private']),
    ),
    both(supabase, windows, 'drafts', 'created_at', (q) => q.not('originality_outcome', 'is', null)),
    both(supabase, windows, 'drafts', 'created_at', (q) => q.eq('originality_outcome', 'passed')),
    heldBackIn(supabase, windows.current),
    heldBackIn(supabase, windows.previous),
    both(supabase, windows, 'draft_feedback', 'created_at'),
    both(supabase, windows, 'niche_reports', 'created_at'),
    both(supabase, windows, 'agent_runs', 'created_at', (q) => q.eq('status', 'failed')),
    supabase.from('agent_runs').select('usd').gte('created_at', monthStartIso(now)),
  ])

  const monthUsd = month.error
    ? null
    : ((month.data ?? []) as { usd: unknown }[]).reduce((total, row) => {
        const value = Number(row.usd)
        return total + (Number.isFinite(value) ? value : 0)
      }, 0)

  return {
    production: { ideasWritten, ideasApproved, footageUploaded, clipsMade, postsPublished },
    quality: {
      gateChecked,
      gatePassed,
      heldBack: heldNow === null || heldBefore === null ? null : { current: heldNow, previous: heldBefore },
      declinedByYou,
    },
    operations: { monthUsd, capUsd: monthlyCapUsd(), scans, failedRuns },
  }
}
