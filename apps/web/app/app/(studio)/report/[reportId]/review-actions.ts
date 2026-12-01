'use server'

/**
 * The two things a reviewer can do, and the only paid one in the report (D168).
 *
 * ============================================================================
 * Why validation is an action and not a render
 * ============================================================================
 *
 * Rendering the report is free: `readReportView` is synchronous, imports no
 * provider, and reads the stored assessments its caller hands it. So the paid
 * call has to be asked for — and this is where it is asked for: a POST, by an
 * owner of the workspace, on purpose.
 *
 * That is the difference the directive turns on. Opening, refreshing,
 * filtering, expanding, revisiting or printing a report reaches none of this.
 * Pressing a button labelled with what it does reaches exactly one function,
 * which then spends on **only** the briefs that are not already current.
 *
 * ============================================================================
 * Three things stand between this action and a double charge
 * ============================================================================
 *
 * In descending order of how hard they are to work around:
 *
 * 1. **`brand_validations_one_per_revision`** — a unique constraint. Two
 *    submissions race to the same key and one loses at the database, which is
 *    the only layer where that race can be settled.
 * 2. **`unvalidatedBriefs`** inside the runner, so an unchanged report costs
 *    nothing at all rather than being deduplicated after the fact.
 * 3. **`checkAgentSpend`** inside `assessBrand`, unchanged: the per-request cap
 *    and the month-to-date total still refuse before a call is made.
 *
 * Remove any one and the other two still hold.
 *
 * ============================================================================
 * This file is not the refusal
 * ============================================================================
 *
 * What `draft-actions.ts` says about itself, for the same reason. A review's
 * rules live in `record_brand_review` and in
 * `brand_reviews_needs_its_validation` — a composite foreign key that makes a
 * review of an unvalidated or since-changed brief **unrepresentable**. This
 * action calls the function and turns its answer into something a screen can
 * render; it is not what makes the rule true.
 */

import { revalidatePath } from 'next/cache'

import { REVIEW_DECISIONS } from '@/lib/compliance/brand-review'
import { readBrandValidations } from '@/lib/compliance/brand-store'
import { runBrandValidation } from '@/lib/compliance/brand-validation-run'
import {
  RATIONALE_REQUIRED_MESSAGE,
  REPORT_NOT_FOUND_MESSAGE,
  REVIEW_ERROR_MESSAGE,
  UNKNOWN_DECISION_MESSAGE,
  readReviewReply,
  type ReviewActionResult,
} from '@/lib/report/review-result'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { profileFacts } from '@/lib/workspace/client-profile'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readNicheReportById } from '@/lib/workspace/read-niche-report'

const GENERIC_ERROR = REVIEW_ERROR_MESSAGE
const NOT_FOUND = REPORT_NOT_FOUND_MESSAGE

/**
 * Validate the briefs that are not already current. **This spends money.**
 *
 * Returns rather than throws, and reports counts, so a reviewer can reconcile
 * what happened against what it cost: how many were checked, how many were
 * kept, and how many needed nothing.
 */
