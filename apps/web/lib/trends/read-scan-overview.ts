import 'server-only'

import type { JobSummary } from '@/lib/jobs/types'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'

import type { ScanRow } from './scan-history'

const HISTORY_SHOWN = 6

/** This workspace's recent scans, newest first; null when the read failed. */
export async function readScanHistoryRows(): Promise<readonly ScanRow[] | null> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('niche_reports')
    .select('id, niche, status, created_at, completed_at, top_formats')
    .order('created_at', { ascending: false })
    .limit(HISTORY_SHOWN)
  return error ? null : ((data ?? []) as ScanRow[])
}

export interface ScanStages {
  /** The Trend Scout finished its research and wrote the report. */
  readonly researched: boolean
  /** The Remake Producer finished writing ideas. */
  readonly ideasWritten: boolean
}

/**
 * Which stages of a running scan are done (D210), read from the run log.
 *
 * Each agent writes its `agent_runs` row when it finishes, so a row newer than
 * the job is a stage that really happened — a measurement, not an animation
 * pretending to be one (D119's objection to a progress bar).
 */
export async function readScanStages(job: JobSummary | null): Promise<ScanStages | null> {
  if (job === null) return null
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('agent_runs')
    .select('agent, status')
    .gte('created_at', job.createdAt)
    .in('agent', ['trend_scout', 'remake_producer'])
  if (error) return null
  const rows = (data ?? []) as { agent: string; status: string }[]
  const done = (agent: string) => rows.some((row) => row.agent === agent && row.status !== 'refused')
  return { researched: done('trend_scout'), ideasWritten: done('remake_producer') }
}
