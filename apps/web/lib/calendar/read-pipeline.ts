import 'server-only'

import { readReadyToFilmList } from '@/lib/review/read-review'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'

import type { PipelineCounts, PipelineStage, StageItem } from './pipeline'

const SHOWN = 4

interface Rows {
  readonly count: number
  readonly items: readonly StageItem[]
}

const EMPTY: Rows = { count: 0, items: [] }

/** A count plus the newest few titles, or nothing on a failed read. */
async function rows(
  table: 'drafts' | 'video_assets' | 'renders' | 'scheduled_posts',
  titleColumn: 'title' | 'original_name',
  filter: (query: any) => any, // eslint-disable-line @typescript-eslint/no-explicit-any
  detail: (row: Record<string, unknown>) => string | null = () => null,
): Promise<Rows> {
  const supabase = await createSupabaseServerClient()
  const columns = table === 'scheduled_posts' ? `id, ${titleColumn}, platform, scheduled_date` : `id, ${titleColumn}`
  const { data, error, count } = await filter(
    supabase.from(table).select(columns, { count: 'exact' }),
  )
    .order('created_at', { ascending: false })
    .limit(SHOWN)
  if (error) return EMPTY
  const list = (data ?? []) as Record<string, unknown>[]
  return {
    count: count ?? list.length,
    items: list.map((row) => ({
      id: String(row.id),
      title: String(row[titleColumn] ?? 'Untitled'),
      detail: detail(row),
    })),
  }
}

const PLATFORM: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn' }

export interface PipelineRead {
  readonly stages: readonly PipelineStage[]
  readonly counts: PipelineCounts
}

export async function readPipeline(): Promise<PipelineRead> {
  const [ideas, toFilm, footage, clips, scheduled, posted] = await Promise.all([
    rows('drafts', 'title', (q) => q.eq('status', 'needs-review')),
    readReadyToFilmList().catch(() => []),
    rows('video_assets', 'original_name', (q) => q),
    rows('renders', 'title', (q) => q.eq('status', 'ready').not('compliance', 'is', null)),
    rows(
      'scheduled_posts',
      'title',
      (q) => q.in('status', ['scheduled', 'needs-review', 'approved']),
      (row) => `${PLATFORM[String(row.platform)] ?? row.platform} · ${row.scheduled_date}`,
    ),
    rows(
      'scheduled_posts',
      'title',
      (q) => q.in('status', ['published', 'published-private']),
      (row) => `${PLATFORM[String(row.platform)] ?? row.platform} · ${row.scheduled_date}`,
    ),
  ])

  const counts: PipelineCounts = {
    ideasWaiting: ideas.count,
    readyToFilm: toFilm.length,
    footageUploaded: footage.count,
    clipsChecked: clips.count,
    scheduled: scheduled.count,
    posted: posted.count,
  }

  const stages: PipelineStage[] = [
    { key: 'ideas', label: 'Ideas', owner: 'Waiting for you in Review', count: ideas.count, items: ideas.items, href: '/app/review' },
    {
      key: 'to-film',
      label: 'Ready to film',
      owner: 'You film these',
      count: toFilm.length,
      items: toFilm.slice(0, SHOWN).map((idea) => ({
        id: idea.id,
        title: idea.title,
        detail:
          [idea.filmOn ? `Filming ${idea.filmOn}` : null, idea.footage.length > 0 ? `${idea.footage.length} shots` : null]
            .filter(Boolean)
            .join(' · ') || null,
      })),
      href: '/app/review',
    },
    { key: 'filmed', label: 'Footage', owner: 'Uploaded by you', count: footage.count, items: footage.items, href: null },
    { key: 'clips', label: 'Clips checked', owner: 'Multiplier · Compliance', count: clips.count, items: clips.items, href: '/app/review' },
    { key: 'scheduled', label: 'Scheduled', owner: 'Publisher', count: scheduled.count, items: scheduled.items, href: null },
    { key: 'posted', label: 'Posted', owner: 'Publisher', count: posted.count, items: posted.items, href: '/app/results' },
  ]
  return { stages, counts }
}
