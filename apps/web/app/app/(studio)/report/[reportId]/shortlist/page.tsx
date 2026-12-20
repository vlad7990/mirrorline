/**
 * /app/report/[reportId]/shortlist — the free Niche Shortlist for one scan (D179).
 *
 * The operator's template. Master §2.1 delivers the teaser by hand: run the
 * scan, open this page, read it, save it as a PDF and email it. It reads the
 * same stored findings as the $79 report next door and renders them through
 * `shortlistFromFindings`, so the shortlist can never promise a format the
 * report would not then develop.
 *
 * Same access rule as the report page: the signed-in owner's workspace, and
 * that report, or not found. No model call: the shortlist has no briefs, so
 * there is nothing for the brand check to check.
 */

import { EmptyState } from '@mirrorline/ui'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ShortlistDocument } from '@/components/shortlist/shortlist-document'
import { PrintButton } from '@/components/studio/print-button'
import { shortlistFromFindings } from '@/lib/shortlist/shortlist'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readNicheReportById } from '@/lib/workspace/read-niche-report'

export const metadata: Metadata = {
  title: 'Your Niche Shortlist',
  description: 'What is growing in your niche, and where to start.',
}

export const dynamic = 'force-dynamic'

export default async function ShortlistPage({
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
        description="We could not load this scan just now. Try again in a moment."
        title="We could not open the shortlist"
      />
    )
  }
  if (result.report === null) notFound()

  const profile = await readClientProfile()
  const shortlist = shortlistFromFindings({
    findings: result.report.findings,
    preparedFor: result.report.niche,
    brandName: profile.brandName,
    isSample: false,
  })

  return (
    <div className="mx-auto flex max-w-[56rem] flex-col gap-4">
      <div className="flex items-center justify-between gap-4 print:hidden">
        <Link
          className="text-meta font-medium text-accent"
          href={`/app/report/${reportId}`}
          prefetch={false}
        >
          ← The full report
        </Link>
        <PrintButton />
      </div>
      <div data-print-region>
        <ShortlistDocument headingLevel="h1" shortlist={shortlist} />
      </div>
    </div>
  )
}
