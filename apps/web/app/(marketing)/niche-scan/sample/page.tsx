/**
 * /niche-scan/sample — what you actually get, step by step (D179).
 *
 * This page used to draw its own report: fit scores, views per follower, five
 * recipes. None of that is what the scan produces or the $79 report contains
 * (D164, D177), so the page taught visitors to expect a document they would
 * not receive. Now:
 *
 * 1. **The shortlist is real.** `ShortlistDocument`, from
 *    `shortlistFromFindings` on the labelled sample findings in `canned.ts` —
 *    the same component and function the operator's route uses for a client.
 * 2. **The report is described, not drawn.** Its sections, in reading order,
 *    and its deliverables from the price list. See `REPORT_SECTIONS` for why
 *    the stub is not rendered here.
 *
 * Every source in the sample is an `example.com` address labelled
 * "Sample data — not a real source", which `synthetic-guard.ts` keeps out of
 * any customer report.
 */

import type { Metadata } from 'next'
import * as React from 'react'

import { HeroInset, InsetCycle } from '@/components/marketing/kit/hero-inset'
import { PAGE_CTAS, PageCta } from '@/components/marketing/kit/page-cta'
import { PageHeroFrames } from '@/components/marketing/kit/page-hero-frames'
import { PAGE_HERO_FRAMES, allocateFrames } from '@/components/marketing/kit/page-media'
import { REPORT_TIER } from '@/components/marketing/pricing-tiers'
import { SampleDataLabel, Section, SectionHeading } from '@/components/marketing/primitives'
import { ReportDocument } from '@/components/report/report-document'
import { ShortlistDocument } from '@/components/shortlist/shortlist-document'
import { SAMPLE_REPORT } from '@/lib/niche-scan/canned'
import { readReportView } from '@/lib/report/read-report-view'
import { readShowcaseReport } from '@/lib/report/showcase'
import { shortlistFromFindings } from '@/lib/shortlist/shortlist'

/** Three for the wall, three for the corner card. 19 v3 §hero, D69. */
const [WALL_FRAMES = [], INSET_FRAMES = []] = allocateFrames(
  [3, 3],
  PAGE_HERO_FRAMES['niche-scan-sample'].offset,
)

/** Chosen because it is nobody's idea of a social-media business. */
const SAMPLE_NICHE = 'a fictional two-person bookkeeping practice'

/**
 * The $79 report, section by section, in the order a client reads it.
 *
 * Listed rather than rendered (D179). `canned.ts`'s sample deliberately keeps
 * its briefs incomplete (RD-10: "a complete sample is one refactor away from
 * being delivered as a real one"), so `ReportDocument` on it shows "0 of them
 * complete" and placeholder findings — honest in the studio, broken on a
 * sales page. Until a complete labelled sample exists, or SPIK's real report
 * can be shown as "our own business", the page describes the report from its
 * real section list instead of drawing a stub.
 */
const REPORT_SECTIONS: readonly { readonly title: string; readonly body: string }[] = [
  {
    title: 'In short',
    body: 'What the research found and what to do with it, before any of the method.',
  },
  {
    title: 'The research behind it',
    body: 'How many public posts and published sources it rests on, each listed with a link.',
  },
  {
    title: 'The three things that matter',
    body: 'The findings, each marked as observed in posts or taken from published guidance.',
  },
  {
    title: 'Your formats, decoded',
    body: 'Each format as a beat structure, with why it suits your business — a judgement, never a view count.',
  },
  {
    title: 'Three briefs, ready to film',
    body: 'Hook, beats, what to film and the fact from your business each one rests on, checked for originality.',
  },
  {
    title: 'Your week',
    body: 'A suggested order to film and post them, as a suggestion rather than a schedule.',
  },
  {
    title: 'The rules and the scope',
    body: 'How it was made, and what it does not claim — so nothing in it reads as a promise of views.',
  },
]

export const metadata: Metadata = {
  title: 'Sample Niche Shortlist and report',
  description:
    'What you actually get: the free Niche Shortlist, then the $79 Niche Scan report, shown for a fictional account. Everything on this page is sample data.',
}

/**
 * Re-read the showcase hourly. The report is a stored document and does not
 * change; the hour bounds how long a change to `SHOWCASE_REPORT_ID` takes to
 * show, without a database read per page view.
 */
export const revalidate = 3600

export default async function SampleScanPage() {
  const showcase = await readShowcaseReport()
  const showcaseView =
    showcase === null
      ? null
      : await readReportView({
          workspaceId: showcase.workspaceId,
          report: showcase.report,
          profile: showcase.profile,
          // A real report, so not a sample — but no brand-check model call
          // per page view, and the guarantee stays held (D167): this caller
          // never passes `guaranteeReleased`.
          isSample: false,
          runBrandCheck: false,
        })

  const shortlist = shortlistFromFindings({
    findings: SAMPLE_REPORT,
    preparedFor: SAMPLE_NICHE,
    isSample: true,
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
          lead="The same formats, researched in full and written up as briefs you can film — in 24–48 hours, with a 15-minute walkthrough. These are its sections, in the order you read them."
        />
        <ol className="m-0 mt-10 grid max-w-[64rem] list-none grid-cols-1 gap-3 p-0 md:grid-cols-2">
          {REPORT_SECTIONS.map((section, index) => (
            <li
              key={section.title}
              className="flex gap-4 rounded-lg border border-border bg-surface p-5"
            >
              <span className="machine shrink-0 text-mono text-text-muted">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="m-0 font-heading text-subtitle text-text">{section.title}</h3>
                <p className="m-0 text-meta text-text-muted">{section.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 mb-0 max-w-[72ch] text-meta text-text-muted">
          {REPORT_TIER.includes.join(' · ')}.
        </p>
      </Section>

      {showcaseView === null ? null : (
        <Section aria-labelledby="showcase-heading">
          <SectionHeading
            id="showcase-heading"
            eyebrow="A real one · our own business"
            rail
            title={
              <>
                The same report, <span className="gold-phrase">for real.</span>
              </>
            }
            headingClassName="text-site-h2 font-serif"
            lead="This is an actual Niche Scan report, run for SPIK — an auto-electronics repair lab owned by one of Mirrorline's founders. It is our own business, not a client result, and it is shown exactly as the report renders, links and all."
          />
          <div className="mt-10 max-w-[56rem] rounded-xl border border-border bg-surface p-6 sm:p-10">
            <ReportDocument
              coverHeadingLevel="h2"
              snapshot={showcaseView.snapshot}
              timeZone={null}
              view={showcaseView.view}
            />
          </div>
        </Section>
      )}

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
