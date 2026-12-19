import { Card, Eyebrow, LogoWordmark, StatusChip } from '@mirrorline/ui'
import type { ReactNode } from 'react'

import { SampleDataLabel } from '@/components/marketing/primitives'
import { ReportBriefs } from '@/components/report/report-briefs'
import { SourceList } from '@/components/report/source-list'
import { WeekPlan } from '@/components/report/week-plan'
import { PrintButton } from '@/components/studio/print-button'
import { SAMPLE_REPORT_LABEL, SAMPLE_REPORT_NOTE } from '@/lib/niche-scan/canned'
import { AI_NOTE } from '@/lib/report/print-notes'
import type { ReportSnapshot } from '@/lib/report/snapshot'
import {
  FIT_BAND_LABEL,
  formatsHeading,
  materialOmissions,
  opportunitySummary,
  reportReference,
  type CoverData,
  type EvidenceStanding,
  type FormatCardData,
  type GuaranteeData,
  type KeyFindingData,
  type ReportView,
  type ScanCountsData,
} from '@/lib/report/view-model'
import { formatReportDate } from '@/lib/workspace/timezone'

/**
 * The $79 report, as a client reads it.
 *
 * ============================================================================
 * It renders the view model and decides nothing
 * ============================================================================
 *
 * Every section is a branch on one `Component<T>`: `rendered` draws, `omitted`
 * does not. **This file contains no rule about what belongs on the page** —
 * those all live in `view-model.ts`, which is pure and tested, and which the
 * printed copy reads through the same function.
 *
 * The consequence worth stating: there is no code path here that can draw a
 * section the view model omitted, or invent a number for one.
 *
 * ============================================================================
 * The sample report governs the structure; the design lock governs the look
 * ============================================================================
 *
 * `MirrorLine Niche Scan — Sample Report.html` is the mandatory reference and
 * is followed on structure, order and content: the cover, the research counts,
 * the three findings, the format cards with their fit bars, the guarantee, the
 * briefs, the cadence, the compliance notes.
 *
 * It is **not** followed on typography. The sample sets Archivo, DM Serif
 * Display and JetBrains Mono; `CLAUDE.md`'s standing amendment says Geist
 * stays, and the design lock outranks a reference on how things look. The
 * palette needs no compromise — the sample's gold and ink *are* the design
 * system's `--color-gold*` and `--color-ink*`, so this uses the tokens rather
 * than restating hex values. Recorded here rather than resolved silently.
 *
 * Four of the sample's sections are absent, and that is D164 rather than an
 * oversight: no opportunity score, no winner table, no gap analysis, no priced
 * ladder. What the client is told about those absences is decided by
 * `materialOmissions`, not here.
 *
 * ============================================================================
 * Print is the PDF, and that is a decision with a reason
 * ============================================================================
 *
 * `data-print-region` plus `PrintButton` — the mechanism `globals.css` and
 * `print-button.tsx` already carry, with their own argument: a PDF library
 * would lay the document out a second time with a second engine, and the two
 * would drift the first time anybody changed one. The browser's typesetter
 * agrees with the screen by construction. **No new dependency**, which is what
 * the directive asks.
 */

export interface ReportDocumentProps {
  readonly view: ReportView
  readonly snapshot: ReportSnapshot
  readonly timeZone: string | null
  /**
   * `h2` when the report is embedded in a page that already has its `h1` —
   * the public showcase (D180). The studio's report page is the report, so
   * it keeps the default.
   */
  readonly coverHeadingLevel?: 'h1' | 'h2'
}

