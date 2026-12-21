import 'server-only'

/**
 * Everything waiting for a person, plus what they decided lately (D188).
 * Read as the signed-in user, so RLS scopes every row. Each part fails on its
 * own: a read that fails returns null and the screen says so for that part.
 */

import { parseDraft } from '@/lib/drafts/types'
import { clockLabel } from '@/lib/home/read-home'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { readRenders } from '@/lib/video/read-renders'
import type { RenderSummary } from '@/lib/video/types'
import { REPORT_COLUMNS, hydrate, type ReportRow } from '@/lib/workspace/read-niche-report'
import { readPostsNeedingReview } from '@/lib/workspace/read-review-posts'

import { reasonLabel, tallyReasons } from './decline-reasons'
import { readScopedReportIds } from './feedback-scope'
import {
  evidenceFor,
  ideaFor,
  toReviewIdea,
  type DecidedItem,
  type LearningSummary,
  type ReadyToFilm,
  type ReviewCheck,
  type ReviewClip,
  type ReviewIdea,
  type ReviewPostItem,
} from './review-model'

export interface ReviewData {
  readonly ideas: readonly ReviewIdea[] | null
  readonly clips: readonly ReviewClip[] | null
  readonly posts: readonly ReviewPostItem[] | null
  readonly decided: readonly DecidedItem[]
  /** D189: what the client has told the agents; null when it could not be read. */
  readonly learning: LearningSummary | null
  /** D191: approved ideas with no clip made from them yet. */
  readonly readyToFilm: readonly ReadyToFilm[]
  /** Approvals since local midnight (UTC midnight when the zone is unknown). */
  readonly clearedToday: number
}

const DRAFT_COLUMNS =
  'id, kind, title, status, originality, attempts, approved_at, body, report_id, created_at, original_title'
const RECENT_RENDERS = 40
const DECIDED_SHOWN = 6

interface DraftRowExtra {
  readonly report_id: string | null
  readonly created_at: string
  /** D192: the agent's title, kept when the client renamed the draft. */
  readonly original_title?: string | null
}

type Findings = NonNullable<NonNullable<Awaited<ReturnType<typeof hydrate>>>['report']>['findings']

/** One report read per scan the ideas came from — usually just one. */
async function loadFindings(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  reportIds: readonly string[],
): Promise<Map<string, Findings | null>> {
  const reports = await Promise.all(
    [...new Set(reportIds)].map(async (id) => {
      const result = await supabase.from('niche_reports').select(REPORT_COLUMNS).eq('id', id).maybeSingle()
      if (result.error || result.data === null) return [id, null] as const
      const hydrated = await hydrate(supabase, result.data as unknown as ReportRow).catch(() => null)
      return [id, hydrated?.report?.findings ?? null] as const
    }),
  )
  return new Map(reports)
}

async function readIdeas(): Promise<readonly ReviewIdea[] | null> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('drafts')
    .select(DRAFT_COLUMNS)
    .eq('status', 'needs-review')
    .order('created_at', { ascending: true })
  if (error) return null

  const rows = (data ?? []) as (Record<string, unknown> & DraftRowExtra)[]

  const findingsById = await loadFindings(
    supabase,
    rows.flatMap((row) => (row.report_id ? [row.report_id] : [])),
  )

  return rows.flatMap((row) => {
    const draft = parseDraft(row)
    if (draft === null) return []
    const findings = row.report_id ? findingsById.get(row.report_id) ?? null : null
    // The agent's own title finds the idea, so a renamed draft keeps its script.
    const idea = findings ? ideaFor(row.original_title ?? draft.title, findings.firstVideos) : null
    const evidence = findings ? evidenceFor(idea, findings.topFormats, findings.examples) : null
    return [
      toReviewIdea(
        { id: draft.id, title: draft.title, originality: draft.originality, createdAt: row.created_at },
        idea,
        evidence,
      ),
    ]
  })
}

const VERDICT_CHECK: Record<string, ReviewCheck> = {
  passed: { label: 'Passed compliance', detail: 'Rights, labels and claims checked', tone: 'pass' },
  'needs-review': {
    label: 'Flagged for review',
    detail: 'The Compliance agent wants a person to look',
    tone: 'warn',
  },
  blocked: { label: 'Blocked', detail: 'This clip cannot be approved', tone: 'warn' },
}

