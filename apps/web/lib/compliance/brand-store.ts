/**
 * Where brand assessments and the decisions about them are kept (D168).
 *
 * ============================================================================
 * Two clients, and which one asks what
 * ============================================================================
 *
 * | Operation | Client | Why |
 * |---|---|---|
 * | read validations | the signed-in user | RLS scopes the rows, so there is no workspace id to pass and none to get wrong |
 * | read reviews | the signed-in user | same policy, same reason |
 * | write a validation | the **service role** | the agent produced it, like every `agent_runs` row; the record must not depend on the viewer |
 * | write a review | `record_brand_review` | a person's decision, through a definer function that checks membership first |
 *
 * That split is the one `read-niche-report.ts` and `ledger.ts` already make, and
 * it is what makes workspace isolation a property of the policy rather than of
 * a filter somebody remembered to add.
 *
 * ============================================================================
 * jsonb is parsed, never cast
 * ============================================================================
 *
 * `assessment` comes back as `unknown`, and it is handed to **`parseAssessment`
 * — the assessor's own validator** rather than to a second one written here.
 * The round trip through `JSON.stringify` to reuse it costs microseconds and
 * buys the property that matters: a stored assessment today's parser would
 * reject is not displayed today either, so the reader and the writer cannot
 * drift apart. `read-niche-report.ts` reuses the scan's parser for the same
 * reason and puts it better — a row that would not have been accepted is not
 * shown.
 *
 * A row that fails to parse is **dropped, not defaulted**. A half-understood
 * assessment is worse than none, because the parts we did understand would be
 * acted on; and a dropped row is an absent assessment, which fails closed.
 *
 * ============================================================================
 * Null means the read failed. Empty means nothing is stored
 * ============================================================================
 *
 * The distinction every read in this app keeps. Here it decides whether a
 * client is told "we could not check this" or "this has not been checked" —
 * different sentences, and an outage rendered as the second would be us
 * blaming the data for our own failure.
 */

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { parseAssessment } from './brand-assessor'
import type { BrandReviewRecord } from './brand-review'
import { REVIEW_DECISIONS } from './brand-review'
import type { BrandRevision, StoredBrandAssessment } from './brand-validation'

import { createSupabaseServerClient } from '../supabase/server-client'

const VALIDATION_COLUMNS = 'brief_revision, brand_revision, policy_version, assessment, model'
const REVIEW_COLUMNS =
  'brief_revision, brand_revision, policy_version, decision, rationale, reviewed_by, reviewed_at'

interface ValidationRow {
  readonly brief_revision: string
  readonly brand_revision: string
  readonly policy_version: string
  readonly assessment: unknown
  readonly model: string
}

interface ReviewRow {
  readonly brief_revision: string
  readonly brand_revision: string
  readonly policy_version: string
  readonly decision: string
  readonly rationale: string
  readonly reviewed_by: string | null
  readonly reviewed_at: string
}

/**
 * Every assessment stored for one report.
 *
 * No workspace id: `brand_validations_select_members` scopes the rows, so a
 * report id belonging to another workspace returns nothing rather than a
 * permission error somebody had to remember to raise.
 */
export async function readBrandValidations(
  reportId: string,
): Promise<readonly StoredBrandAssessment[] | null> {
  const supabase = await createSupabaseServerClient()

  const result = await supabase
    .from('brand_validations')
    .select(VALIDATION_COLUMNS)
    .eq('report_id', reportId)

  if (result.error) {
    console.error('[brand-check] could not read the stored validations', result.error.message)
    return null
  }

  return ((result.data ?? []) as readonly ValidationRow[]).flatMap(parseValidationRow)
}

/** A row, or nothing. Dropped rather than defaulted — see the module note. */
function parseValidationRow(row: ValidationRow): readonly StoredBrandAssessment[] {
  const assessment = parseAssessment(JSON.stringify(row.assessment))
  if (assessment === null) return []

  return [
    {
      briefRevision: row.brief_revision,
      brandRevision: row.brand_revision,
      policyVersion: row.policy_version,
      assessment,
    },
  ]
}

/**
 * Every review stored for one report, newest first.
 *
 * The table is append-only, so "newest first" is what makes the first match the
 * decision in force. The ordering is part of the contract rather than a
 * convenience.
 */
export async function readBrandReviews(
  reportId: string,
): Promise<readonly BrandReviewRecord[] | null> {
  const supabase = await createSupabaseServerClient()

  const result = await supabase
    .from('brand_reviews')
    .select(REVIEW_COLUMNS)
    .eq('report_id', reportId)
    .order('reviewed_at', { ascending: false })

  if (result.error) {
    console.error('[brand-check] could not read the reviews', result.error.message)
    return null
  }

  return ((result.data ?? []) as readonly ReviewRow[]).flatMap(parseReviewRow)
}

function parseReviewRow(row: ReviewRow): readonly BrandReviewRecord[] {
  // The column has a check constraint, so an unknown value means somebody
  // widened the constraint without widening this list. Dropped rather than
  // rendered as an unrecognised string, which a reviewer would read as a
  // decision they did not make.
  const decision = REVIEW_DECISIONS.find((allowed) => allowed === row.decision)
  if (decision === undefined) return []

  return [
    {
      briefRevision: row.brief_revision,
      brandRevision: row.brand_revision,
      policyVersion: row.policy_version,
      decision,
      rationale: row.rationale,
      reviewedBy: row.reviewed_by,
      reviewedAt: row.reviewed_at,
    },
  ]
}

export interface SaveValidationRequest extends BrandRevision {
  readonly workspaceId: string
  readonly reportId: string
  readonly assessment: unknown
  readonly model: string
}

export interface SaveOutcome {
  readonly saved: boolean
  readonly reason: string | null
}

/**
 * Store one assessment. Idempotent, and the database is what makes it so.
 *
 * `brand_validations_one_per_revision` means a second write for the same
 * revision cannot create a row, so a double-submitted validation, a retry after
 * a dropped response, and two authorised validations racing each other all end
 * with exactly one row. `ignoreDuplicates` turns the resulting conflict into a
 * no-op rather than an error, because a conflict here is the protection
 * working.
 *
 * **Only ever called with an assessment that parsed.** `assessment` is
 * `not null` in the schema, so a failed call cannot be stored at all — the
 * migration's note explains why a stored failure would be worse than none.
 *
 * Takes the client rather than creating one: the caller is the validation
 * runner, which already holds the service-role client it logs `agent_runs`
 * through, and two clients in one operation is two chances for one of them to
 * be the wrong one.
 */
export async function saveBrandAssessment(
  supabase: SupabaseClient,
  request: SaveValidationRequest,
): Promise<SaveOutcome> {
  const { error } = await supabase.from('brand_validations').upsert(
    {
      workspace_id: request.workspaceId,
      report_id: request.reportId,
      brief_revision: request.briefRevision,
      brand_revision: request.brandRevision,
      policy_version: request.policyVersion,
      assessment: request.assessment,
      model: request.model,
    },
    {
      onConflict: 'report_id,brief_revision,brand_revision,policy_version',
      ignoreDuplicates: true,
    },
  )

  if (error) {
    // The code, not the message: a PostgREST body can quote the statement it
    // refused, and this travels towards a screen.
    console.error(`[brand-check] could not store the assessment: ${error.code ?? 'unknown'}`)
    return { saved: false, reason: 'the assessment could not be stored' }
  }

  return { saved: true, reason: null }
}
