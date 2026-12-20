import { EmptyState } from '@mirrorline/ui'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ReportDocument } from '@/components/report/report-document'
import { readReportView } from '@/lib/report/read-report-view'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readNicheReportById } from '@/lib/workspace/read-niche-report'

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
 * Why it is dynamic, and why that is not a performance oversight
 * ============================================================================
 *
 * The brand check runs per render (see `read-report-view.ts`), so this page
 * cannot be cached without caching a compliance verdict against a brief that
 * may since have been edited. A stale `passed` is the one thing the brand-check
 * design exists to prevent, so the page is dynamic on purpose. If it needs to
 * get cheaper, the verdict moves into the scan job — not into a cache key here.
 */

export const metadata: Metadata = {
  title: 'Your Niche Scan report',
  description: 'What is working in your niche, and the videos to film first.',
}

/** The brand check is a model call per brief; a cached page would cache it. */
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

  const { view, snapshot } = await readReportView({
    workspaceId: workspace.id,
    report: result.report,
    profile,
    // A report read from the client's own rows is never the canned sample. The
    // sample is labelled by whichever surface renders `SAMPLE_REPORT`, and it
    // has no stored id to arrive here under.
    isSample: false,
  })

  return (
    <div className="flex flex-col gap-4">
      {/* The report's teaser, one click away (D181). Print-hidden: it is
          navigation, not part of the document a client receives. */}
      <p className="m-0 print:hidden">
        <Link
          className="text-meta font-medium text-accent"
          href={`/app/report/${reportId}/shortlist`}
          prefetch={false}
        >
          Open the free shortlist for this scan →
        </Link>
      </p>
      <ReportDocument snapshot={snapshot} timeZone={workspace.timezone} view={view} />
    </div>
  )
}
