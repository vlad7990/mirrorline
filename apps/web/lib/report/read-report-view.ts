/**
 * A stored report, read as a page — and it can no longer spend money (D168).
 *
 * ============================================================================
 * What changed, and why it is the whole point of the file
 * ============================================================================
 *
 * This module used to run the brand check itself, and said so plainly:
 *
 * > For a real report the check runs: one model call per brief, per render.
 * > That is the honest cost of a verdict bound to the brief revision rather
 * > than cached against a stale one.
 *
 * The honesty was right and the cost was not. Opening a report, refreshing it,
 * expanding a brief or printing it each billed a fresh assessment of text that
 * had not changed — three briefs and four page views is twelve paid calls and
 * one actual question.
 *
 * So **the provider is gone from this module.** It imports no client, takes no
 * client, and is now **synchronous**. A function that cannot `await` cannot
 * await a provider; that is a property the compiler enforces rather than a
 * comment asking nobody to add one, and it is the property to protect if this
 * file grows. Everything paid lives in `brand-validation-run.ts`, reached only
 * by an explicitly authorised validation event.
 *
 * The same old note named the correct fix and warned against the wrong one —
 * a cache here, "where the cache key would quietly have to decide what counts
 * as the same brief". `brand-validation.ts` answers that question explicitly:
 * the key is a digest of the exact bytes the paid call saw, so a stored
 * assessment is reused only for text that is byte-for-byte what was assessed.
 *
 * ============================================================================
 * The order is still the design
 * ============================================================================
 *
 * 1. Derive the approved facts **once**, and hand the same list to the
 *    requirements and to the snapshot. Two derivations of one list is how they
 *    drift.
 * 2. Derive the brand requirements from that list — the same pure function the
 *    assessor's prompt was built from, so a revision taken here matches the one
 *    taken when the call was made.
 * 3. Rehydrate the stored assessments into verdicts, dropping any whose
 *    revision does not match. **No provider, no await.**
 * 4. Build the snapshot — validated, RD-10-guarded, deep-frozen.
 * 5. Map it to the view, and assemble what a reviewer has to look at.
 *
 * ============================================================================
 * A brief with no current assessment fails closed, and that is not a bug
 * ============================================================================
 *
 * `brandChecksFromStored` omits it, the seam answers `not-checked`, the gate
 * refuses it, and `isPublishable` is false. The report still renders
 * completely — the briefs, the formats, the cadence are all there — and the
 * `reviewStates` list says which briefs need a validation and why.
 *
 * That is the correct behaviour for a report nobody has paid to check, and it
 * is what makes an authorised validation an explicit act rather than a side
 * effect of somebody opening a page.
 */

import { brandCheckSeam } from '../compliance/brand-check'
import { brandRequirementsFor } from '../compliance/brand-requirements'
import type { BrandReviewRecord } from '../compliance/brand-review'
import type { StoredBrandAssessment } from '../compliance/brand-validation'
import { brandChecksFromStored } from '../compliance/brand-validation'
import { GUARANTEE_POLICY_VERSION, GUARANTEE_TEXT } from '../guarantee/gate'
import { profileFacts, type ClientProfile } from '../workspace/client-profile'
import type { StoredNicheReport } from '../workspace/read-niche-report'

import { reviewStates, type BriefReviewState } from './review-state'
import { buildReportSnapshot, type ReportSnapshot } from './snapshot'
import { reportView, type ReportView } from './view-model'

