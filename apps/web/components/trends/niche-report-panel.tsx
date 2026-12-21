/**
 * The niche report, on the S4 Niche Scan screen (V1, §2.5).
 *
 * The five findings `§2.5` asks for — top formats, hooks, topics, lengths,
 * posting patterns — and the examples they were read from.
 *
 * ## Three states, and they must not look alike
 *
 * 1. **A real report.** Rendered plainly, with no sample label.
 * 2. **The sample.** Rendered with "Sample data" at the top, because this is
 *    the artefact somebody would screenshot and send to a prospect and
 *    non-negotiable 7 says demo data is labelled. The label is a heading, not
 *    a footnote.
 * 3. **Could not read.** Handled by the page, which says so. An error must
 *    never render as "no formats found" — that reads as a statement about the
 *    client's niche rather than about our request.
 *
 * ## Every example is a link out, and nothing else
 *
 * No thumbnail, no embed, no preview — `url` plus a description plus the
 * source note (D115, non-negotiable 1). We hold the pointer, never the work,
 * and a screen that rendered a frame of somebody else's video would make that
 * false no matter what the database stored.
 */

import { Card, Eyebrow, LogoWordmark } from '@mirrorline/ui'
import { ExternalLink } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

// The one way the "Sample data" label gets drawn, per its own header: "so it
// reads the same everywhere and is easy to audit". A second badge for the
// same rule is how non-negotiable 7 starts being enforced inconsistently.
import { SampleDataLabel } from '@/components/marketing/primitives'
// Lifted out of this file to a shared report component (V31-3). The $79 report
// needs the same list, and a second copy is a second place for the
// post-versus-guide wording to drift — and that wording is what stops a guide
// being read as evidence a format performs. Rendering here is unchanged.
import { SourceList } from '@/components/report/source-list'
import { PrintButton } from '@/components/studio/print-button'
import { isStatedHook, shortSourceNote } from '@/components/trends/example-card'
import { FirstVideos } from '@/components/trends/first-videos'
import type { WithheldIdea } from '@/lib/drafts/withheld'
import { SAMPLE_REPORT_LABEL, SAMPLE_REPORT_NOTE } from '@/lib/niche-scan/canned'
import {
  rankExamples,
  type Claim,
  type ClaimBasis,
  type FormatFinding,
  type NicheReportFindings,
  type TrendExample,
} from '@/lib/niche-scan/report'
import { AI_NOTE } from '@/lib/report/print-notes'
// The report's own evidence classification, imported rather than reimplemented.
// A second one living in this component would be a second answer to what this
// document may claim, and the two would drift.
import {
  FIT_BAND_LABEL,
  evidenceStanding,
  fitBand,
  reportTitle,
} from '@/lib/report/view-model'
import { repairCut } from '@/lib/text/clip'
import { formatReportDate } from '@/lib/workspace/timezone'

const BUCKET_LABELS: Record<string, string> = {
  under_1k: 'under 1k followers',
  '1k_10k': '1k–10k followers',
  '10k_100k': '10k–100k followers',
  '100k_1m': '100k–1M followers',
  over_1m: 'over 1M followers',
}

interface NicheReportPanelProps {
  readonly findings: NicheReportFindings
  /** True when this is `SAMPLE_REPORT`. Drives the label, nothing else. */
  readonly isSample: boolean
  readonly niche?: string
  readonly scannedAt?: string | null
  /** The workspace's own name, for the cover. Absent is not an error. */
  readonly clientName?: string | null
  /**
   * The zone every date in this report is rendered in (D131).
   *
   * The workspace's, from `workspaces.timezone`. Null is "not captured" and
   * `formatReportDate` falls back to `America/New_York` — never to the server's,
   * which is UTC and is what printed "Scanned 25 November" over a scan that
   * finished at 8:31 PM on the 24th.
   */
  readonly timeZone?: string | null
  /**
   * The ideas screening refused, or `null` when the drafts could not be read.
   *
   * Passed straight through to `FirstVideos`, which is where the count and the
   * refusals have to agree. The panel does not interpret it.
   */
  readonly withheld?: readonly WithheldIdea[] | null
  /**
   * D210: on screen, the ideas as a short status strip instead of the full
   * briefs, which Review already shows. The full briefs still print, so the
   * PDF a prospect receives is unchanged.
   */
  readonly ideas?: ReactNode
}

