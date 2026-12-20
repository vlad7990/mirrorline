import 'server-only'

/**
 * Home's own data (D186): what this account has actually done, read as the
 * signed-in user so RLS scopes every row.
 *
 * Home shows the sample account until this one has something of its own; from
 * then on each card shows the real thing, and only a card with nothing real
 * behind it yet keeps the sample, labelled. That decision is made per card in
 * `components/home`, from what this returns.
 *
 * Nothing here throws. A read that fails returns "nothing" for its card, which
 * then falls back to the labelled sample — never to an error page, and never
 * to a guess.
 */

import type { ScheduledPost } from '@mirrorline/mock'

import {
  type EpisodeSummary,
  type TodayVideo,
  type WeekStripDay,
  platformLineFor,
  shortEpisodeName,
  weekStripFrom,
} from '@/components/home/home-today'
import type { AgentFeedLine } from '@/components/home/home-data'
import { YOUTUBE_PRIVATE_UNTIL_APPROVED } from '@/lib/copy/platform-limits'
import { readDraftsNeedingReview } from '@/lib/drafts/read-drafts'
import {
  assetEvents,
  draftEvents,
  renderEvents,
  scanEvents,
  toFeedLines,
  type AssetRow as ActivityAssetRow,
  type DraftRow,
  type RenderRow,
  type ScanRow,
} from '@/lib/home/agent-activity'
import { buildChecklist, type ChecklistStep } from '@/lib/home/checklist'
import type { GoalCascade } from '@/lib/studio/cascade'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { readRenders } from '@/lib/video/read-renders'
import type { RenderSummary } from '@/lib/video/types'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readGoalCascade } from '@/lib/workspace/read-goal-cascade'
import { readPostsNeedingReview } from '@/lib/workspace/read-review-posts'
import { readShellFacts } from '@/lib/workspace/read-shell'
import { readWeekSchedule } from '@/lib/workspace/read-week-schedule'

export interface LiveNeedsItem {
  readonly id: string
  readonly text: string
}

export interface HomeData {
  /** True once this account has an upload, a post or a draft of its own. */
  readonly isLive: boolean
  readonly checklist: readonly ChecklistStep[]
  readonly needsYou: readonly LiveNeedsItem[]
  /** Today's real posts; empty when there are none. */
  readonly today: readonly TodayVideo[]
  readonly week: readonly WeekStripDay[]
  readonly weekHasPosts: boolean
  readonly episodes: readonly EpisodeSummary[]
  /** D187: this account's own agent log, newest first; empty if nothing yet. */
  readonly activity: readonly AgentFeedLine[]
  /** D187: this account's goal, or null when none is set (or the read failed). */
  readonly goal: GoalCascade | null
}

const APPROVED_STATUSES = ['scheduled', 'published', 'published-private']
const RECENT_RENDERS = 60
const EPISODES_SHOWN = 3

async function headCount(
  table: 'video_assets' | 'scheduled_posts' | 'drafts' | 'niche_reports',
  statuses?: readonly string[],
): Promise<number> {
  const supabase = await createSupabaseServerClient()
  let query = supabase.from(table).select('id', { count: 'exact', head: true })
  if (statuses) query = query.in('status', [...statuses])
  const { count, error } = await query
  return error ? 0 : (count ?? 0)
}

interface AssetRow {
  readonly id: string
  readonly original_name: string
  readonly duration_s: number | string | null
}

async function readRecentAssets(): Promise<readonly AssetRow[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('video_assets')
    .select('id, original_name, duration_s')
    .neq('status', 'rejected')
    .order('created_at', { ascending: false })
    .limit(EPISODES_SHOWN)
  return error ? [] : ((data ?? []) as AssetRow[])
}