export function toReviewClip(render: RenderSummary): ReviewClip | null {
  if (render.status !== 'ready' || render.approvedAt !== null) return null
  const verdict = render.compliance?.verdict ?? null
  if (verdict === null) return null
  const checks: ReviewCheck[] = [VERDICT_CHECK[verdict] ?? VERDICT_CHECK['needs-review']!]
  if (render.aiLabel) {
    checks.push({ label: 'AI scenes labelled', detail: render.aiLabel, tone: 'info' })
  }
  return {
    kind: 'clip',
    id: render.id,
    title: render.title,
    posterUrl: render.posterUrl,
    durationLabel: clockLabel(render.durationS),
    approvable: verdict === 'passed',
    checks,
    findings: render.compliance?.findings ?? [],
    createdAt: render.createdAt,
  }
}

async function readClips(): Promise<readonly ReviewClip[] | null> {
  try {
    const renders = await readRenders(RECENT_RENDERS)
    return renders.flatMap((render) => {
      const clip = toReviewClip(render)
      return clip === null ? [] : [clip]
    })
  } catch {
    return null
  }
}

interface FeedbackRow {
  readonly draft_id: string
  readonly reasons: readonly string[]
  readonly note: string | null
  readonly created_at: string
}

async function readFeedback(): Promise<readonly FeedbackRow[] | null> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('draft_feedback')
    .select('draft_id, reasons, note, created_at')
    .order('created_at', { ascending: false })
    .limit(200)
  return error ? null : ((data ?? []) as FeedbackRow[])
}

async function readDecided(feedback: readonly FeedbackRow[]): Promise<readonly DecidedItem[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('drafts')
    .select('id, title, status, body, approved_at, created_at')
    .in('status', ['approved', 'rejected', 'blocked'])
    .order('created_at', { ascending: false })
    .limit(DECIDED_SHOWN * 3)
  if (error) return []

  const byDraft = new Map(feedback.map((row) => [row.draft_id, row]))

  type Row = {
    id: string
    title: string
    status: string
    body: string | null
    approved_at: string | null
    created_at: string
  }
  return ((data ?? []) as Row[])
    .map((row): DecidedItem => {
      const mine = byDraft.get(row.id)
      if (row.status === 'approved') {
        return { id: row.id, title: row.title, outcome: 'approved', reason: null, at: row.approved_at ?? row.created_at }
      }
      if (mine) {
        const said = [...mine.reasons.map(reasonLabel), ...(mine.note ? [`“${mine.note}”`] : [])]
        return { id: row.id, title: row.title, outcome: 'declined', reason: said.join(' · ') || null, at: mine.created_at }
      }
      return {
        id: row.id,
        title: row.title,
        outcome: row.status === 'rejected' ? 'set-aside' : 'refused',
        // An agent-rejected or blocked draft stores the agent's reason as its body.
        reason: row.body?.split('\n')[0] ?? null,
        at: row.created_at,
      }
    })
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, DECIDED_SHOWN)
}

/** Approvals in this business's niche (D191), and the draft ids in it. */
async function readScopedDrafts(
  scope: readonly string[] | null,
): Promise<{ readonly approved: number; readonly ids: ReadonlySet<string> }> {
  if (scope === null || scope.length === 0) return { approved: 0, ids: new Set() }
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('drafts')
    .select('id, status')
    .in('report_id', [...scope])
  if (error) return { approved: 0, ids: new Set() }
  const rows = (data ?? []) as { id: string; status: string }[]
  return {
    approved: rows.filter((row) => row.status === 'approved').length,
    ids: new Set(rows.map((row) => row.id)),
  }
}

const READY_SHOWN = 5

/**
 * Approved ideas nobody has filmed yet (D191): approved drafts in this
 * business's niche with no render made from them. What happens after "Approve
 * to film" used to be nothing visible; this is the list that answers it.
 */
