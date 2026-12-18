/**
 * /niche-scan/sample — what you actually get, step by step (D179).
 *
 * This page used to draw its own report: fit scores, views per follower, five
 * recipes. None of that is what the scan produces or the $79 report contains
 * (D164, D177), so the page taught visitors to expect a document they would
 * not receive. It now renders **the real components** on the labelled sample
 * findings in `canned.ts`:
 *
 * 1. `ShortlistDocument` — the free Niche Shortlist, from
 *    `shortlistFromFindings`.
 * 2. `ReportDocument` — the $79 report, through `readReportView`, exactly as a
 *    client's renders, with `isSample: true` and the brand check off (no model
 *    call per page view; the sample is never publishable anyway).
 *
 * The same fictional account runs through both, so the page shows the ladder
 * itself: the shortlist names the formats, the report writes the briefs.
 *
 * Nothing here can show the guarantee: `readReportView` holds it unless a
 * caller passes `guaranteeReleased`, and this caller does not (D167).
 * Every source in the sample is an `example.com` address and says
 * "Sample data — not a real source", which `synthetic-guard.ts` keeps out of
 * any customer report.
 */

import type { Metadata } from 'next'
import * as React from 'react'

import { HeroInset, InsetCycle } from '@/components/marketing/kit/hero-inset'
import { PAGE_CTAS, PageCta } from '@/components/marketing/kit/page-cta'
import { PageHeroFrames } from '@/components/marketing/kit/page-hero-frames'
import { PAGE_HERO_FRAMES, allocateFrames } from '@/components/marketing/kit/page-media'
import { SampleDataLabel, Section, SectionHeading } from '@/components/marketing/primitives'
import { ReportDocument } from '@/components/report/report-document'
import { ShortlistDocument } from '@/components/shortlist/shortlist-document'
import { SAMPLE_REPORT } from '@/lib/niche-scan/canned'
import { readReportView } from '@/lib/report/read-report-view'
import { shortlistFromFindings } from '@/lib/shortlist/shortlist'
import { EMPTY_PROFILE } from '@/lib/workspace/client-profile'
import type { StoredNicheReport } from '@/lib/workspace/read-niche-report'

/** Three for the wall, three for the corner card. 19 v3 §hero, D69. */
const [WALL_FRAMES = [], INSET_FRAMES = []] = allocateFrames(
  [3, 3],
  PAGE_HERO_FRAMES['niche-scan-sample'].offset,
)

/** Chosen because it is nobody's idea of a social-media business. */
const SAMPLE_NICHE = 'a fictional two-person bookkeeping practice'

/** The stored-report shape the studio reads, wrapped round the canned findings. */
const SAMPLE_STORED_REPORT: StoredNicheReport = {
  id: 'sample-report',
  niche: 'A fictional two-person bookkeeping practice',
  status: 'complete',
  createdAt: '2026-11-10T09:00:00Z',
  completedAt: '2026-11-10T09:00:00Z',
  error: null,
  findings: SAMPLE_REPORT,
}

export const metadata: Metadata = {
  title: 'Sample Niche Shortlist and report',
  description:
    'What you actually get: the free Niche Shortlist, then the $79 Niche Scan report, shown for a fictional account. Everything on this page is sample data.',
}

export default async function SampleScanPage() {
  const shortlist = shortlistFromFindings({
    findings: SAMPLE_REPORT,
    preparedFor: SAMPLE_NICHE,
    isSample: true,
  })

  const { view, snapshot } = await readReportView({
    workspaceId: 'sample',
    report: SAMPLE_STORED_REPORT,
    profile: EMPTY_PROFILE,
    isSample: true,
    runBrandCheck: false,
  })

  return (
    <>
      <PageHeroFrames
        eyebrow="Sample"
        title={
          <>
            What you actually get, <span className="gold-phrase">step by step.</span>
          </>
        }
        lead="One fictional account, run through both steps: first the free Niche Shortlist, then the $79 report it leads to. These are the same documents a client receives, drawn by the same code. Every post, source and date on this page is sample data."
        frames={WALL_FRAMES}
        inset={
          <HeroInset caption="Three frames, as invented as the account">
            <InsetCycle frames={INSET_FRAMES} />
          </HeroInset>
        }
      />

      <Section aria-labelledby="shortlist-heading">
        <SectionHeading
          id="shortlist-heading"
          eyebrow="Step 1 · Free"
          rail
          title={
            <>
              The Niche Shortlist. <span className="gold-phrase">What is growing.</span>
            </>
          }
          headingClassName="text-site-h2 font-serif"
          lead="Up to three formats, each with a public post that shows it, our pick of where to start, and one sample recipe. One page, within three business days."
          aside={<SampleDataLabel />}
        />
        <div className="mt-10 max-w-[56rem]">
          <ShortlistDocument shortlist={shortlist} />
        </div>
      </Section>

      <Section tone="subtle" aria-labelledby="report-heading">
        <SectionHeading
          id="report-heading"
          eyebrow="Step 2 · $79"
          rail
          title={
            <>
              The Niche Scan report. <span className="gold-phrase">What you film.</span>
            </>
          }
          headingClassName="text-site-h2 font-serif"
          lead="The same formats, researched in full and written up as briefs you can film. This is the report exactly as a client reads it, in 24–48 hours, with a 15-minute walkthrough."
          aside={<SampleDataLabel />}
        />
        <div className="mt-10 max-w-[56rem] rounded-xl border border-border bg-surface p-6 sm:p-10">
          <ReportDocument snapshot={snapshot} timeZone={null} view={view} />
        </div>
      </Section>

      <Section size="md" aria-labelledby="caveat-heading">
        <SectionHeading
          id="caveat-heading"
          eyebrow="What this is not"
          title="A plan, not a prediction"
          headingClassName="text-site-h2 font-serif"
        />
        <p className="mt-6 mb-0 max-w-[72ch] text-body text-text-muted">
          Neither document tells you how many followers or leads you will get, because nobody can
          honestly say that about an audience they have not met. They tell you what is working in
          your niche now, with the posts that show it, and how we would make it yours. Your own
          targets come later, from a fourteen-day baseline of your actual account, and you approve
          them.
        </p>
      </Section>

      <PageCta cta={PAGE_CTAS['niche-scan-sample']} />
    </>
  )
}
