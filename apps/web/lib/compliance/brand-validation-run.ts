/**
 * The only place a brand assessment is paid for (D168).
 *
 * ============================================================================
 * One module imports the provider, and it is this one
 * ============================================================================
 *
 * Before this, `read-report-view.ts` imported `anthropicClient` — so the module
 * every page render goes through was one line away from a bill. The containment
 * is the design: **the read path no longer imports a provider at all**, and a
 * function that cannot reach a client cannot charge for a page view. That is a
 * stronger guarantee than a comment asking nobody to add one, and it is the
 * property to protect if this file grows.
 *
 * Everything paid therefore funnels through `runBrandValidation`, which is
 * called only by an explicitly authorised validation event — never by a GET,
 * never by a render, never by the printed copy.
 *
 * ============================================================================
 * It validates only what is not already current
 * ============================================================================
 *
 * `unvalidatedBriefs` decides what to spend on, so a report whose briefs are
 * all current costs **nothing at all** — not one token, not a token count, not
 * even a ledger read. A second authorised validation of an unchanged report is
 * a no-op that says so in its counts.
 *
 * Three protections sit behind that, in descending order of how hard they are
 * to work around:
 *
 * 1. **`brand_validations_one_per_revision`** — a unique constraint. Two
 *    concurrent validations race to the same key and one loses at the database,
 *    which is the only layer where that race can be settled.
 * 2. **`unvalidatedBriefs`** — the filter above, which makes the race rare
 *    rather than normal.
 * 3. **`checkAgentSpend`** inside `assessBrand`, unchanged: the per-request cap
 *    and the running month total still refuse before a call is made.
 *
 * ============================================================================
 * Nothing about the assessment itself changed
 * ============================================================================
 *
 * This calls `checkBrandForBriefs` — the existing checker, with its existing
 * sequential ordering, its existing short-circuit when there is no brand data,
 * and its existing ledger writes. **No second assessor exists.** The only
 * addition is that a reply which parsed is stored on the way past, keyed by the
 * digest of what was sent.
 *
 * A reply that did **not** parse is not stored. The migration explains why: a
 * stored failure would freeze a transient one into a permanent "not checked".
 */

import 'server-only'

import { BRAND_MODEL } from './brand-assessor'
import { checkBrandForBriefs } from './brand-check'
import { brandRequirementsFor } from './brand-requirements'
import { saveBrandAssessment } from './brand-store'
import type { StoredBrandAssessment } from './brand-validation'
import { revisionFor, unvalidatedBriefs } from './brand-validation'

import { anthropicClient, hasAnthropicKey } from '../agents/anthropic-client'
import { createAgentServiceClient } from '../agents/service-client'
import type { VideoIdea } from '../scripts/video-idea'
import type { ClientProfile } from '../workspace/client-profile'

export interface RunValidationRequest {
  readonly workspaceId: string
  readonly reportId: string
  readonly ideas: readonly VideoIdea[]
  readonly profile: ClientProfile
  /** `profileFacts(profile, niche)` — the same list the snapshot re-verifies against. */
  readonly approvedFacts: readonly string[]
  /** What is already stored, so nothing current is paid for twice. */
  readonly stored: readonly StoredBrandAssessment[]
  readonly now?: Date
}

/**
 * What the run did, in numbers a reviewer can reconcile against a bill.
 *
 * `attempted` is how many paid calls were made; `saved` is how many produced a
 * reply worth keeping. The gap between them is failures, reported rather than
 * smoothed over — a run that attempted three and saved none spent money and
 * changed nothing, which is precisely the state somebody needs to see.
 */
export interface RunValidationOutcome {
  readonly attempted: number
  readonly saved: number
  /** Briefs already current. Not touched and not charged for. */
  readonly alreadyCurrent: number
  /** Set when the run did not start. Null when it ran, even if it saved nothing. */
  readonly refusedBecause: string | null
}

const NOTHING_DONE = {
  attempted: 0,
  saved: 0,
  alreadyCurrent: 0,
  refusedBecause: null,
} as const satisfies RunValidationOutcome

/**
 * Validate the briefs that are not already current, and store what parsed.
 *
 * Returns rather than throws. A missing key, a report with no briefs and a
 * fully current report are all ordinary answers with their own counts, not
 * faults — and a caller rendering any of them as an error would teach the
 * reader to distrust a control that is working.
 */
export async function runBrandValidation(
  request: RunValidationRequest,
): Promise<RunValidationOutcome> {
  const { workspaceId, reportId, ideas, profile, approvedFacts, stored } = request
  const now = request.now ?? new Date()

  if (ideas.length === 0) {
    return { ...NOTHING_DONE, refusedBecause: 'this report has no briefs' }
  }

  // The same derivation `checkBrandForBriefs` performs internally. Pure and
  // deterministic, so computing it here cannot disagree with what the assessor
  // is sent — and the revision digest has to be taken over the same object.
  const requirements = brandRequirementsFor(profile, approvedFacts)
  const pending = unvalidatedBriefs({ ideas, requirements, stored })
  const alreadyCurrent = ideas.length - pending.length

  if (pending.length === 0) {
    // The common case once a report has been validated once, and the whole
    // point of the exercise: no provider, no ledger read, no spend.
    return { ...NOTHING_DONE, alreadyCurrent }
  }

  // Checked before a client is constructed, so a keyless environment spends
  // nothing and says why rather than failing somewhere less legible.
  if (!hasAnthropicKey(process.env)) {
    return {
      ...NOTHING_DONE,
      alreadyCurrent,
      refusedBecause: 'there is no API key in this environment, so nothing was checked',
    }
  }

  const supabase = createAgentServiceClient()
  const toCheck: readonly VideoIdea[] = pending.map((entry) => entry.idea)

  const results = await checkBrandForBriefs({
    workspaceId,
    ideas: toCheck,
    profile,
    approvedFacts,
    client: anthropicClient(process.env),
    // The service role, because `agent_runs` and `brand_validations` are
    // written by the agent rather than by whoever is reading.
    supabase,
    env: process.env,
    now,
  })

  let saved = 0

  for (const idea of toCheck) {
    const assessment = results.get(idea)?.assessment ?? null

    // Null covers every failure `assessBrand` folds together — a provider
    // error, a timeout, a refusal, a spend cap, an unparseable reply — and none
    // of them is storable. The brief stays unvalidated, which fails closed.
    if (assessment === null) continue

    const outcome = await saveBrandAssessment(supabase, {
      workspaceId,
      reportId,
      ...revisionFor(idea, requirements),
      assessment,
      model: BRAND_MODEL,
    })

    if (outcome.saved) saved += 1
  }

  return { attempted: toCheck.length, saved, alreadyCurrent, refusedBecause: null }
}
