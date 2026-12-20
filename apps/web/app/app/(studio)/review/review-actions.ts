'use server'

/**
 * Turn an idea down, with the reasons (D189). `decline_draft` does the work
 * and the refusing — membership, "still waiting", at least one reason — so a
 * tampered call is refused by the database, not by this file.
 */

import { revalidatePath } from 'next/cache'

import { createAgentServiceClient } from '@/lib/agents/service-client'
import { readApproveReply } from '@/lib/drafts/approve-reply'
import { cleanDecline } from '@/lib/review/decline-reasons'
import { checkRevision, revisionCorpora } from '@/lib/review/revise'
import {
  claimCheck,
  factCheck,
  ideaFor,
  originalityCheck,
  type ReviewCheck,
} from '@/lib/review/review-model'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { readNicheReportById } from '@/lib/workspace/read-niche-report'

export type DeclineDraftResult =
  | { readonly status: 'declined' }
  | { readonly status: 'refused'; readonly reason: string }
  | { readonly status: 'error'; readonly message: string }

const DECLINE_FAILED = 'We could not record that just now. The idea is still waiting for you.'

export async function declineDraft(
  draftId: unknown,
  reasons: unknown,
  note: unknown,
): Promise<DeclineDraftResult> {
  if (typeof draftId !== 'string' || draftId === '') {
    return { status: 'error', message: DECLINE_FAILED }
  }
  const clean = cleanDecline(reasons, note)
  if (clean.reasons.length === 0 && clean.note === null) {
    return { status: 'refused', reason: 'Pick at least one reason, or write a short note.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('decline_draft', {
    draft_id: draftId,
    reasons: clean.reasons,
    note: clean.note,
  })

  if (error) {
    console.error(`[drafts] decline_draft failed: ${error.code ?? 'unknown'}`)
    return { status: 'error', message: DECLINE_FAILED }
  }

  // Same `{ ok, status, reason }` reply as approve_draft, so the same parser.
  const reply = readApproveReply(data)
  if (reply.status === 'approved') {
    revalidatePath('/app/trends')
    revalidatePath('/app', 'layout')
    return { status: 'declined' }
  }
  return reply.status === 'refused' ? reply : { status: 'error', message: DECLINE_FAILED }
}

/* -------------------------------------------------------------------------- */
/* D192 · Undo, and reword before approving                                   */
/* -------------------------------------------------------------------------- */

export type UndoResult =
  | { readonly status: 'undone' }
  | { readonly status: 'refused'; readonly reason: string }
  | { readonly status: 'error'; readonly message: string }

const UNDO_FAILED = 'We could not undo that just now.'

/** Put an approved or declined idea back in the queue (within two minutes). */
export async function undoDecision(draftId: unknown): Promise<UndoResult> {
  if (typeof draftId !== 'string' || draftId === '') return { status: 'error', message: UNDO_FAILED }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('undo_draft_decision', { draft_id: draftId })
  if (error) {
    console.error(`[drafts] undo_draft_decision failed: ${error.code ?? 'unknown'}`)
    return { status: 'error', message: UNDO_FAILED }
  }
  const reply = readApproveReply(data)
  if (reply.status === 'approved') {
    revalidatePath('/app/trends')
    revalidatePath('/app', 'layout')
    return { status: 'undone' }
  }
  return reply.status === 'refused' ? reply : { status: 'error', message: UNDO_FAILED }
}

export type ReviseResult =
  | {
      readonly status: 'revised'
      readonly title: string
      readonly checks: readonly ReviewCheck[]
    }
  | { readonly status: 'refused'; readonly reason: string }
  | { readonly status: 'error'; readonly message: string }

const REVISE_FAILED = 'We could not save the new title just now. The idea is unchanged.'

/**
 * A new title for an idea still waiting (D192). Membership is proved by
 * reading the draft as the signed-in user (RLS); the checks run here; the
 * write goes through the service-role-only `revise_draft_title`.
 */
export async function reviseDraftTitle(draftId: unknown, title: unknown): Promise<ReviseResult> {
  if (typeof draftId !== 'string' || draftId === '' || typeof title !== 'string') {
    return { status: 'error', message: REVISE_FAILED }
  }

  const supabase = await createSupabaseServerClient()
  const { data: row, error } = await supabase
    .from('drafts')
    .select('id, title, original_title, body, status, report_id')
    .eq('id', draftId)
    .maybeSingle()
  if (error || row === null) return { status: 'refused', reason: 'That draft could not be found.' }

  const draft = row as {
    id: string
    title: string
    original_title: string | null
    body: string
    status: string
    report_id: string | null
  }
  if (draft.status !== 'needs-review') {
    return { status: 'refused', reason: 'This draft is no longer waiting for a decision.' }
  }

  let findings: Awaited<ReturnType<typeof readNicheReportById>> = null
  if (draft.report_id) findings = await readNicheReportById(draft.report_id).catch(() => null)
  const report = findings?.report?.findings ?? null
  const idea = report ? ideaFor(draft.original_title ?? draft.title, report.firstVideos) : null

  const check = checkRevision({
    title,
    idea,
    body: draft.body,
    corpora: revisionCorpora(report?.topFormats ?? [], report?.examples ?? []),
  })
  if (!check.ok) return { status: 'refused', reason: check.reason }

  const { data, error: writeError } = await createAgentServiceClient().rpc('revise_draft_title', {
    draft_id: draft.id,
    new_title: check.title,
    new_body: check.body,
    new_originality: check.verdict,
  })
  if (writeError) {
    console.error(`[drafts] revise_draft_title failed: ${writeError.code ?? 'unknown'}`)
    return { status: 'error', message: REVISE_FAILED }
  }
  const reply = readApproveReply(data)
  if (reply.status !== 'approved') {
    return reply.status === 'refused' ? reply : { status: 'error', message: REVISE_FAILED }
  }

  revalidatePath('/app/trends')
  revalidatePath('/app/review')
  return {
    status: 'revised',
    title: check.title,
    checks: [originalityCheck(check.verdict), claimCheck(null), factCheck(idea?.fact ?? null)],
  }
}