/** The parser's caps on these two fields (`report.ts`), for `repairCut`. */
const FIT_REASON_CAP = 240
const BRAND_RISK_CAP = 200


/**
 * The first page of the PDF, and nothing on screen (D122).
 *
 * BACKEND_PHASE §V1 wants this report "usable by us for prospects", so the
 * artefact needs a front: who it is for, what it covers, when it was made, and
 * who made it. Ink with the gold wordmark, because it is the same document the
 * marketing site promises.
 *
 * **`hidden print:block`, not a second route.** The cover exists only on
 * paper, so it cannot drift from the report the way a separately-rendered
 * export would — it is the same component, the same data, one media query.
 *
 * The AI note is on the cover deliberately. This is the page a prospect reads
 * first, and "an AI wrote this" belongs there rather than in a footnote on
 * page four.
 */
function ReportCover({
  title,
  niche,
  clientName,
  scannedAt,
  timeZone,
  isSample,
}: {
  /**
   * Already matched to what the evidence carries, by the panel.
   *
   * Passed in rather than built here. This cover and the screen heading
   * below it used to template the same unconditional string independently —
   * two copies of one claim is two chances to disagree, and both were wrong
   * in the same way.
   */
  title: string
  niche?: string
  clientName?: string | null
  scannedAt?: string | null
  timeZone?: string | null
  isSample: boolean
}) {
  // In the client's zone, not the server's (D131). Null when there is no scan
  // date or it will not parse, and the row below is then left out entirely.
  const scanned = scannedAt ? formatReportDate(scannedAt, timeZone) : null

  return (
    <div className="report-cover hidden print:block">
      {/*
        `text-on-ink-900` on the word, not just on the mark. `LogoWordmark`
        defaults the word to `text-text`, which is near-black — correct on
        every surface it has ever stood on, and invisible on this one.
      */}
      <LogoWordmark className="text-on-ink-900" markClassName="text-gold-bright" size={28} />

      <p className="report-cover-eyebrow">Niche Scan</p>

      <h2 className="report-cover-title">{title}</h2>

      <dl className="report-cover-meta">
        {clientName ? (
          <div>
            <dt>Prepared for</dt>
            <dd>{clientName}</dd>
          </div>
        ) : null}
        {/*
          Absent rows are left out rather than filled with "Not stated". A
          cover is the formal face of the document; a blank where a fact
          belongs reads as a template somebody forgot to complete, and the
          sample report legitimately has neither a niche nor a scan date.
        */}
        {niche ? (
          <div>
            <dt>Niche</dt>
            <dd>{niche}</dd>
          </div>
        ) : null}
        {scanned ? (
          <div>
            <dt>Scanned</dt>
            <dd>{scanned}</dd>
          </div>
        ) : null}
        <div>
          <dt>Prepared by</dt>
          <dd>Mirrorline</dd>
        </div>
      </dl>

      {/*
        Non-negotiable 7, on the cover rather than inside. A sample report that
        is going to be handed to somebody must say so on the face of it — the
        label further down prints too, and this is the one a reader meets first.
      */}
      {isSample ? <p className="report-cover-sample">{SAMPLE_REPORT_LABEL}</p> : null}

      <p className="report-cover-note">
        {isSample ? `${SAMPLE_REPORT_NOTE} ` : ''}
        {AI_NOTE}
      </p>
    </div>
  )
}

/**
 * "Industry guidance", said once per claim that needs it (P1.9).
 *
 * Only on `guidance` and `unstated`. A `posts` claim says nothing extra,
 * because the whole section is about what the scan read off real posts and a
 * tag on every line is a tag nobody reads. The two that are *not* evidence are
 * the ones a reader has to be able to tell apart.
 */
