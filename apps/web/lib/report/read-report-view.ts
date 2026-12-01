/**
 * The snapshot's first real consumer: a stored report, read as a page.
 *
 * ============================================================================
 * What this closes
 * ============================================================================
 *
 * D163 built the snapshot and said plainly that **no route consumed it**. D164
 * built the view model and said the same. Two contracts with no caller is the
 * failure the directive names: a working contract is not a working product.
 *
 * This is the caller. One function, and every step in it is a step a customer
 * surface would otherwise have to get right on its own:
 *
 * 1. Take the stored report and the client profile, read elsewhere as the
 *    signed-in user so RLS decides the rows.
 * 2. Derive the approved facts **once**, and hand the same list to the brand
 *    check and to the snapshot. Two derivations of one list is how they drift.
 * 3. Run the brand check, which is asynchronous, and turn it into the
 *    synchronous seam the snapshot takes.
 * 4. Build the snapshot — validated, RD-10-guarded, deep-frozen.
 * 5. Map it to the view.
 *
 * **The order is the whole design.** The model call happens at step 3, outside
 * the snapshot, so the snapshot stays a single pure pass and "the report" is
 * not a thing that can differ between two renders of one report id.
 *
 * ============================================================================
 * Why the brand check can be skipped, and what that costs
 * ============================================================================
 *
 * `runBrandCheck: false` exists for one caller: a surface rendering the
 * labelled **sample** report, which is never publishable anyway and must not
 * spend money per page view. Skipping it yields `not-checked` for every brief,
 * the gate fails closed, and `isPublishable` is already false because
 * `isSample` is true. Nothing is hidden by the skip — it only avoids paying
 * for an answer that cannot change the outcome.
 *
 * For a real report the check runs: one model call per brief, per render. That
 * is the honest cost of a verdict bound to the brief revision rather than
 * cached against a stale one. If it becomes a problem the fix is to move the
 * check into the scan job and persist the verdict beside its brief — **not** to
 * cache it here, where the cache key would quietly have to decide what counts
 * as the same brief, which is the question the identity-keyed seam exists to
 * answer properly.
 */

import 'server-only'

import { anthropicClient, hasAnthropicKey } from '../agents/anthropic-client'
import { createAgentServiceClient } from '../agents/service-client'
import { brandCheckSeam, checkBrandForBriefs } from '../compliance/brand-check'
import type { CheckVerdict } from '../guarantee/gate'
import { GUARANTEE_POLICY_VERSION, GUARANTEE_TEXT } from '../guarantee/gate'
import type { VideoIdea } from '../scripts/video-idea'
import { profileFacts, type ClientProfile } from '../workspace/client-profile'
import type { StoredNicheReport } from '../workspace/read-niche-report'

import { buildReportSnapshot, type ReportSnapshot } from './snapshot'
import { reportView, type ReportView } from './view-model'

export interface ReportViewRequest {
  readonly workspaceId: string
  readonly report: StoredNicheReport
  readonly profile: ClientProfile
  /** True for `canned.ts`'s sample. Never publishable, whatever else is true. */
  readonly isSample: boolean
  /**
   * Run the brand check. Defaults to true.
   *
   * False only for the sample — see the module note. A real report rendered
   * with this false is a report whose briefs are all `not-checked`, which is
   * correct but is not what a paying client is owed.
   */
  readonly runBrandCheck?: boolean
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
  readonly now?: Date
}

/** One brief a person still has to read, and the reason in their words. */
export interface ReviewItem {
  readonly briefId: string
  readonly reason: string
}

export interface ReportViewResult {
  readonly view: ReportView
  readonly snapshot: ReportSnapshot
  /**
   * The briefs awaiting a person.
   *
   * Surfaced rather than left inside the snapshot, because the first
   * supervised clients are reviewed by hand and a reviewer needs a list with
   * reasons rather than a boolean.
   */
  readonly awaitingReview: readonly ReviewItem[]
}

/**
 * Read one stored report as a page.
 *
 * Throws nothing. A brand check that cannot run leaves the gate exactly where
 * it was; a report with no briefs produces a view whose `first-videos`
 * component is omitted with a typed reason. Both are states the view model
 * already renders.
 */
export async function readReportView(request: ReportViewRequest): Promise<ReportViewResult> {
  const { workspaceId, report, profile, isSample } = request
  const now = request.now ?? new Date()
  const ideas = report.findings.firstVideos

  // Derived once. The brand check and the snapshot must agree about what the
  // client approved, or a brief could pass one and fail the other on the same
  // sentence.
  const approvedFacts = profileFacts(profile, report.niche)

  const brand = await brandCheckFor({
    workspaceId,
    ideas,
    profile,
    approvedFacts,
    reportId: report.id,
    enabled: request.runBrandCheck ?? true,
    now,
  })

  const snapshot = buildReportSnapshot({
    reportId: report.id,
    niche: report.niche,
    findings: report.findings,
    firstVideos: ideas,
    approvedFacts,
    profileFitByFormat: fitByFormat(report),
    brandCheck: brand.seam,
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

  return { view, snapshot, awaitingReview: brand.awaitingReview }
}

interface BrandCheckOutcome {
  readonly seam: ((idea: VideoIdea) => CheckVerdict) | undefined
  readonly awaitingReview: readonly ReviewItem[]
}

/**
 * Run the brand check, or say honestly that it did not run.
 *
 * `undefined` is returned rather than a seam that answers `not-checked`, so
 * the snapshot's own existing branch is the one that fires and the absence
 * stays traceable to the line that has always carried it.
 */
async function brandCheckFor(input: {
  readonly workspaceId: string
  readonly ideas: readonly VideoIdea[]
  readonly profile: ClientProfile
  readonly approvedFacts: readonly string[]
  readonly reportId: string
  readonly enabled: boolean
  readonly now: Date
}): Promise<BrandCheckOutcome> {
  if (!input.enabled || input.ideas.length === 0) {
    return { seam: undefined, awaitingReview: [] }
  }

  // No key means no check, and the gate refuses. The alternative — a local
  // environment where every brief silently passes — is the failure mode the
  // whole module was built to avoid.
  if (!hasAnthropicKey(process.env)) {
    return { seam: undefined, awaitingReview: [] }
  }

  const results = await checkBrandForBriefs({
    workspaceId: input.workspaceId,
    ideas: input.ideas,
    profile: input.profile,
    approvedFacts: input.approvedFacts,
    client: anthropicClient(process.env),
    // The service role, because `agent_runs` is written by the agent rather
    // than by the reader, and the log must not depend on the viewer's RLS.
    supabase: createAgentServiceClient(),
    env: process.env,
    now: input.now,
  })

  const awaitingReview = input.ideas
    .map((idea, index) => ({ idea, index }))
    .filter(({ idea }) => results.get(idea)?.needsHumanReview === true)
    .map(({ idea, index }) => ({
      // The id the snapshot mints for the same brief, so a reviewer can match
      // a line here to a brief on the page without a second convention.
      briefId: idea.handoff?.briefId ?? `${input.reportId}:${index}`,
      reason: results.get(idea)?.summary ?? 'The brand check did not complete.',
    }))

  return { seam: brandCheckSeam(results), awaitingReview }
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