export async function requestBrandValidation(reportId: unknown): Promise<ReviewActionResult> {
  if (typeof reportId !== 'string' || reportId === '') {
    return { status: 'error', message: NOT_FOUND }
  }

  const workspace = await getOwnedWorkspace()
  if (workspace === null) return { status: 'error', message: NOT_FOUND }

  const result = await readNicheReportById(reportId)
  // Null is "the read failed"; `report: null` is "no such report you may see".
  // Different causes, and only the first is ours to apologise for.
  if (result === null) return { status: 'error', message: GENERIC_ERROR }
  if (result.report === null) return { status: 'refused', message: NOT_FOUND }

  const stored = await readBrandValidations(reportId)
  if (stored === null) return { status: 'error', message: GENERIC_ERROR }

  const profile = await readClientProfile()
  const report = result.report

  const outcome = await runBrandValidation({
    workspaceId: workspace.id,
    reportId,
    ideas: report.findings.firstVideos,
    profile,
    approvedFacts: profileFacts(profile, report.niche),
    stored,
  })

  if (outcome.refusedBecause !== null) {
    return { status: 'refused', message: capitalise(`${outcome.refusedBecause}.`) }
  }

  if (outcome.attempted === 0) {
    return { status: 'done', message: 'Every brief had already been checked, so nothing ran.' }
  }

  // Only on a real change. Revalidating after a no-op would re-render the
  // screen to show exactly what it already showed.
  revalidatePath(`/app/report/${reportId}`)

  if (outcome.saved === 0) {
    // Spent, and kept nothing. Said plainly, because the alternative — a
    // cheerful message over a failed run — is how a broken check becomes
    // invisible.
    const plural = outcome.attempted === 1 ? 'brief was' : 'briefs were'
    return {
      status: 'refused',
      message: `${outcome.attempted} ${plural} checked and none of the answers could be used. Nothing was stored.`,
    }
  }

  return {
    status: 'done',
    message: `${outcome.saved} of ${outcome.attempted} briefs checked and stored.`,
  }
}

export interface SubmitReviewInput {
  readonly reportId: unknown
  readonly briefRevision: unknown
  readonly brandRevision: unknown
  readonly policyVersion: unknown
  readonly decision: unknown
  readonly rationale: unknown
}

/**
 * Record a person's decision about one validated brief.
 *
 * Every field is validated here as well as inside the function, because a
 * server action's arguments arrive from the network: this is a system
 * boundary, and the function's own checks are the second line rather than the
 * first.
 *
 * **The revision is part of the submission, not looked up from the brief.**
 * That is what makes a decision about a brief which has since changed *fail*
 * rather than silently attach itself to the new text — the composite foreign
 * key has no row to point at, and `record_brand_review` says so in a sentence.
 */
export async function submitBrandReview(input: SubmitReviewInput): Promise<ReviewActionResult> {
  const reportId = asNonEmptyString(input.reportId)
  const briefRevision = asDigest(input.briefRevision)
  const brandRevision = asDigest(input.brandRevision)
  const policyVersion = asNonEmptyString(input.policyVersion)
  const rationale = asNonEmptyString(input.rationale)
  const decision = REVIEW_DECISIONS.find((allowed) => allowed === input.decision)

  if (reportId === null || briefRevision === null || brandRevision === null) {
    return { status: 'error', message: NOT_FOUND }
  }

  if (policyVersion === null || decision === undefined) {
    return { status: 'error', message: UNKNOWN_DECISION_MESSAGE }
  }

  if (rationale === null) {
    return { status: 'refused', message: RATIONALE_REQUIRED_MESSAGE }
  }

  const supabase = await createSupabaseServerClient()

  // No workspace id is passed. `record_brand_review` reaches the workspace
  // through the validation row and checks `is_member_of` itself, so a tampered
  // report id belonging to somebody else's studio is refused by the function —
  // with the same sentence as a missing one, so the attempt learns nothing
  // about whether the id was real.
  const { data, error } = await supabase.rpc('record_brand_review', {
    p_report_id: reportId,
    p_brief_revision: briefRevision,
    p_brand_revision: brandRevision,
    p_policy_version: policyVersion,
    p_decision: decision,
    p_rationale: rationale,
  })

  if (error) {
    // The code, not the message: a PostgREST error body can quote the statement
    // it refused, and this sentence is rendered to a person.
    console.error(`[brand-review] record_brand_review failed: ${error.code ?? 'unknown'}`)
    return { status: 'error', message: GENERIC_ERROR }
  }

  const reply = readReviewReply(data)
  if (reply.status !== 'done') return reply

  revalidatePath(`/app/report/${reportId}`)
  return reply
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

/** A revision is a SHA-256 hex digest, and the schema rejects anything else. */
function asDigest(value: unknown): string | null {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value) ? value : null
}

function capitalise(sentence: string): string {
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}
