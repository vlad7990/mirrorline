/**
 * This report's judged drafts — read as the signed-in user, so RLS scopes them
 * (V3, D129).
 *
 * The same three-state shape as `read-scan-job.ts` and `read-niche-report.ts`,
 * and the third state earns its keep here too:
 *
 * - **`null` is "could not read".** The screen says so about *our* request.
 * - **`[]` is "this report produced no drafts".** A report from before D129, or
 *   one whose script agent was refused by the spend cap.
 * - **Rows are rows.**
 *
 * Collapsing the first two would be the bad bug available here, and it is a
 * compliance one rather than a cosmetic one: a failed read rendering as "no
 * drafts" hides a *blocked* draft, and `04 §4` is explicit that a gate whose
 * failures are invisible is indistinguishable from a gate that never fires.
 *
 * **No workspace id parameter.** `drafts_select_members` reaches the workspace
 * through the row, so there is nothing to pass and nothing to get wrong — the
 * reasoning `read-scan-job.ts` gives.
 */

import { createSupabaseServerClient } from '@/lib/supabase/server-client'

import { parseDraft, type DraftSummary } from './types'

// `body` carries the gate's reason on a refused row (D131), which is what the
// report prints when fewer than three ideas survived.
const DRAFT_COLUMNS = 'id, kind, title, status, originality, attempts, approved_at, body'

export async function readReportDrafts(reportId: string): Promise<readonly DraftSummary[] | null> {
  if (reportId === '') return []

  const supabase = await createSupabaseServerClient()

  const { data, error } = await supabase
    .from('drafts')
    .select(DRAFT_COLUMNS)
    .eq('report_id', reportId)
    // Oldest first, so the order matches the order the ideas were written in
    // and the screen does not reshuffle them between visits.
    .order('created_at', { ascending: true })

  if (error) return null

  const drafts = (data ?? [])
    .map((row) => parseDraft(row))
    .filter((draft): draft is DraftSummary => draft !== null)

  // D210: which of these the client declined in Review, and why. Best effort:
  // a failed read leaves them unmarked rather than failing the whole list.
  const rejectedIds = drafts.filter((draft) => draft.status === 'rejected').map((draft) => draft.id)
  if (rejectedIds.length === 0) return drafts
  const feedback = await supabase
    .from('draft_feedback')
    .select('draft_id, reasons, note')
    .in('draft_id', rejectedIds)
  if (feedback.error) return drafts
  type Row = { draft_id: string; reasons: string[] | null; note: string | null }
  const byDraft = new Map(
    ((feedback.data ?? []) as Row[]).map((row) => [row.draft_id, { reasons: row.reasons ?? [], note: row.note }]),
  )
  return drafts.map((draft) => {
    const decline = byDraft.get(draft.id)
    return decline ? { ...draft, clientDecline: decline } : draft
  })
}

/**
 * Every draft in this workspace still waiting on a person, across reports
 * (D183) — what the Review screen lists and the sidebar counts. Same three
 * states as above: null is a failed read, never "nothing waiting".
 */
export async function readDraftsNeedingReview(): Promise<readonly DraftSummary[] | null> {
  const supabase = await createSupabaseServerClient()

  const { data, error } = await supabase
    .from('drafts')
    .select(DRAFT_COLUMNS)
    .eq('status', 'needs-review')
    .order('created_at', { ascending: true })

  if (error) return null

  return (data ?? [])
    .map((row) => parseDraft(row))
    .filter((draft): draft is DraftSummary => draft !== null)
}