export interface ReportViewRequest {
  readonly report: StoredNicheReport
  readonly profile: ClientProfile
  /** True for `canned.ts`'s sample. Never publishable, whatever else is true. */
  readonly isSample: boolean
  /**
   * The assessments already stored for this report.
   *
   * Read by the caller, from `readBrandValidations`. Passed in rather than
   * fetched here for one reason that matters: a module with no database access
   * and no provider access cannot acquire either by accident, and this is the
   * module every render goes through.
   *
   * Defaults to empty, which means every brief is `not-checked` and the gate
   * refuses — the fail-closed answer, and the right one for a caller that has
   * not read the store.
   */
  readonly stored?: readonly StoredBrandAssessment[]
  /** The decisions people have recorded, newest first. Defaults to none. */
  readonly reviews?: readonly BrandReviewRecord[]
  /**
   * Show the refund guarantee as an active promise. Defaults to false.
   *
   * Held while the commercial release is held — `ReportViewInput`'s note
   * carries the reasoning. Threaded through rather than hard-coded here so the
   * surfaces allowed to show it (local development, a labelled fixture
   * demonstration, internal review, an authorised preview) say so at their own
   * call site, where somebody reading that file can see the choice.
   */
  readonly guaranteeReleased?: boolean
}

export interface ReportViewResult {
  readonly view: ReportView
  readonly snapshot: ReportSnapshot
  /**
   * Every brief, with where it stands for a reviewer.
   *
   * The whole list rather than only the outstanding ones: a panel showing three
   * briefs of which one needs attention is more honest than a panel showing one
   * brief, and `awaitingReview`/`awaitingValidation` narrow it for the callers
   * that want a count.
   */
  readonly reviewStates: readonly BriefReviewState[]
}

/**
 * Read one stored report as a page.
 *
 * Throws nothing, awaits nothing, and spends nothing.
 */
export function readReportView(request: ReportViewRequest): ReportViewResult {
  const { report, profile, isSample } = request
  const ideas = report.findings.firstVideos
  const stored = request.stored ?? []
  const reviews = request.reviews ?? []

  // Derived once. The requirements and the snapshot must agree about what the
  // client approved, or a brief could pass one and fail the other on the same
  // sentence.
  const approvedFacts = profileFacts(profile, report.niche)
  const requirements = brandRequirementsFor(profile, approvedFacts)

  const results = brandChecksFromStored({ ideas, requirements, stored })

  const snapshot = buildReportSnapshot({
    reportId: report.id,
    niche: report.niche,
    findings: report.findings,
    firstVideos: ideas,
    approvedFacts,
    profileFitByFormat: fitByFormat(report),
    // Always supplied. An idea absent from the results gets `not-checked` from
    // the seam, which is the same answer the snapshot's own `undefined` branch
    // gives — so there is one path rather than two that have to agree.
    brandCheck: brandCheckSeam(results),
    isSample,
  })

  const view = reportView({
    snapshot,
    brandName: profile.brandName,
    serviceArea: profile.serviceArea,
    // As stored. Formatting a date is the renderer's job, and inventing one
    // when a scan never completed would date a report to the page view.
    scannedAt: report.completedAt,
    guaranteeText: GUARANTEE_TEXT,
    guaranteePolicyVersion: GUARANTEE_POLICY_VERSION,
    // The ladder stays held pending commercial readiness. The report renders
    // completely without it, which is the point of the omission being typed.
    offerLadderReleased: false,
    // And so does the guarantee, for the same reason and through the same
    // mechanism. The gate still ran — `snapshot.guarantee` above — so what is
    // held is the promise on the page, never the rule behind it.
    guaranteeReleased: request.guaranteeReleased ?? false,
  })

  return {
    view,
    snapshot,
    reviewStates: reviewStates({
      reportId: report.id,
      ideas,
      requirements,
      stored,
      reviews,
      results,
    }),
  }
}

/**
 * Why each format suits this client, by format name.
 *
 * Read off the findings the scan stored rather than recomputed, because the
 * fit sentence is the scan's own claim about this client (`fitReason`) and a
 * second opinion formed here would be a different claim wearing the same
 * label.
 */
function fitByFormat(report: StoredNicheReport): Readonly<Record<string, string | null>> {
  const entries = report.findings.topFormats.map(
    (format) => [format.name, format.fitReason] as const,
  )

  return Object.fromEntries(entries)
}