/** "52:14" or "1:02:05". */
export function clockLabel(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return null
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

function numberOrNull(value: number | string | null): number | null {
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

/** The file name a client recognises, without its extension. */
export function episodeTitleFrom(originalName: string): string {
  const withoutExtension = originalName.replace(/\.[A-Za-z0-9]{2,5}$/, '')
  return withoutExtension.trim() === '' ? originalName : withoutExtension
}

/** One real post as a Today row, with its render's still when it has one. */
export function liveTodayVideo(
  post: ScheduledPost,
  render: RenderSummary | undefined,
  assetTitle: string | undefined,
): TodayVideo {
  // A render made from an approved idea, or a post with generated scenes, is
  // a remake; anything else on the calendar was cut from the client's video.
  const origin = render?.draftId != null || post.hasAiScenes ? 'remake' : 'clip'
  return {
    id: post.id,
    time24: post.time24,
    timeLabel: post.timeLabel,
    title: post.title,
    platformLine:
      post.platform === 'youtube'
        ? `${platformLineFor(post.platformLabel, post.hasAiScenes)} · ${YOUTUBE_PRIVATE_UNTIL_APPROVED}`
        : platformLineFor(post.platformLabel, post.hasAiScenes),
    status: post.status,
    format: 'short',
    origin,
    originDetail:
      origin === 'remake'
        ? 'From a trending format'
        : assetTitle
          ? `From ${shortEpisodeName(assetTitle)}`
          : null,
    posterSrc: render?.posterUrl ?? null,
    durationLabel: clockLabel(render?.durationS ?? null),
    hasAiScenes: post.hasAiScenes,
  }
}

const ACTIVITY_LINES = 6

/** One table's recent rows, or none. Every read here is best effort. */
async function recent<Row>(
  table: 'niche_reports' | 'drafts' | 'renders' | 'video_assets',
  columns: string,
  limit: number,
): Promise<readonly Row[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from(table)
    .select(columns)
    .order('created_at', { ascending: false })
    .limit(limit)
  return error ? [] : ((data ?? []) as unknown as Row[])
}

async function readActivity(now: Date): Promise<readonly AgentFeedLine[]> {
  const [scans, drafts, renders, assets] = await Promise.all([
    recent<ScanRow>('niche_reports', 'id, niche, status, created_at', ACTIVITY_LINES),
    recent<DraftRow>(
      'drafts',
      'id, title, status, originality_outcome, created_at, approved_at',
      ACTIVITY_LINES * 2,
    ),
    recent<Omit<RenderRow, 'verdict'> & { compliance: unknown }>(
      'renders',
      'id, title, status, compliance, created_at',
      ACTIVITY_LINES * 2,
    ),
    recent<ActivityAssetRow>('video_assets', 'id, original_name, created_at', ACTIVITY_LINES),
  ])

  const renderRows: RenderRow[] = renders.map((row) => {
    const compliance = row.compliance as { verdict?: unknown } | null
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      verdict: typeof compliance?.verdict === 'string' ? compliance.verdict : null,
      created_at: row.created_at,
    }
  })

  return toFeedLines(
    [...scanEvents(scans), ...draftEvents(drafts), ...renderEvents(renderRows), ...assetEvents(assets)],
    now,
    ACTIVITY_LINES,
  )
}

export async function readHomeData(now: Date = new Date()): Promise<HomeData> {
  const [
    shell,
    profile,
    scans,
    uploads,
    approvedPosts,
    anyPosts,
    drafts,
    week,
    renders,
    assets,
    pendingDrafts,
    pendingPosts,
    activity,
    goal,
  ] = await Promise.all([
    readShellFacts(),
    readClientProfile(),
    headCount('niche_reports'),
    headCount('video_assets'),
    headCount('scheduled_posts', APPROVED_STATUSES),
    headCount('scheduled_posts'),
    headCount('drafts'),
    readWeekSchedule().catch(() => null),
    readRenders(RECENT_RENDERS).catch(() => [] as readonly RenderSummary[]),
    readRecentAssets(),
    readDraftsNeedingReview(),
    readPostsNeedingReview(),
    readActivity(now),
    readGoalCascade(now).catch(() => null),
  ])

  const checklist = buildChecklist({
    hasProfile: Boolean(profile.brandName?.trim()),
    hasScan: scans > 0,
    connectedAccounts: shell.connections?.connected ?? null,
    hasUpload: uploads > 0,
    hasApprovedPost: approvedPosts > 0,
  })

  const needsYou: LiveNeedsItem[] = [
    ...(pendingDrafts ?? []).map((draft) => ({
      id: `draft-${draft.id}`,
      text: `Video idea “${draft.title}” is waiting for your yes.`,
    })),
    ...(pendingPosts ?? []).map((post) => ({
      id: `post-${post.id}`,
      text: `${post.platformLabel} post “${post.title}” (${post.whenLabel}) needs a check.`,
    })),
  ]

  const rendersById = new Map(renders.map((render) => [render.id, render]))
  const assetTitles = new Map(assets.map((asset) => [asset.id, asset.original_name]))

  const todayDate = week?.schedule.days.find((day) => day.isToday)?.date ?? null
  const today =
    week === null || todayDate === null
      ? []
      : week.posts
          .filter((post) => post.date === todayDate)
          .map((post) => {
            const render = post.cutId ? rendersById.get(post.cutId) : undefined
            return liveTodayVideo(
              post,
              render,
              render ? assetTitles.get(render.assetId) : undefined,
            )
          })
          .sort((a, b) => a.time24.localeCompare(b.time24))

  const weekStrip = week === null ? [] : weekStripFrom(week.schedule.days, week.posts)

  const scheduledCutIds = new Set(
    (week?.posts ?? []).flatMap((post) => (post.cutId ? [post.cutId] : [])),
  )

  const episodes: EpisodeSummary[] = assets.map((asset) => {
    const own = renders.filter((render) => render.assetId === asset.id && render.status !== 'failed')
    const verdict = (v: string) => own.filter((render) => render.compliance?.verdict === v).length
    return {
      id: asset.id,
      title: episodeTitleFrom(asset.original_name),
      durationLabel: clockLabel(numberOrNull(asset.duration_s)),
      posterSrc: own.find((render) => render.posterUrl)?.posterUrl ?? null,
      clips: own.length,
      passed: verdict('passed'),
      needsReview: verdict('needs-review'),
      blocked: verdict('blocked'),
      scheduled: own.filter((render) => scheduledCutIds.has(render.id)).length,
    }
  })

  return {
    isLive: uploads > 0 || anyPosts > 0 || drafts > 0,
    checklist,
    needsYou,
    today,
    week: weekStrip,
    weekHasPosts: (week?.posts.length ?? 0) > 0,
    episodes,
    activity,
    goal,
  }
}
