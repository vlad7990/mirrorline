import 'server-only'

import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { addDays } from '@/lib/workspace/week-schedule'

import { isNoteKind, type CalendarNote } from './notes'
import { planFromPatterns, type PostingPlan, type WeekLoad } from './plan'

/** The plan from the newest complete Niche Scan, or null. */
export async function readPostingPlan(): Promise<PostingPlan | null> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('niche_reports')
    .select('posting_patterns')
    .eq('status', 'complete')
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) return null
  const raw = (data?.[0] as { posting_patterns?: unknown } | undefined)?.posting_patterns
  if (!Array.isArray(raw)) return null
  const patterns = raw.flatMap((item) => {
    if (typeof item === 'string') return [{ text: item, basis: 'unstated' }]
    const row = item as { text?: unknown; basis?: unknown } | null
    return typeof row?.text === 'string'
      ? [{ text: row.text, basis: typeof row.basis === 'string' ? row.basis : 'unstated' }]
      : []
  })
  return planFromPatterns(patterns)
}

export interface CalendarPostRow {
  readonly id: string
  readonly title: string
  readonly platform: string
  readonly status: string
  readonly scheduled_date: string
}

/** Every post dated in [start, end], or [] on a failed read. */
export async function readPostsBetween(start: string, end: string): Promise<readonly CalendarPostRow[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('scheduled_posts')
    .select('id, title, platform, status, scheduled_date')
    .gte('scheduled_date', start)
    .lte('scheduled_date', end)
    .order('scheduled_date', { ascending: true })
  return error ? [] : ((data ?? []) as CalendarPostRow[])
}

/** Planned against scheduled for `weeks` weeks from Monday `start` (D211). */
export function weekLoads(
  start: string,
  weeks: number,
  perWeek: number,
  posts: readonly CalendarPostRow[],
): readonly WeekLoad[] {
  return Array.from({ length: weeks }, (_unused, index) => {
    const from = addDays(start, index * 7)
    const to = addDays(from, 6)
    return {
      start: from,
      planned: perWeek,
      scheduled: posts.filter((post) => post.scheduled_date >= from && post.scheduled_date <= to).length,
    }
  })
}

/** The client's own notes dated in [start, end] (D214), or [] on a failed read. */
export async function readCalendarNotes(start: string, end: string): Promise<readonly CalendarNote[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('calendar_notes')
    .select('id, note_date, title, kind')
    .gte('note_date', start)
    .lte('note_date', end)
    .order('note_date', { ascending: true })
  if (error) return []
  return ((data ?? []) as { id: string; note_date: string; title: string; kind: string }[]).map((row) => ({
    id: row.id,
    date: row.note_date,
    title: row.title,
    kind: isNoteKind(row.kind) ? row.kind : 'event',
  }))
}
