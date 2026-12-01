import { EmptyState } from '@mirrorline/ui'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { BriefReview } from '@/components/report/brief-review'
import { ReportDocument } from '@/components/report/report-document'
import {
  brandRequirementsFor,
  hasBrandData,
  requirementsBrief,
} from '@/lib/compliance/brand-requirements'
import { readBrandReviews, readBrandValidations } from '@/lib/compliance/brand-store'
import { readReportView } from '@/lib/report/read-report-view'
import { profileFacts } from '@/lib/workspace/client-profile'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readNicheReportById } from '@/lib/workspace/read-niche-report'

import { requestBrandValidation, submitBrandReview } from './review-actions'

/**
 * The $79 report, at a URL that names it.
 *
 * ============================================================================
 * The first route that consumes the snapshot
 * ============================================================================
 *
 * D163 and D164 both recorded, in their own words, that nothing consumed the
 * frozen snapshot or the view model. This is the route that does, through
 * `readReportView`: read, brand-check, freeze, map, draw. Every rule about
 * what belongs on the page lives in the view model; this file decides who may
 * see it and what to say when there is nothing to show.
 *
 * ============================================================================
 * Three outcomes, and they must not look alike
 * ============================================================================
 *
 * The same three every read in this app keeps apart, and here the middle one
 * carries real weight:
 *
 * 1. **The read failed** (`null`) — our problem, said as ours. A failure that
 *    rendered as "no report" would tell a client we researched their niche and
 *    found nothing, which is a statement about their business.
 * 2. **No such report you may see** (`report: null`) — a 404. RLS already
 *    scoped the row, so an id from another workspace lands here, and it is
 *    deliberately indistinguishable from an id that does not exist: telling
 *    the two apart would confirm another workspace's report exists.
 * 3. **A report** — rendered.
 *
 * ============================================================================
 * Rendering this page is free (D168)
 * ============================================================================
 *
 * It used not to be. The brand check ran inside `readReportView`, one model
 * call per brief per render, so a refresh cost money and this note used to
 * explain why that was the honest price of a fresh verdict.
 *
 * It no longer runs here. `readReportView` is **synchronous**, imports no
 * provider, and is handed the stored assessments this function reads from
 * `brand_validations` — reused only where the revision digest matches the brief
 * byte for byte. A brief with no current assessment is `not-checked`, the gate
 * refuses it, and the review panel says which briefs need checking and why.
 *
 * The paid call lives in `review-actions.ts` and happens when somebody presses
 * a button that says so.
 *
 * It stays `force-dynamic` for a different and smaller reason: the page reads
 * four per-user tables through RLS, and a cached render would be one user's
 * rows served to the next.
 */

export const metadata: Metadata = {
  title: 'Your Niche Scan report',
  description: 'What is working in your niche, and the videos to film first.',
}

/** Per-user rows through RLS. A cached render would be somebody else's report. */
export const dynamic = 'force-dynamic'

export default async function ReportPage({
  params,
}: {
  readonly params: Promise<{ readonly reportId: string }>
}) {
  const { reportId } = await params

  const workspace = await getOwnedWorkspace()
  if (workspace === null) notFound()

  const result = await readNicheReportById(reportId)

  if (result === null) {
    return (
      <EmptyState
        description="We could not load this report just now. This is a problem at our end rather than with your niche — try again in a moment."
        title="We could not open your report"
      />
    )
  }

  if (result.report === null) notFound()

  const profile = await readClientProfile()

  // Read, never produced. A null read is the failure case and is treated as
  // "nothing stored" rather than as an outage, because the report itself is
  // readable either way — and every brief then shows as unchecked, which fails
  // closed and is honest about what we know.
  const [stored, reviews] = await Promise.all([
    readBrandValidations(reportId),
    readBrandReviews(reportId),
  ])

  const { view, snapshot, reviewStates } = readReportView({
    report: result.report,
    profile,
    // A report read from the client's own rows is never the canned sample. The
    // sample is labelled by whichever surface renders `SAMPLE_REPORT`, and it
    // has no stored id to arrive here under.
    isSample: false,
    stored: stored ?? [],
    reviews: reviews ?? [],
  })

  // The same derivation the assessor's prompt was built from, so the panel
  // shows the reviewer the words the check was actually given rather than a
  // second summary of the profile.
  const requirements = brandRequirementsFor(profile, profileFacts(profile, result.report.niche))

  return (
    <div className="space-y-10">
      <ReportDocument snapshot={snapshot} timeZone={workspace.timezone} view={view} />

      {/* Below the report, and outside its print region: this is our working
          surface, not part of the document a client would send on. */}
      <BriefReview
        onReview={submitBrandReview}
        onValidate={requestBrandValidation}
        reportId={reportId}
        requirements={hasBrandData(requirements) ? requirementsBrief(requirements) : null}
        states={reviewStates}
      />
    </div>
  )
}
