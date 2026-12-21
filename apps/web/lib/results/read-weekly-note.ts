import 'server-only'

import { nextStep, pathToFirstPost } from '@/lib/calendar/pipeline'
import { readPipeline } from '@/lib/calendar/read-pipeline'
import { readLearning } from '@/lib/review/read-review'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { isVideoEnabled } from '@/lib/video/feature-flag'
import { readShellFacts } from '@/lib/workspace/read-shell'

import { periods, type RangeDays } from './metrics'
import type { ResultsMetrics } from './read-metrics'
import { weeklyNote, type WeeklyNote } from './weekly-note'

export async function readWeeklyNote(days: RangeDays, metrics: ResultsMetrics): Promise<WeeklyNote> {
  const supabase = await createSupabaseServerClient()
  const window = periods(new Date(), days).current
  const [scans, learning, pipeline, shell] = await Promise.all([
    supabase.from('niche_reports').select('niche').gte('created_at', window.from).lt('created_at', window.to),
    readLearning().catch(() => null),
    readPipeline(),
    readShellFacts(),
  ])
  const path = pathToFirstPost(pipeline.counts, shell.connections?.connected ?? null, {
    videoEnabled: isVideoEnabled(),
  })
  return weeklyNote({
    days,
    scans: scans.error ? [] : ((scans.data ?? []) as { niche: string }[]).map((row) => row.niche),
    production: metrics.production,
    quality: metrics.quality,
    learning,
    next: nextStep(path),
  })
}