export function ReportDocument({
  view,
  snapshot,
  timeZone,
  coverHeadingLevel = 'h1',
}: ReportDocumentProps) {
  const omissions = materialOmissions(view)

  return (
    <div className="space-y-10" data-print-region>
      {/* Non-negotiable 7. The sample is labelled where it cannot be missed,
          including on paper, because this is the artefact somebody forwards. */}
      {snapshot.isSample ? <SampleDataLabel /> : null}

      {/* Page one of the PDF, and nothing on screen. See `PrintCover`. */}
      {view.cover.state === 'rendered' ? (
        <PrintCover data={view.cover.data} isSample={snapshot.isSample} timeZone={timeZone} />
      ) : null}

      {view.cover.state === 'rendered' ? (
        <Cover
          data={view.cover.data}
          headingLevel={coverHeadingLevel}
          isSample={snapshot.isSample}
          timeZone={timeZone}
        />
      ) : null}

      {/* RQ-16, and deliberately *before* the research counts: a business
          owner opening a $79 report wants to know what it found and what to do
          before they read how it was researched. Nothing in it is new — see
          `opportunitySummary`. */}
      <OpportunitySummary
        data={opportunitySummary({
          brandName: view.cover.state === 'rendered' ? view.cover.data.brandName : null,
          formats: snapshot.findings.topFormats,
          briefs: snapshot.briefs,
          postsObserved:
            view.scanMetrics.state === 'rendered' ? view.scanMetrics.data.postsObserved : 0,
          sourcesConsulted:
            view.scanMetrics.state === 'rendered' ? view.scanMetrics.data.sourcesConsulted : 0,
        })}
      />

      {view.scanMetrics.state === 'rendered' ? <ScanMetrics data={view.scanMetrics.data} /> : null}

      {view.keyFindings.state === 'rendered' ? (
        <KeyFindings findings={view.keyFindings.data} />
      ) : null}

      {view.formatCards.state === 'rendered' ? (
        <FormatCards cards={view.formatCards.data} standing={view.standing} />
      ) : null}

      {view.guarantee.state === 'rendered' ? <Guarantee data={view.guarantee.data} /> : null}

      {view.firstVideos.state === 'rendered' ? <ReportBriefs data={view.firstVideos.data} /> : null}

      {view.plan30.state === 'rendered' ? (
        <WeekPlan
          briefs={snapshot.briefs.map((brief) => ({
            briefId: brief.briefId,
            title: brief.idea.title,
          }))}
          cadence={view.plan30.data}
          postsObserved={
            view.scanMetrics.state === 'rendered' ? view.scanMetrics.data.postsObserved : 0
          }
        />
      ) : null}

      {view.compliance.state === 'rendered' ? <Compliance notes={view.compliance.data} /> : null}

      {omissions.length === 0 ? null : (
        <section aria-labelledby="omissions-heading" className="space-y-3">
          <header className="space-y-1">
            <Eyebrow>Scope</Eyebrow>
            <h2 className="text-title text-text" id="omissions-heading">
              What this report does not claim
            </h2>
          </header>
          <Card as="section">
            <ul className="m-0 list-disc space-y-2 ps-5 text-body text-text">
              {omissions.map((omission) => (
                <li key={omission.id}>
                  {/* The section is named, because the note alone does not
                      always say what it is about: "This scan found nothing
                      solid enough to report here" has no "here" in a list.
                      Caught by reading the rendered page. */}
                  <span className="font-medium">{OMITTED_SECTION[omission.id] ?? omission.id}</span>
                  {' — '}
                  {omission.note}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3">
        <LogoWordmark className="text-text-muted" />
        <PrintButton />
      </footer>
    </div>
  )
}

function OpportunitySummary({
  data,
}: {
  readonly data: ReturnType<typeof opportunitySummary>
}) {
  if (data === null) return null

  return (
    <section aria-labelledby="summary-heading" className="space-y-3">
      <header className="space-y-1">
        <Eyebrow>In short</Eyebrow>
        <h2 className="text-title text-text" id="summary-heading">
          What this found, and what to do with it
        </h2>
      </header>
      <Card className="space-y-4">
        {data.supported.length === 0 ? null : (
          <div className="space-y-1">
            <Eyebrow>What the evidence supports</Eyebrow>
            <ul className="m-0 list-disc space-y-1 ps-5 text-body text-text">
              {data.supported.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="space-y-1">
          <Eyebrow>What to do next</Eyebrow>
          <ul className="m-0 list-disc space-y-1 ps-5 text-body text-text">
            {data.nextSteps.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        {/* Said once, under the summary rather than inside it, so a reader
            cannot take a recommendation for a measurement. */}
        <p className="m-0 text-meta text-text-muted">{data.evidenceCharacter}</p>
      </Card>
    </section>
  )
}

function Cover({
  data,
  isSample,
  timeZone,
  headingLevel,
}: {
  readonly data: CoverData
  readonly isSample: boolean
  readonly timeZone: string | null
  readonly headingLevel: 'h1' | 'h2'
}) {
  const Heading = headingLevel
  // Two ways there is no date: the scan never completed (`null`), or the
  // stored string will not parse (`formatReportDate` returns null). Both print
  // as absent rather than as today, which would date the research to the page
  // view.
  const scanned = data.scannedAt === null ? null : formatReportDate(data.scannedAt, timeZone)

  return (
    <header className="space-y-3">
      <Eyebrow>Niche Scan</Eyebrow>
      <Heading className="m-0 font-serif text-display text-text">{data.niche}</Heading>
      {/* Print-hidden, because `PrintCover` has already said all of it on page
          one. Leaving it would repeat "Prepared for / Scanned / Report"
          immediately beneath the cover that just stated them, which is what a
          document looks like when nobody has read it on paper. The heading and
          the lead stay: page two needs an opening. */}
      <dl
        className="m-0 grid gap-x-8 gap-y-2 text-meta text-text-muted sm:grid-cols-2"
        data-print-hide
      >
        {data.brandName === null ? null : (
          <CoverRow label="Prepared for">{data.brandName}</CoverRow>
        )}
        {data.serviceArea === null ? null : (
          <CoverRow label="Where they work">{data.serviceArea}</CoverRow>
        )}
        <CoverRow label="Scanned">{scanned ?? 'Not finished'}</CoverRow>
        {data.platforms.length === 0 ? null : (
          <CoverRow label="Observed on">{data.platforms.join(' · ')}</CoverRow>
        )}
        {/* RQ-02. A 36-character UUID was the most prominent string on the
            cover after the client's own name. The reference a person quotes
            back on a call is short; the full id stays below it, small, because
            support still needs to look the row up. */}
        <CoverRow label="Report reference">
          <span className="machine">{reportReference(data.reportId)}</span>
          <span className="ms-2 text-caption text-text-muted">{data.reportId}</span>
        </CoverRow>
      </dl>
      {/* This lead used to read "Everything below was read from public posts
          and published guidance in this niche", unconditionally — so a report
          that observed **no** posts opened by saying it had read some. It was
          the cover's only evidence statement, and it was wrong in precisely the
          case the rest of the document works hardest to disclose. It now comes
          from `coverEvidenceBasis`, which reads the same counts the metrics
          section prints, so the two cannot disagree. The second sentence is
          about notation rather than evidence and holds either way. */}
      {isSample ? null : (
        <p className="m-0 max-w-[62ch] text-body text-text-muted">
          {data.evidenceBasis} Every finding below is marked with whether it came from a post we
          observed or from published guidance.
        </p>
      )}
    </header>
  )
}

/**
 * Page one of the PDF, and nothing on screen.
 *
 * ============================================================================
 * Why the printed report needs a front of its own
 * ============================================================================
 *
 * D122 built exactly this for the Niche Scan panel and gave the argument: the
 * report "is the artefact we hand to a prospect, and until now it began
 * mid-sentence with a grid of format cards". The $79 report had the same
 * problem and nobody had noticed, because its print path had never been looked
 * at — `globals.css` carries a full `.report-cover` print treatment and **this
 * document used none of it**, so the PDF opened on screen-styled markup.
 *
 * It reuses those classes rather than adding a second set. The cover's look is
 * already decided and already reviewed; a parallel implementation would be two
 * covers drifting apart, which is the shape D121 and D131 both corrected
 * elsewhere.
 *
 * ============================================================================
 * It renders the same data as the screen cover, and invents nothing
 * ============================================================================
 *
 * The same `CoverData`, the same `formatReportDate` call, and the same rule
 * about absence: a row with no value is **left out** rather than filled with
 * "Not stated". A cover is the formal face of the document, and a blank where
 * a fact belongs reads as a template somebody forgot to finish.
 *
 * `hidden print:block` is the whole mechanism — no second route, no PDF
 * library, no second layout engine. The browser's typesetter agrees with the
 * screen by construction, which is why this file chose print over a renderer
 * in the first place.
 */
function PrintCover({
  data,
  isSample,
  timeZone,
}: {
  readonly data: CoverData
  readonly isSample: boolean
  readonly timeZone: string | null
}) {
  const scanned = data.scannedAt === null ? null : formatReportDate(data.scannedAt, timeZone)

  return (
    <div className="report-cover hidden print:block">
      {/* `text-on-ink-900` on the word, not only on the mark: `LogoWordmark`
          defaults the word to near-black, which is invisible on ink. The same
          correction `niche-report-panel.tsx` records. */}
      <LogoWordmark className="text-on-ink-900" markClassName="text-gold-bright" size={28} />

      <p className="report-cover-eyebrow">Niche Scan</p>

      {/* V31-2. This was `What is working in {niche}` unconditionally — the
          largest type on page one of the PDF, asserting measured performance
          over a report that may have observed no posts at all. It now comes
          from `reportTitle`, reading the same standing the formats heading
          reads, so the two cannot make different claims. */}
      <h2 className="report-cover-title">{data.title}</h2>

      <dl className="report-cover-meta">
        {data.brandName === null ? null : (
          <div>
            <dt>Prepared for</dt>
            <dd>{data.brandName}</dd>
          </div>
        )}
        {data.serviceArea === null ? null : (
          <div>
            <dt>Where they work</dt>
            <dd>{data.serviceArea}</dd>
          </div>
        )}
        <div>
          <dt>Niche</dt>
          <dd>{data.niche}</dd>
        </div>
        {scanned === null ? null : (
          <div>
            <dt>Scanned</dt>
            <dd>{scanned}</dd>
          </div>
        )}
        {data.platforms.length === 0 ? null : (
          <div>
            <dt>Observed on</dt>
            <dd>{data.platforms.join(' · ')}</dd>
          </div>
        )}
        <div>
          <dt>Prepared by</dt>
          <dd>Mirrorline</dd>
        </div>
        {/* The report id on the cover, because this is the artefact that gets
            forwarded and a support question about it starts with "which one". */}
        <div>
          <dt>Report reference</dt>
          <dd>{reportReference(data.reportId)}</dd>
        </div>
      </dl>

      {/* Non-negotiable 7, on the face of the document rather than inside it. A
          sample that is going to be handed to somebody must say so where a
          reader meets it first. */}
      {isSample ? <p className="report-cover-sample">{SAMPLE_REPORT_LABEL}</p> : null}

      {/* The same disclosure the screen cover carries, on page one of the PDF.
          The printed artefact is the one that gets forwarded, so it is the one
          that most needs to say what its evidence is made of before a reader
          reaches a format card. Same function, same counts, same sentence. */}
      <p className="report-cover-note">{data.evidenceBasis}</p>

      <p className="report-cover-note">
        {isSample ? `${SAMPLE_REPORT_NOTE} ` : ''}
        {AI_NOTE}
      </p>
    </div>
  )
}

function CoverRow({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0">{label}</dt>
      <dd className="m-0 font-medium text-text">{children}</dd>
    </div>
  )
}

/**
 * Counts, with their definitions beside them.
 *
 * The sample's metric strip carries a top-quartile median, a posting-gap
 * multiple and an account comparison. We measure none of the three, so none of
 * the three is here — and the two numbers that *are* here say what they count,
 * because "12 sources" means nothing without "published guides and public
 * posts this scan read".
 */
function ScanMetrics({ data }: { readonly data: ScanCountsData }) {
  return (
    <section aria-labelledby="metrics-heading" className="space-y-3">
      <header className="space-y-1">
        <Eyebrow>What was looked at</Eyebrow>
        <h2 className="text-title text-text" id="metrics-heading">
          The research behind this
        </h2>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="space-y-1">
          <p className="m-0 text-metric text-text">{data.postsObserved}</p>
          <p className="m-0 text-meta text-text-muted">
            Public posts observed — individual videos we looked at and linked to. Not a sample of
            accounts, and not ranked.
          </p>
        </Card>
        <Card className="space-y-1">
          <p className="m-0 text-metric text-text">{data.sourcesConsulted}</p>
          <p className="m-0 text-meta text-text-muted">
            Sources consulted — the posts above plus published guidance, each listed with its
            format.
          </p>
        </Card>
      </div>
      {data.evidenceCaveat === null ? null : (
        <p className="m-0 text-meta text-text-muted">{data.evidenceCaveat}</p>
      )}
      {/* V31-3. The counts above were unauditable: "Sources consulted — 4" with
          no way to see which four, and no finding traceable to where it came
          from. The list sits inside this section rather than in one of its own
          because the count is what it makes checkable, and the two must be read
          together. `SourceList` is the component the Niche Scan panel already
          used — lifted, not rewritten, so the post-versus-guide wording has one
          home. */}
      {data.sources.length === 0 ? null : <SourceList sources={data.sources} />}
    </section>
  )
}

const BASIS_LABEL: Readonly<Record<string, string>> = {
  posts: 'From posts we observed',
  guidance: 'From published guidance',
  // RQ-03. The write leg said "posts" and the research leg observed none, so
  // we cannot stand behind either label. Saying so is the honest option; the
  // alternatives are relabelling it guidance, which asserts a provenance
  // nobody established, or dropping the finding, which hides a claim that may
  // be true. The reasoning is in `view-model.ts`.
  unverifiable: 'Source could not be verified',
}

/** The same distinction, inline, where a full badge would be heavier than the line. */
const BASIS_SHORT: Readonly<Record<string, string>> = {
  posts: 'from posts',
  guidance: 'from published guidance',
}

/**
 * What each absent section would have been called, in the client's words.
 *
 * The component ids are ours. A disclosure that said `first-videos` would be
 * the developer-oriented diagnostic the directive rules out, and a note with
 * no subject — "This scan found nothing solid enough to report here" — reads
 * as being about the whole report.
 */
const OMITTED_SECTION: Readonly<Record<string, string>> = {
  cover: 'The cover',
  'scan-metrics': 'The research counts',
  'key-findings': 'The short version',
  'winner-list': 'Who is winning',
  'format-cards': 'The formats',
  guarantee: 'The guarantee',
  'gap-analysis': 'You versus your niche',
  'first-videos': 'Videos to film',
  'plan-30': 'When to post',
  compliance: 'How this is made',
  'offer-ladder': 'What to do next',
}

function KeyFindings({ findings }: { readonly findings: readonly KeyFindingData[] }) {
  return (
    <section aria-labelledby="findings-heading" className="space-y-3">
      <header className="space-y-1">
        <Eyebrow>The short version</Eyebrow>
        <h2 className="text-title text-text" id="findings-heading">
          {findings.length === 1
            ? 'The thing that matters'
            : `The ${findings.length} things that matter`}
        </h2>
      </header>
      <ol className="m-0 grid list-none gap-3 p-0">
        {findings.map((finding, index) => (
          <li key={`${finding.headline}-${index}`}>
            <Card className="space-y-2">
              <p className="m-0 text-body text-text">{finding.headline}</p>
              {/* P1.9. Whether a claim came from posts we saw or from a
                  published guide changes how much weight it carries, so it sits
                  on the claim rather than in a footnote. */}
              <span className="inline-flex rounded-full bg-neutral-soft px-2 py-0.5 text-caption text-on-neutral-soft">
                {BASIS_LABEL[finding.provenance] ?? 'Source not stated'}
              </span>
              {finding.brandRisk === null ? null : (
                <p className="m-0 text-meta text-text-muted">
                  Takes a side in your niche: {finding.brandRisk}
                </p>
              )}
            </Card>
          </li>
        ))}
      </ol>
    </section>
  )
}

function FormatCards({
  cards,
  standing,
}: {
  readonly cards: readonly FormatCardData[]
  readonly standing: EvidenceStanding
}) {
  return (
    <section aria-labelledby="formats-heading" className="space-y-3">
      <header className="space-y-1">
        <Eyebrow>Formats</Eyebrow>
        {/* V31-2. Was the fixed string `What is working, decoded`. Same defect
            as the cover title and the same repair: the heading claims only
            what the evidence carries, from the one standing on the view. */}
        <h2 className="text-title text-text" id="formats-heading">
          {formatsHeading(standing)}
        </h2>
        <p className="m-0 text-body text-text-muted">
          Each one is a recipe — a beat structure, not somebody else&rsquo;s video. A remake copies
          the structure and nothing else: new script, new footage, your voice.
        </p>
      </header>
      <ol className="m-0 grid list-none gap-3 p-0">
        {cards.map((card) => (
          <li key={card.name}>
            <Card as="article" className="space-y-3">
              {/* RQ-05, second pass. The first pass kept `Fit 9 / 10` and the
                  filled bar and added the caption below, on the theory that a
                  disclosed number is an honest one. It is not: the owner read
                  pages 3–4 and took the bars for measured performance anyway,
                  which is what a bar is *for*. A reader believes the chart over
                  the footnote. So the digit and the bar are gone and the
                  judgement is a phrase — see `FitBand`. The caption stays,
                  because the phrase still needs to say whose judgement it is,
                  and `fitReason` underneath is the part that argues it. */}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="m-0 text-subtitle text-text">{card.name}</h3>
                <span className="shrink-0 rounded-full bg-neutral-soft px-2 py-0.5 text-caption text-on-neutral-soft">
                  {FIT_BAND_LABEL[card.fitBand]}
                </span>
              </div>
              <p className="m-0 text-caption text-text-muted">
                That is the agent&rsquo;s judgement of how well this format suits your business,
                read from your profile. It is not a measure of views, reach or growth.
              </p>
              {card.fitReason === null ? null : (
                <p className="m-0 text-meta text-text-muted">{card.fitReason}</p>
              )}
              <p className="m-0 text-body text-text">{card.whyItWorks}</p>
              {card.beats.length === 0 ? null : (
                <>
                  {/* Frames on screen, words on paper — the split
                      `niche-report-panel.tsx` made, for its reason: printed,
                      the frames are four near-black rectangles per format. */}
                  {/* Removed for the same reason as in `report-briefs.tsx`:
                      with no imagery for a format, these are near-black boxes
                      carrying the beat labels that are already listed beside
                      them. */}
                  <ol className="m-0 list-decimal space-y-1 ps-5 text-meta text-text-muted">
                    {card.beats.map((beat, index) => (
                      <li key={`${beat}-${index}`}>{beat}</li>
                    ))}
                  </ol>
                </>
              )}
              {/* The ranges are a property of the **niche**, not of this
                  format: `formatCards` hands every card the same
                  `findings.lengths`. Printed bare inside a card they read as
                  "this format runs 15-22s", which is a measurement nobody
                  made — and it was the gap that made a 45s brief look like it
                  contradicted its own format. Labelled rather than removed:
                  the ranges are a real finding, just not a per-format one. */}
              {card.lengths.length === 0 ? null : (
                <ul className="m-0 list-none space-y-1 p-0 text-meta text-text-muted">
                  <li className="font-medium text-text">
                    Lengths seen across this niche, not measured for this format
                  </li>
                  {card.lengths.map((length) => (
                    <li key={`${length.secondsMin}-${length.secondsMax}-${length.note}`}>
                      {length.secondsMin}–{length.secondsMax}s · {length.note}
                      {/* P1.9 again. The length ranges are a claim like any
                          other, so the one that came from a guide says so. */}
                      {length.basis === 'posts' ? null : (
                        <span className="ms-1">({BASIS_SHORT[length.basis] ?? 'source not stated'})</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Guarantee({ data }: { readonly data: GuaranteeData }) {
  return (
    <section aria-labelledby="guarantee-heading" className="space-y-3">
      <header className="space-y-1">
        <Eyebrow>The guarantee</Eyebrow>
        <h2 className="text-title text-text" id="guarantee-heading">
          What this report promises
        </h2>
      </header>
      <Card className="space-y-3">
        {/* Verbatim from the constant. Never paraphrased here — a guarantee
            reworded by a renderer is a different guarantee. */}
        <p className="m-0 text-body text-text">{data.text}</p>
        <div className="flex flex-wrap items-center gap-3">
          <StatusChip status={data.passed ? 'passed' : 'needs-review'} />
          <span className="text-meta text-text-muted">
            {data.qualifyingFormatCount} of {data.required} distinct formats qualify on this report.
          </span>
        </div>
        <p className="m-0 text-meta text-text-muted">
          Policy version <span className="machine">{data.policyVersion}</span>
        </p>
      </Card>
    </section>
  )
}

function Compliance({ notes }: { readonly notes: readonly string[] }) {
  return (
    <section aria-labelledby="compliance-heading" className="space-y-3">
      <header className="space-y-1">
        <Eyebrow>How this is made</Eyebrow>
        <h2 className="text-title text-text" id="compliance-heading">
          The rules we work to
        </h2>
      </header>
      <Card>
        <ul className="m-0 list-disc space-y-2 ps-5 text-body text-text">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