async function readReadyToFilm(scope: readonly string[] | null): Promise<readonly ReadyToFilm[]> {
  if (scope === null || scope.length === 0) return []
  const supabase = await createSupabaseServerClient()
  const [approved, renders] = await Promise.all([
    supabase
      .from('drafts')
      .select('id, title, approved_at, report_id, original_title, film_on')
      .eq('status', 'approved')
      .in('report_id', [...scope])
      .order('approved_at', { ascending: false })
      .limit(READY_SHOWN * 2),
    supabase.from('renders').select('draft_id').not('draft_id', 'is', null),
  ])
  if (approved.error) return []
  const filmed = new Set(
    ((renders.data ?? []) as { draft_id: string | null }[]).flatMap((r) => (r.draft_id ? [r.draft_id] : [])),
  )
  type Row = {
    id: string
    title: string
    approved_at: string | null
    report_id: string | null
    original_title: string | null
    film_on?: string | null
  }
  const rows = ((approved.data ?? []) as Row[]).filter((row) => !filmed.has(row.id)).slice(0, READY_SHOWN)
  const findings = await loadFindings(
    supabase,
    rows.flatMap((row) => (row.report_id ? [row.report_id] : [])),
  )
  return rows.map((row) => {
    const found = row.report_id ? findings.get(row.report_id) ?? null : null
    const idea = found ? ideaFor(row.original_title ?? row.title, found.firstVideos) : null
    return {
      id: row.id,
      title: row.title,
      hook: idea?.hook ?? null,
      footage: idea?.footage ?? [],
      approvedAt: row.approved_at,
      filmOn: row.film_on ?? null,
    }
  })
}

const NOTES_SHOWN = 3

function learningFrom(feedback: readonly FeedbackRow[] | null, approved: number): LearningSummary | null {
  if (feedback === null) return null
  return {
    approved,
    declined: feedback.length,
    reasons: tallyReasons(feedback),
    notes: feedback.flatMap((row) => (row.note ? [row.note] : [])).slice(0, NOTES_SHOWN),
  }
}

async function countClearedToday(now: Date): Promise<number> {
  const supabase = await createSupabaseServerClient()
  const midnight = new Date(now)
  midnight.setUTCHours(0, 0, 0, 0)
  const { count, error } = await supabase
    .from('drafts')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'approved')
    .gte('approved_at', midnight.toISOString())
  return error ? 0 : (count ?? 0)
}

export async function readReviewData(now: Date = new Date()): Promise<ReviewData> {
  const supabase = await createSupabaseServerClient()
  const [feedback, scope] = await Promise.all([
    readFeedback().catch(() => null),
    readScopedReportIds(supabase, null),
  ])
  const [ideas, clips, posts, decided, clearedToday, scoped, readyToFilm] = await Promise.all([
    readIdeas().catch(() => null),
    readClips(),
    readPostsNeedingReview().then(
      (rows) =>
        rows?.map(
          (post): ReviewPostItem => ({
            kind: 'post',
            id: post.id,
            title: post.title,
            platformLabel: post.platformLabel,
            whenLabel: post.whenLabel,
          }),
        ) ?? null,
    ),
    readDecided(feedback ?? []),
    countClearedToday(now),
    readScopedDrafts(scope),
    readReadyToFilm(scope),
  ])
  // What the agents read is this niche's history only (D191), so the card
  // that shows it back counts the same rows.
  const scopedFeedback = feedback?.filter((row) => scoped.ids.has(row.draft_id)) ?? null
  return {
    ideas,
    clips,
    posts,
    decided,
    clearedToday,
    learning: learningFrom(scopedFeedback, scoped.approved),
    readyToFilm,
  }
}

/** For Home (D191): the same "ready to film" list, without the rest of Review. */
export async function readReadyToFilmList(): Promise<readonly ReadyToFilm[]> {
  const supabase = await createSupabaseServerClient()
  return readReadyToFilm(await readScopedReportIds(supabase, null))
}

/**
 * D210: only what the agents will read next scan — the same niche-scoped
 * count Review's "What you've told the agents" shows — for the Niche Scan
 * page, without reading the rest of Review.
 */
export async function readLearning(): Promise<LearningSummary | null> {
  const supabase = await createSupabaseServerClient()
  const [feedback, scope] = await Promise.all([
    readFeedback().catch(() => null),
    readScopedReportIds(supabase, null),
  ])
  const scoped = await readScopedDrafts(scope)
  const scopedFeedback = feedback?.filter((row) => scoped.ids.has(row.draft_id)) ?? null
  return learningFrom(scopedFeedback, scoped.approved)
}
