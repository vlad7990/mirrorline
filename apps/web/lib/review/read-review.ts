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
import {
  evidenceFor,
  ideaFor,
  toReviewIdea,
  type DecidedItem,
  type LearningSummary,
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
  /** Approvals since local midnight (UTC midnight when the zone is unknown). */
  readonly clearedToday: number
}

const DRAFT_COLUMNS =
  'id, kind, title, status, originality, attempts, approved_at, body, report_id, created_at'
const RECENT_RENDERS = 40
const DECIDED_SHOWN = 6

interface DraftRowExtra {
  readonly report_id: string | null
  readonly created_at: string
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

  // One report read per scan the ideas came from — usually just one.
  const reportIds = [...new Set(rows.flatMap((row) => (row.report_id ? [row.report_id] : [])))]
  const reports = await Promise.all(
    reportIds.map(async (id) => {
      const result = await supabase.from('niche_reports').select(REPORT_COLUMNS).eq('id', id).maybeSingle()
      if (result.error || result.data === null) return [id, null] as const
      const hydrated = await hydrate(supabase, result.data as unknown as ReportRow).catch(() => null)
      return [id, hydrated?.report?.findings ?? null] as const
    }),
  )
  const findingsById = new Map(reports)

  return rows.flatMap((row) => {
    const draft = parseDraft(row)
    if (draft === null) return []
    const findings = row.report_id ? findingsById.get(row.report_id) ?? null : null
    const idea = findings ? ideaFor(draft.title, findings.firstVideos) : null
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

async function countApproved(): Promise<number> {
  const supabase = await createSupabaseServerClient()
  const { count, error } = await supabase
    .from('drafts')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'approved')
  return error ? 0 : (count ?? 0)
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
  const feedback = await readFeedback().catch(() => null)
  const [ideas, clips, posts, decided, clearedToday, approved] = await Promise.all([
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
    countApproved(),
  ])
  return {
    ideas,
    clips,
    posts,
    decided,
    clearedToday,
    learning: learningFrom(feedback, approved),
  }
}