function GuidanceTag({ basis }: { basis: ClaimBasis }) {
  if (basis === 'posts') return null

  return (
    <span className="ms-2 whitespace-nowrap rounded-full bg-neutral-soft px-2 py-0.5 text-caption text-on-neutral-soft">
      industry guidance
    </span>
  )
}

/**
 * A section of claims, with one honesty line at the foot instead of a badge on
 * every row (P1.10).
 *
 * The first live report put "Not measured yet" on every card in every section.
 * It was true each time and unreadable in aggregate — a screen that repeats a
 * caveat twenty times has trained the reader to skip it by the fourth. One
 * line per section says the same thing once, where it still gets read.
 */
function ListCard({ title, items }: { title: string; items: readonly Claim[] }) {
  if (items.length === 0) return null

  const hasGuidance = items.some((item) => item.basis !== 'posts')

  return (
    <Card className="p-5">
      <Eyebrow>{title}</Eyebrow>
      <ul className="mt-3 space-y-2 text-body text-text">
        {items.map((item) => (
          <li className="flex gap-2" key={item.text}>
            <span aria-hidden="true" className="select-none text-accent">
              ·
            </span>
            <span>
              {item.text}
              <GuidanceTag basis={item.basis} />
              {/*
                A topic that splits the niche is a business decision (P1.8).
                It is shown, because the client may well want it — and it is
                shown as optional, because publishing it takes a side on their
                account rather than on ours.
              */}
              {item.brandRisk ? (
                <span className="mt-1 block text-meta text-text-muted">
                  <span className="font-medium text-text">Optional · brand risk: </span>
                  {repairCut(item.brandRisk, BRAND_RISK_CAP)}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {hasGuidance ? (
        <p className="mt-3 text-meta text-text-muted">
          Lines tagged <span className="font-medium">industry guidance</span> come from published
          articles about this niche, not from posts we measured.
        </p>
      ) : null}
    </Card>
  )
}

/**
 * One format: the recipe, its fit, and the beats that get remade.
 *
 * **This is the only format view on the screen now (P0.4).** There used to be
 * two: this grid, and a second board of `TrendCard`s below the report built
 * from the same rows — with its own filter bar, its own fit bar and its own
 * storyboard. A reader counted six formats at the top and three at the bottom
 * and had no way to know they were the same research. The board's two good
 * parts, the storyboard and the fit bar, moved up here; the rest went.
 *
 * The storyboard carries the beat *names* and the list under it carries the
 * beats in full — see `frameLabel`. Four sentences in four 9:16 frames is
 * what the duplicate board was doing, and it overflowed every one of them.
 */
function FormatCard({ format, index = 0 }: { format: FormatFinding; index?: number }) {
  const isScored = format.fit > 0

  return (
    <Card
      className="log-in stagger flex flex-col gap-3 p-5"
      // D210: the cards arrive one after another, as on Home and Review.
      style={{ '--index': index } as CSSProperties}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-body font-medium text-text">{format.name}</h3>
        {/*
          Words, not "Fit 9/10" and a bar (D181). The report says "Suits this
          business well" and explains that it is a judgement, not a measure of
          views (D164); a number with a progress bar in the studio read as the
          very measurement the report disclaims. Same bands, same labels, so
          the studio and the document a client receives say one thing.
          A fit of 0 means the scan did not judge it, so it says so.
        */}
        <span className="shrink-0 text-meta text-text-muted">
          {isScored ? FIT_BAND_LABEL[fitBand(format.fit)] : 'Not judged'}
        </span>
      </div>

      {/*
        The sentence behind the judgement (P1.7). A bare label is an opinion
        with no argument attached; this one names something from the client's
        own profile, which also makes it checkable when it is wrong.
      */}
      {format.fitReason ? (
        <p className="m-0 text-meta text-text-muted">{repairCut(format.fitReason, FIT_REASON_CAP)}</p>
      ) : null}

      <p className="m-0 text-body text-text">{format.whyItWorks}</p>

      {/*
        D210: the beats once, as a numbered list. The storyboard frames above
        it repeated the same beats cut to three words ("Open on the…").
      */}
      {format.beats.length > 0 ? (
        <ol className="m-0 list-none space-y-1 p-0 text-meta text-text-muted">
          {format.beats.map((beat, index) => (
            <li className="flex gap-2" key={beat}>
              <span className="machine shrink-0 text-primary dark:text-accent">{index + 1}</span>
              <span>{beat}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </Card>
  )
}

/**
 * The sources, numbered, named and tagged (P0.5).
 *
 * This was `sourcesUsed.join('; ')` — four wrapped lines of raw `https://…`
 * under the word "Sources". It satisfied `12 §1` as a database record and
 * failed it as a document: nobody can audit a list they cannot read.
 *
 * The **post / guide** tag is the part that is not presentation. A post is
 * evidence that a format is working in this niche; a guide is an article
 * about the niche, which is industry guidance and nothing more (`15
 * §honesty rules`). Printing them as one undifferentiated list quietly
 * promotes the second to the first.
 */
/**
 * One example: a link, why it works, and where we looked.
 *
 * `rel="noopener noreferrer"` with `target="_blank"` because these are other
 * people's posts on other people's platforms — we send the client away to
 * look rather than bringing anything in.
 */
function ExampleRow({ example }: { example: TrendExample }) {
  const ratio = example.viewsPerFollower

  return (
    <li className="border-t border-border py-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-body font-medium text-text">
          {example.formatName}
        </span>
        <span className="text-meta uppercase tracking-wide text-text-muted">{example.platform}</span>
        {example.accountSizeBucket ? (
          <span className="text-meta text-text-muted">
            {BUCKET_LABELS[example.accountSizeBucket] ?? example.accountSizeBucket}
          </span>
        ) : null}
      </div>

      <p className="mt-1 text-body text-text">{example.whyItWorks}</p>

      <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-meta text-text-muted">
        {/*
          Views per follower leads, and raw views are deliberately absent:
          12 §1 ranks on the ratio, and putting the big number first is how a
          coasting account starts looking like a model worth copying.

          **Absent means absent (P1.10).** This line used to read "Not measured
          yet" on every row of every example — true each time, and by the
          fourth repetition a thing readers skip. The caveat now sits once, at
          the foot of the section; a row with no ratio simply does not claim
          one.
        */}
        {ratio === null ? null : (
          <div>
            <dt className="inline">Views per follower: </dt>
            <dd className="inline font-medium">{ratio.toFixed(1)}</dd>
          </div>
        )}
        {example.lengthSeconds === null ? null : (
          <div>
            <dt className="inline">Length: </dt>
            <dd className="inline">{example.lengthSeconds}s</dd>
          </div>
        )}
        {/* Absent rather than "Hook: unstated" on every card (D181): a field
            that says nothing was found, five times over, is noise. */}
        {isStatedHook(example.hookType) ? (
          <div>
            <dt className="inline">Hook: </dt>
            <dd className="inline">{example.hookType}</dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-meta">
        <a
          // `text-primary` in light and `text-accent` in dark, which is the
          // pairing the rest of the app uses for an inline link. The gold
          // alone is a `serious` contrast failure on a light surface — axe
          // caught it, which is the whole reason D75 made `moderate` blocking.
          className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 dark:text-accent"
          href={example.url}
          rel="noopener noreferrer"
          target="_blank"
        >
          Open the post
          <ExternalLink aria-hidden="true" className="size-3" />
        </a>
        {/* The audit record, on the screen rather than only in the table. */}
        {/* The audit record stays on screen, shortened (D181): the search
            query the scan typed is kept in full in the tooltip and the stored
            row, not printed under every card. */}
        <span className="text-text-muted" title={example.sourceNote}>
          Source: {shortSourceNote(example.sourceNote)}
        </span>
      </div>
    </li>
  )
}

export function NicheReportPanel({
  findings,
  isSample,
  niche,
  scannedAt,
  clientName,
  timeZone,
  withheld = null,
  ideas,
}: NicheReportPanelProps) {
  const examples = rankExamples(findings.examples)

  // One date, formatted once, so the cover and the screen cannot disagree about
  // which day the scan ran (D131).
  const scannedOn = scannedAt ? formatReportDate(scannedAt, timeZone) : null

  /**
   * One title, matched to what the evidence carries, for both surfaces.
   *
   * This panel printed `What is working in {niche}` **unconditionally**, in two
   * places — the screen heading and the print cover — with no evidence test at
   * all. The $79 report had the same defect and it was fixed there; this
   * surface was missed, and it is the one D122 calls "the artefact we hand to a
   * prospect", so it is the worse place to leave it.
   *
   * `evidenceStanding` and `reportTitle` are **the report's own functions**,
   * imported rather than reimplemented. A second classification living here
   * would be a second answer to "what may this document claim", and the two
   * would drift the first time either moved. In particular `measured` does not
   * mean "working": a view count measures distribution, not success.
   *
   * The niche-less fallback is kept — the sample report legitimately has no
   * niche — by naming the subject "this niche" and letting `reportTitle` word
   * the claim, rather than by branching on the standing a second time.
   */
  const title = reportTitle(niche ?? 'this niche', evidenceStanding(findings))

  return (
    <section
      aria-labelledby="niche-report-heading"
      className="space-y-6"
      /*
       * What "Print or save as PDF" puts on the page (V1, D120). BACKEND_PHASE
       * §V1 asks for this report to be "viewable in the studio, downloadable
       * as PDF, and usable by us for prospects" — and the last of those three
       * is why the region stops here rather than at the page: a prospect
       * should receive the research, not our sidebar and a filter bar.
       *
       * The "Sample data" label is **inside** it, deliberately. This is the
       * artefact most likely to be sent to somebody, which is exactly when
       * non-negotiable 7 matters most; a PDF of sample research with the
       * label cropped off would be the worst version of this feature.
       */
      data-print-region
    >
      <ReportCover
        clientName={clientName}
        isSample={isSample}
        niche={niche}
        scannedAt={scannedAt}
        timeZone={timeZone}
        title={title}
      />

      <div className="flex flex-wrap items-center gap-3">
        <h2
          className="font-heading text-title text-text"
          id="niche-report-heading"
        >
          {title}
        </h2>
        {isSample ? <SampleDataLabel /> : null}
        {/*
          The same long form as the cover, in the same zone. It used to be
          `toLocaleDateString('en-GB')` — the server's zone and a numeric date,
          so the screen and the PDF printed different-looking versions of a day
          that was itself wrong (D131).
        */}
        {scannedOn ? (
          <span className="text-meta text-text-muted">Scanned {scannedOn}</span>
        ) : null}
        {/* Pushed to the end of the row so the heading keeps the left edge. */}
        <span className="ms-auto">
          <PrintButton />
        </span>
      </div>

      {isSample ? (
        <p className="max-w-prose text-body text-text-muted">{SAMPLE_REPORT_NOTE}</p>
      ) : null}

      {/*
        The thin-evidence line, said once at the top.

        A real niche can hold very little public short video we can link to,
        and that used to fail the whole scan — nothing shown and nothing
        explained. It now produces a report carrying this line, with every
        claim tagged as guidance, because a `posts` tag over no posts is a
        claim about measurement we did not do.

        Above the findings rather than beside them: it governs everything
        below it, and D121's lesson is that a caveat repeated on every row is
        a caveat nobody reads.
      */}
      {findings.evidenceCaveat ? (
        <p className="max-w-prose rounded-lg border border-border bg-neutral-soft px-4 py-3 text-meta text-on-neutral-soft">
          {findings.evidenceCaveat}
        </p>
      ) : null}

      {findings.topFormats.length > 0 ? (
        <div className="grid scroll-mt-20 gap-4 md:grid-cols-2 xl:grid-cols-3" id="formats">
          {findings.topFormats.map((format, index) => (
            <FormatCard format={format} index={index} key={format.name} />
          ))}
        </div>
      ) : null}

      <div className="grid scroll-mt-20 gap-4 md:grid-cols-3" id="signals">
        <ListCard items={findings.topHooks} title="Hooks that are working" />
        <ListCard items={findings.topics} title="Topics" />
        <ListCard items={findings.postingPatterns} title="Posting patterns" />
      </div>

      {findings.lengths.length > 0 ? (
        <Card className="p-5">
          <Eyebrow>Lengths</Eyebrow>
          <ul className="mt-3 space-y-2 text-body text-text">
            {findings.lengths.map((length) => (
              <li key={`${length.secondsMin}-${length.secondsMax}-${length.note}`}>
                {/*
                  A range, because nobody measured "21 seconds" (P1.9). When
                  the two ends agree it prints as one number — an old row
                  carrying a single value says what it said, without being
                  dressed up as a range it never was.
                */}
                <span className="machine font-medium">
                  {length.secondsMin === length.secondsMax
                    ? `${length.secondsMin}s`
                    : `${length.secondsMin}–${length.secondsMax}s`}
                </span>{' '}
                — {length.note}
                <GuidanceTag basis={length.basis} />
              </li>
            ))}
          </ul>
          {findings.lengths.some((length) => length.basis !== 'posts') ? (
            <p className="mt-3 text-meta text-text-muted">
              Lines tagged <span className="font-medium">industry guidance</span> come from
              published articles about this niche, not from posts we measured.
            </p>
          ) : null}
        </Card>
      ) : null}

      {examples.length > 0 ? (
        <Card className="scroll-mt-20 p-5" id="examples">
          {/*
            The heading only claims a ranking when there is something to rank
            by. The first live scan returned no views-per-follower figure on any
            example — the prompt tells the model to omit what it cannot verify —
            and "Examples, ranked by views per follower" then sat above a list
            where every row read "Not measured yet": a true sentence about the
            method and a false one about this report.
          */}
          <Eyebrow>
            {examples.some((example) => example.viewsPerFollower !== null)
              ? 'Examples, ranked by views per follower'
              : 'Examples the scan found'}
          </Eyebrow>
          <p className="mt-2 max-w-prose text-meta text-text-muted">
            Links to public posts. We keep the link and the description of the format, never the
            video or the audio.
          </p>
          <ul className="mt-4">
            {examples.map((example) => (
              <ExampleRow example={example} key={example.url} />
            ))}
          </ul>
          {/*
            One line for the whole section (P1.10), replacing the "Not measured
            yet" that used to sit on every row. Counts are shown where the page
            published them and omitted where it did not — which is the rule,
            said once, where it is still read.
          */}
          {examples.some((example) => example.viewsPerFollower === null) ? (
            <p className="mt-4 max-w-prose text-meta text-text-muted">
              Figures are shown only where the page published them. Where a platform does not show
              a view or follower count in search results, the row carries no number rather than an
              estimate.
            </p>
          ) : null}
        </Card>
      ) : null}

      {findings.sourcesUsed.length > 0 ? (
        <div className="scroll-mt-20" id="sources">
          <SourceList examples={findings.examples} sources={findings.sourcesUsed} />
        </div>
      ) : null}

      {ideas === undefined ? (
        <FirstVideos ideas={findings.firstVideos} niche={niche} withheld={withheld} />
      ) : (
        <>
          <div data-print-hide>{ideas}</div>
          {/* The full briefs, on paper only (D210). */}
          <div className="hidden" data-print-block>
            <FirstVideos ideas={findings.firstVideos} niche={niche} withheld={withheld} />
          </div>
        </>
      )}
    </section>
  )
}

