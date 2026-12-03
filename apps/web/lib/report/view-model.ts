/**
 * The sample report's eleven components, mapped onto what a scan can prove.
 *
 * `MirrorLine Niche Scan — Sample Report.html` carries its own build spec and
 * names eleven components in order: cover, scan metrics, key findings, winner
 * list, format cards, guarantee, gap analysis, first ten, 30-day plan,
 * compliance note, offer ladder. That is the mandatory structural reference,
 * and this module is the contract between it and the data we actually hold.
 *
 * ============================================================================
 * Five of the eleven cannot be built, and that is the finding
 * ============================================================================
 *
 * The sample is a *designed* artefact. Its numbers were written to show what
 * the page looks like full, which is the right way to design a page and the
 * wrong way to decide what a scan measures. Checked against the pipeline:
 *
 * | Component | Needs | Have |
 * |---|---|---|
 * | Opportunity Score 0–100 | a scoring model | **nothing.** `opportunityScore` appears nowhere in the repo |
 * | Scan metrics | top-quartile median views, posting-gap multiple | **nothing.** Both need account-level aggregates we never collect |
 * | Winner list ×5 | 5 accounts with followers, avg views, cadence | **nothing.** `TrendExample` describes a *post*; we do not enumerate accounts |
 * | Gap analysis ×5 | client values vs a benchmark | **nothing real.** The client side would come from `@mirrorline/mock`, the benchmark side does not exist |
 * | First **ten** briefs | 10 complete briefs | **three.** `IDEAS_KEPT = 3`, which is also exactly what the guarantee promises |
 *
 * Building them would mean inventing a score, a quartile, five accounts and a
 * client baseline. Non-negotiable 7 forbids fabricated results; RD-10 forbids
 * synthetic evidence in a customer-publishable report. A faked opportunity
 * score is not a placeholder — it is the most quotable number on the page, and
 * the first thing a client would repeat to somebody else.
 *
 * **Master v1.2 §8.1 already decided this**, and it is the controlling source
 * on report scope: *"Retain the target report's order and design language,
 * omitting deferred sections instead of showing invented numbers or empty
 * faux-analytics… Report v1 is an actionable content plan, not a quantitative
 * competitive audit."* Its own V1 table lists six components, not eleven.
 *
 * So the sample governs **order and design language**, §8.1 governs **scope**,
 * and where they disagree the omission is recorded rather than filled.
 *
 * ============================================================================
 * Omissions are typed, not absent
 * ============================================================================
 *
 * A component we cannot build is returned as `omitted` **with a reason**,
 * rather than simply left out of the list. Two reasons:
 *
 * - A surface handed a short list cannot tell "this scan found no posting
 *   patterns" from "this product does not measure cadence", and those deserve
 *   different words on the page.
 * - An omission with a machine-readable reason is reviewable. When a scoring
 *   model does land, the compiler points at every place that assumed it was
 *   missing.
 *
 * The one thing a surface must never do is render an omitted component with a
 * zero, a dash or a skeleton. `15 §8`'s rule, which `studio/accounts.ts`
 * already states better than this comment could: *"It is not wrong empty. It
 * is wrong full."*
 */

import type {
  Claim,
  FormatFinding,
  LengthFinding,
  NicheReportFindings,
  ReportSource,
} from '../niche-scan/report'

import type { ReportSnapshot, SnapshotBrief } from './snapshot'

/**
 * The eleven components, in the sample report's order.
 *
 * The order is load-bearing: §8.1 says to retain it, and a client reading the
 * guarantee *after* the briefs it applies to is reading a different document.
 */
export const REPORT_COMPONENTS = [
  'cover',
  'scan-metrics',
  'key-findings',
  'winner-list',
  'format-cards',
  'guarantee',
  'gap-analysis',
  'first-videos',
  'plan-30',
  'compliance',
  'offer-ladder',
] as const

export type ReportComponentId = (typeof REPORT_COMPONENTS)[number]

/**
 * Why a component is not on the page. Codes, so the UI copy and the audit
 * record are built from one list and cannot drift.
 */
export const OMISSION_REASONS = [
  /** The product does not compute this at all. No scan would fill it. */
  'not-measured',
  /** Needs per-account aggregates; the scan observes posts, not accounts. */
  'account-aggregates-absent',
  /** Would need the client's own metrics, which are mock data today. */
  'client-baseline-unavailable',
  /** Real and deliberate: this scan found nothing to report here. */
  'nothing-found',
  /** Built, but held back from release on commercial grounds. */
  'commercially-held',
] as const

export type OmissionReason = (typeof OMISSION_REASONS)[number]

export interface OmittedComponent {
  readonly id: ReportComponentId
  readonly state: 'omitted'
  readonly reason: OmissionReason
  /** One honest sentence a client may read. Never an apology for a bug. */
  readonly note: string
}

export interface RenderedComponent<T> {
  readonly id: ReportComponentId
  readonly state: 'rendered'
  readonly data: T
}

export type Component<T> = RenderedComponent<T> | OmittedComponent

/** Cover: who it is for and when, with no score. */
export interface CoverData {
  readonly niche: string
  readonly reportId: string
  /** The client's trading name, or null — never the workspace label (D131). */
  readonly brandName: string | null
  readonly serviceArea: string | null
  /** As stored. This module never formats or invents a date. */
  readonly scannedAt: string | null
  /** Platforms the examples were actually found on. Observed, not claimed. */
  readonly platforms: readonly string[]
  /**
   * What this report's evidence is made of, on the cover.
   *
   * The cover previously disclosed the evidence only by **omission**: with no
   * observed posts the "Observed on" row simply did not render, and a row that
   * is absent tells a reader nothing. Everything else on the cover — the
   * client's name, the niche, the date, "Prepared by Mirrorline" — reads as the
   * frontispiece of a research document, so a reader arrives at page 3
   * believing posts were counted.
   *
   * So the basis is stated, in a sentence, before any of it is relied on. It is
   * derived from `scanCounts` and nothing else, which is why it cannot drift
   * from the numbers the metrics section prints.
   */
  readonly evidenceBasis: string
  /** The report's title, already matched to what the evidence can carry. */
  readonly title: string
}

/**
 * What the evidence behind this report actually is, in three states (V31-2).
 *
 * The report's two largest claims were unconditional strings: the printed
 * cover's `What is working in {niche}` and the format section's `What is
 * working, decoded`. Both assert measured performance. The earlier correction
 * made the summary prose and the cover's lead sentence evidence-dependent and
 * left the headings alone — so a report that observed no posts still opened, in
 * its largest type, with a performance claim it spent the next page
 * disclaiming. A heading outranks the sentence beneath it.
 *
 * Three states rather than two, because **observed posts alone do not
 * establish that anything performed**. Seeing a post tells you it exists; it
 * does not tell you it succeeded. The scan does store `views` and
 * `viewsPerFollower` on an example, so the distinction is real rather than
 * theoretical — and when every example comes back with both null, which is the
 * common case, "working" is not earned and the heading must not claim it.
 *
 * - `measured` — posts observed **and** at least one carries a view figure.
 *   The only state in which a reach figure may be named at all.
 * - `observed` — posts observed, no view figures. We saw what is being made,
 *   not what succeeded.
 * - `guidance` — no posts observed. Published guidance only.
 *
 * ============================================================================
 * `measured` does not mean "working" either
 * ============================================================================
 *
 * The first version of this said `measured` was "the only state in which 'what
 * is working' is a true sentence". It is not, and the owner caught it: **a view
 * count measures distribution, not success.** It says a post was shown to N
 * people. It does not say the format worked, that it worked *for this account*,
 * or that it produced a single thing the client wanted — a post can take
 * 40,000 views and sell nothing, and plenty do.
 *
 * So all three states now describe **what was seen**, and none of them claims
 * an outcome. `measured` says views were counted, because that is the whole of
 * what the figure supports. The three-state distinction is unchanged and still
 * worth having: it is the difference between a figure, an observation and a
 * recommendation, which are three different standards of evidence.
 */
export type EvidenceStanding = 'measured' | 'observed' | 'guidance'

export function evidenceStanding(findings: NicheReportFindings): EvidenceStanding {
  if (findings.examples.length === 0) return 'guidance'

  const measured = findings.examples.some(
    (example) => example.views !== null || example.viewsPerFollower !== null,
  )
  return measured ? 'measured' : 'observed'
}

/**
 * The report's title, as a claim the evidence can carry.
 *
 * Returned from here rather than templated at the call site, so the printed
 * cover and anything else that titles the document cannot drift apart.
 */
export function reportTitle(niche: string, standing: EvidenceStanding): string {
  if (standing === 'measured') return `What is getting views in ${niche}`
  if (standing === 'observed') return `What is being posted in ${niche}`
  return `What we recommend for ${niche}`
}

/** The format section's heading, under the same rule and the same three states. */
export function formatsHeading(standing: EvidenceStanding): string {
  if (standing === 'measured') return 'What is getting views, decoded'
  if (standing === 'observed') return 'What is being posted, decoded'
  return 'What we recommend, decoded'
}

/**
 * The cover's one-sentence evidence disclosure.
 *
 * Exported and pure so the screen cover, the print cover and the tests all read
 * the same sentence. The zero-posts case is the one that matters and it says so
 * plainly rather than hedging: a reader who gets no further than the cover
 * should still know the formats are direction rather than measurement.
 */
export function coverEvidenceBasis(
  // Narrowed to the two fields it reads rather than taking the whole
  // `ScanCountsData`. It does not consult the source list or the caveat, and a
  // parameter that demanded them would make every caller and every test supply
  // data this function ignores.
  counts: Pick<ScanCountsData, 'postsObserved' | 'sourcesConsulted'>,
): string {
  const sources = `${counts.sourcesConsulted} published ${counts.sourcesConsulted === 1 ? 'source' : 'sources'}`

  if (counts.postsObserved === 0 && counts.sourcesConsulted === 0) {
    return 'This scan recorded no posts and no published sources, so nothing in it is a measurement.'
  }
  if (counts.postsObserved === 0) {
    return `Based on ${sources} and no observed posts. Read the formats as informed direction, not as measured performance.`
  }
  return `Based on ${counts.postsObserved} observed ${counts.postsObserved === 1 ? 'post' : 'posts'} and ${sources}.`
}

/**
 * A report id a person can read out over the phone (RQ-02).
 *
 * The stored id is a UUID, and it was the most prominent string on the cover
 * after the client's own name. This is a **presentation of the same id**, not
 * a second identifier: the first eight hex characters, uppercased and split.
 * Nothing stores it, nothing looks a report up by it, and the full id stays on
 * the cover underneath so support can still find the row.
 *
 * Collisions are possible in principle and do not matter: this is a label for
 * a human conversation, and the thing it labels is printed beside it.
 */
export function reportReference(reportId: string): string {
  const hex = reportId.replace(/[^0-9a-f]/gi, '').toUpperCase()
  if (hex.length < 8) return reportId
  return `MR-${hex.slice(0, 4)}-${hex.slice(4, 8)}`
}

/**
 * The executive summary a business owner reads first (RQ-16).
 *
 * Every line is assembled from something already in the report — the formats
 * the scan found and why each was judged to fit, what the evidence actually
 * consists of, and the objectives the briefs were written against. **Nothing
 * here is new information**, which is the point: a summary that introduced a
 * finding would be a finding nobody had grounded.
 *
 * Three rules it follows:
 *
 * - **No performance claim.** It says what the evidence supports and what to
 *   do next. It never says what will happen, because nothing measured that.
 * - **Business-specific and general are separated**, because a reader cannot
 *   otherwise tell "we found this about your niche" from "this is how short
 *   video works".
 * - **Returns `null` rather than padding.** With no formats and no briefs
 *   there is no opportunity to summarise, and an empty summary block is the
 *   faux-analytics §8.1 forbids.
 */
export interface OpportunitySummaryData {
  /** What the available evidence supports, in this niche, for this account. */
  readonly supported: readonly string[]
  /** What the client should do next. Practical, and none of it a promise. */
  readonly nextSteps: readonly string[]
  /** What the evidence is made of, stated before any of it is relied on. */
  readonly evidenceCharacter: string
}

export function opportunitySummary(input: {
  readonly brandName: string | null
  readonly formats: readonly FormatFinding[]
  readonly briefs: readonly SnapshotBrief[]
  readonly postsObserved: number
  readonly sourcesConsulted: number
}): OpportunitySummaryData | null {
  const { brandName, formats, briefs, postsObserved, sourcesConsulted } = input
  if (formats.length === 0 && briefs.length === 0) return null

  const who = brandName ?? 'this account'
  const complete = briefs.filter((brief) => brief.isComplete).length

  // The fit reasons are the one genuinely account-specific thing the scan
  // writes, so they lead. Formats without one are counted, never invented for.
  const reasoned = formats.filter((format) => format.fitReason !== null)

  const supported: string[] = []
  if (formats.length > 0) {
    // "are working in this niche" is a claim about observed performance, and
    // with no observed posts the scan measured no performance at all — so the
    // summary said the one thing the rest of the report spends its length
    // disclaiming. The verb follows the evidence: observed posts earn
    // "working", published guidance earns "recommended", and neither borrows
    // the other's word. The reasons are a judgement either way, so that clause
    // is unchanged.
    const standing =
      postsObserved === 0
        ? `${formats.length} content ${formats.length === 1 ? 'format is' : 'formats are'} recommended for this niche, from published guidance rather than from posts this scan observed`
        : `${formats.length} content ${formats.length === 1 ? 'format is' : 'formats are'} working in this niche`
    supported.push(
      `${standing}, and ${
        reasoned.length === 0
          ? 'this scan did not record why each one suits you'
          : `${reasoned.length} of them ${reasoned.length === 1 ? 'carries a stated reason' : 'carry stated reasons'} for suiting ${who}`
      }.`,
    )
  }
  if (complete > 0) {
    supported.push(
      `${complete} ready-to-film ${complete === 1 ? 'brief rests' : 'briefs rest'} on a fact from your own profile, so nothing in ${
        complete === 1 ? 'it' : 'them'
      } claims anything you have not already told us.`,
    )
  }
  for (const format of reasoned.slice(0, 2)) {
    supported.push(`${format.name} — ${format.fitReason ?? ''}`)
  }

  const evidenceCharacter =
    postsObserved === 0
      ? `This report rests on ${sourcesConsulted} published ${sourcesConsulted === 1 ? 'source' : 'sources'} and no observed posts, so read the formats as informed direction rather than as measured performance.`
      : `This report rests on ${postsObserved} observed ${postsObserved === 1 ? 'post' : 'posts'} and ${sourcesConsulted} published ${sourcesConsulted === 1 ? 'source' : 'sources'}.`

  const nextSteps: string[] = []
  if (complete > 0) {
    nextSteps.push(
      `Film the ${complete === 1 ? 'brief' : 'briefs'} below as written — each one names its shots, its length and what it must not say.`,
    )
    nextSteps.push('Post them across a week rather than together, so each gets its own audience.')
  }
  nextSteps.push(
    'Bring the results back and we will tell you which format to repeat, from your own numbers rather than from this research.',
  )

  return { supported, nextSteps, evidenceCharacter }
}

/** The honest half of scan metrics: counts of things we really looked at. */
export interface ScanCountsData {
  readonly postsObserved: number
  readonly sourcesConsulted: number
  /** Set when the scan itself said the evidence was thin. */
  readonly evidenceCaveat: string | null
  /**
   * The sources the count counts, so it can be checked (V31-3).
   *
   * `sourcesConsulted` was a bare number: the report said "Sources consulted —
   * 4" and never named one, so the client could neither audit the figure nor
   * follow a finding back to where it came from. The list travels **with** the
   * count, in the same component, which is what makes them impossible to
   * disagree — both come off `findings.sourcesUsed`, one as `.length` and one
   * whole.
   */
  readonly sources: readonly ReportSource[]
}

export interface KeyFindingData {
  readonly headline: string
  /** `posts` or `guidance`, **as the write leg claimed it**. Kept verbatim. */
  readonly basis: Claim['basis']
  /**
   * The basis after reconciling it against what the scan actually observed.
   *
   * `basis` is written by the write leg; `postsObserved` is counted by the
   * research leg from `examples`. Nothing used to compare them, so a report
   * could print "0 public posts observed" at the top and badge a finding
   * "From posts we observed" below it. `unverifiable` is that contradiction,
   * named rather than resolved — see `keyFindings`.
   */
  readonly provenance: Claim['basis'] | 'unverifiable'
  /** Set when the finding takes a side in the niche. */
  readonly brandRisk: string | null
}

/**
 * How well a format suits this account, in words.
 *
 * The scan's `fit_score` is a 0–10 integer the agent assigns from a profile it
 * read. A number out of ten is the notation of a measurement, and this one is
 * a judgement — so the number does not reach the page at all.
 *
 * Carrying the digit and captioning it was the first attempt (RQ-05) and it did
 * not work: the owner read `Fit 9 / 10` beside a filled bar on pages 3–4 and
 * took it for observed performance, which is exactly what the caption was
 * written to prevent. A reader believes the chart over the footnote, every
 * time. The only repair that holds is to stop printing a figure nobody
 * measured, which is why `fit` is **absent** from `FormatCardData` rather than
 * present and unused — a field that is not there cannot be rendered again by
 * accident.
 */
export type FitBand = 'strong' | 'good' | 'possible' | 'weak'

/** Band thresholds, inclusive lower bounds on the scan's 0–`FIT_MAX` scale. */
const FIT_BANDS: readonly { readonly from: number; readonly band: FitBand }[] = [
  { from: 8, band: 'strong' },
  { from: 6, band: 'good' },
  { from: 4, band: 'possible' },
  { from: 0, band: 'weak' },
]

export function fitBand(fit: number): FitBand {
  return FIT_BANDS.find((entry) => fit >= entry.from)?.band ?? 'weak'
}

/**
 * The band in client-readable words.
 *
 * Each one says *what* it is a judgement about — suiting this business — so the
 * phrase cannot be read as a ranking of the format or a forecast of its reach.
 */
export const FIT_BAND_LABEL: Readonly<Record<FitBand, string>> = {
  strong: 'Suits this business well',
  good: 'Suits this business',
  possible: 'Might suit this business',
  weak: 'Probably does not suit this business',
}

export interface FormatCardData {
  readonly name: string
  readonly whyItWorks: string
  readonly beats: readonly string[]
  /** A judgement in words. There is deliberately no number here; see `FitBand`. */
  readonly fitBand: FitBand
  readonly fitReason: string | null
  /** The length ranges the scan found. Shared across cards, as the scan has them. */
  readonly lengths: readonly LengthFinding[]
}

export interface GuaranteeData {
  /** Rendered verbatim from the constant. Never paraphrased, never from a CMS. */
  readonly text: string
  readonly policyVersion: string
  readonly passed: boolean
  readonly qualifyingFormatCount: number
  readonly required: number
  /** Why it did not pass, per brief. Empty when it did. */
  readonly failures: readonly string[]
}

export interface FirstVideosData {
  readonly briefs: readonly SnapshotBrief[]
  /** What we produce, stated rather than compared to the sample's ten. */
  readonly produced: number
  /**
   * How many of those carry every component the contract asks for.
   *
   * Separate from `produced`, and read off `SnapshotBrief.isComplete` rather
   * than recomputed: the header said "3 complete briefs" from a raw count
   * while three of them printed "Still to be filled in on this brief:
   * four-beats" underneath. A count is not a verdict.
   */
  readonly complete: number
  readonly guaranteeRequires: number
}

/** How many distinct formats the guarantee promises. */
export const GUARANTEE_FORMATS_REQUIRED = 3

/** How many key findings the sample asks for. Exactly three. */
export const KEY_FINDINGS_WANTED = 3

/** How many format cards the sample shows. */
export const FORMAT_CARDS_WANTED = 4

/** Counts, not a score. Everything here was counted rather than modelled. */
function scanCounts(findings: NicheReportFindings): ScanCountsData {
  return {
    postsObserved: findings.examples.length,
    sourcesConsulted: findings.sourcesUsed.length,
    evidenceCaveat: findings.evidenceCaveat,
    // The same array the count is taken from, not a filtered or re-ordered
    // copy. Anything dropped here would make the number unverifiable again.
    sources: findings.sourcesUsed,
  }
}

/** Platforms actually seen in the examples, deduplicated, in first-seen order. */
export function platformsObserved(findings: NicheReportFindings): readonly string[] {
  const seen: string[] = []
  for (const example of findings.examples) {
    if (!seen.includes(example.platform)) seen.push(example.platform)
  }
  return seen
}

/**
 * Up to three findings, strongest basis first.
 *
 * `posts` before `guidance`, because an observation outranks an opinion and a
 * client skimming three lines should get the observed ones. Within a basis the
 * scan's own order is kept — it ranked them, and re-ranking on a dimension we
 * did not measure is how an invented ranking gets born.
 *
 * Fewer than three is returned as fewer than three. Padding to three with
 * topics the scan did not treat as findings would be inventing a finding.
 */
/**
 * Reconcile what a claim says it rests on against what the scan actually saw.
 *
 * A claim badged `posts` in a report that observed **no** posts is a
 * contradiction, and there are three things we could do with it. Relabel it
 * `guidance` — a quiet repair that asserts a provenance nobody established.
 * Drop the finding — hides a claim that may be perfectly true, to tidy a
 * badge. Or say we cannot vouch for where it came from, which is the only one
 * of the three that is honest, and is what `unverifiable` is.
 */
function provenanceOf(claim: Claim, postsObserved: number): KeyFindingData['provenance'] {
  if (claim.basis === 'posts' && postsObserved === 0) return 'unverifiable'
  return claim.basis
}

export function keyFindings(findings: NicheReportFindings): readonly KeyFindingData[] {
  const claims: readonly Claim[] = [...findings.topHooks, ...findings.topics]
  const observed = claims.filter((claim) => claim.basis === 'posts')
  const guidance = claims.filter((claim) => claim.basis !== 'posts')
  const postsObserved = findings.examples.length

  return [...observed, ...guidance].slice(0, KEY_FINDINGS_WANTED).map((claim) => ({
    headline: claim.text,
    basis: claim.basis,
    provenance: provenanceOf(claim, postsObserved),
    brandRisk: claim.brandRisk,
  }))
}

export function formatCards(findings: NicheReportFindings): readonly FormatCardData[] {
  return findings.topFormats.slice(0, FORMAT_CARDS_WANTED).map((format: FormatFinding) => ({
    name: format.name,
    whyItWorks: format.whyItWorks,
    beats: format.beats,
    fitBand: fitBand(format.fit),
    fitReason: format.fitReason,
    lengths: findings.lengths,
  }))
}

/** The omission notes, in client-readable words, per reason. */
const OMISSION_NOTES: Readonly<Record<OmissionReason, string>> = {
  'not-measured':
    'This scan does not measure that yet, so there is nothing here rather than an estimate.',
  // The old wording — "We looked at individual posts rather than ranking
  // accounts" — asserted an observation. These notes are keyed by reason and
  // cannot see `postsObserved`, so in a report that observed no posts it stated
  // a thing that had not happened, in the very section whose job is to say what
  // we did not do. Rewritten to say only what is true in both states: we do not
  // rank accounts, so there is no table. What the scan *did* read is counted
  // honestly a page earlier, by `scanCounts`.
  'account-aggregates-absent':
    'This scan does not rank or compare accounts, so there is no per-account table. It reports formats and the evidence behind them rather than a league table of who is winning.',
  'client-baseline-unavailable':
    'Comparing you with the top of your niche needs your own numbers connected first.',
  'nothing-found': 'This scan found nothing solid enough to report here.',
  'commercially-held': 'Not published yet.',
}

function omit(id: ReportComponentId, reason: OmissionReason): OmittedComponent {
  return { id, state: 'omitted', reason, note: OMISSION_NOTES[reason] }
}

function render<T>(id: ReportComponentId, data: T): RenderedComponent<T> {
  return { id, state: 'rendered', data }
}

export interface ReportViewInput {
  readonly snapshot: ReportSnapshot
  readonly brandName: string | null
  readonly serviceArea: string | null
  readonly scannedAt: string | null
  readonly guaranteeText: string
  readonly guaranteePolicyVersion: string
  /**
   * Whether the priced offer ladder may be shown.
   *
   * Defaults to false. The ladder is approved but held pending commercial
   * readiness, so the report must render completely without it — and a report
   * that silently priced itself from a held source would be the worst possible
   * way for that hold to end.
   */
  readonly offerLadderReleased?: boolean
  /**
   * Whether the refund guarantee may be shown as an active promise.
   *
   * **Defaults to false, and that is the decision rather than a precaution.**
   * The wording in `guarantee/gate.ts` is approved and the gate that enforces
   * it runs on every report — but publishing the sentence is a separate act
   * from enforcing it, and the public release of it is held (PR #60). A report
   * that printed "or we will refund your $79" before refunds exist would be
   * making a commercial promise nothing downstream can keep yet.
   *
   * It is the **same mechanism as `offerLadderReleased`** and deliberately so:
   * one release flag per held commercial surface, both omitting with
   * `commercially-held`, neither inventing a second kind of switch.
   *
   * Three things are unaffected by holding it, and each matters:
   *
   * - `GUARANTEE_TEXT` is untouched. The constant stays canonical, and nothing
   *   downstream starts paraphrasing it because the section is absent.
   * - **The gate still runs.** `snapshot.guarantee` is computed either way, so
   *   `isPublishable` still fails closed on a report that would not qualify.
   *   Holding the promise never relaxes the promise.
   * - The omission is `commercially-held`, which `materialOmissions` excludes,
   *   so a client is not told about our own release schedule.
   *
   * Pass `true` for local development, a labelled fixture demonstration,
   * internal review, or an authorised preview — the surfaces the owner's
   * directive permits. That is one argument at one call site, which is why no
   * environment switch exists for it.
   */
  readonly guaranteeReleased?: boolean
}

export interface ReportView {
  /**
   * What this report's evidence can carry, decided once (V31-2).
   *
   * On the view rather than on a component, because two surfaces word
   * themselves from it — the cover's title and the formats heading — and a
   * heading that disagreed with the cover above it would be worse than either
   * wording alone.
   */
  readonly standing: EvidenceStanding
  readonly cover: Component<CoverData>
  readonly scanMetrics: Component<ScanCountsData>
  readonly keyFindings: Component<readonly KeyFindingData[]>
  readonly winnerList: OmittedComponent
  readonly formatCards: Component<readonly FormatCardData[]>
  readonly guarantee: Component<GuaranteeData>
  readonly gapAnalysis: OmittedComponent
  readonly firstVideos: Component<FirstVideosData>
  readonly plan30: Component<readonly string[]>
  readonly compliance: Component<readonly string[]>
  readonly offerLadder: OmittedComponent | RenderedComponent<null>
  /** Every component, in the sample's order, for a surface that maps over them. */
  readonly ordered: readonly Component<unknown>[]
}

/**
 * The compliance disclosures, from constants.
 *
 * Build note 4 of the sample's spec: the authenticity and cap copy is
 * legal-sensitive and must be rendered from constants rather than editable
 * text. These are statements about how the product works, so they are the same
 * for every report — deriving them from a scan would be a category error.
 */
export const COMPLIANCE_NOTES: readonly string[] = [
  'Formats are remade from structure only — new script, new footage, new voice. Nobody else’s video or audio is used.',
  'Every brief is filmed by you, with people and animals you are authorised to record.',
  'Any AI-generated or AI-assisted scene is labelled, in the studio and on the platform.',
  // The labelling line above is a disclosure promise, and on its own it reads
  // as though labelling were the only constraint on a generated scene. It is
  // not: a generated customer result is invented proof whether or not it is
  // labelled, and a client reading this list should be told the prohibition as
  // well as the disclosure. Enforced by `fabricated-outcome-scene`.
  'Customer results, testimonials and before-and-after outcomes are never generated. They are filmed, or they are not published — a label does not make an invented result publishable.',
  'Nothing is posted without your approval, and nothing is posted outside the official platform APIs.',
  'Every format above is marked with whether it came from posts we observed or from published guidance.',
]

/**
 * Map a validated snapshot onto the sample report's components.
 *
 * Pure. Both the screen and the PDF call this, so neither can decide for
 * itself what belongs on the page.
 */
export function reportView(input: ReportViewInput): ReportView {
  const { snapshot } = input
  const { findings } = snapshot

  // Counted before the cover is built, because the cover now discloses what the
  // evidence consists of and must say the same thing the metrics section does.
  const counts = scanCounts(findings)

  // One standing, read once, used by the title and the formats heading. Two
  // call sites deriving it separately is how the cover and the section inside
  // it end up making different claims about the same evidence.
  const standing = evidenceStanding(findings)

  const cover: Component<CoverData> = render('cover', {
    niche: snapshot.niche,
    reportId: snapshot.reportId,
    brandName: input.brandName,
    serviceArea: input.serviceArea,
    scannedAt: input.scannedAt,
    platforms: platformsObserved(findings),
    evidenceBasis: coverEvidenceBasis(counts),
    title: reportTitle(snapshot.niche, standing),
  })

  const scanMetrics: Component<ScanCountsData> =
    counts.postsObserved === 0 && counts.sourcesConsulted === 0
      ? omit('scan-metrics', 'nothing-found')
      : render('scan-metrics', counts)

  const found = keyFindings(findings)
  const keyFindingsComponent: Component<readonly KeyFindingData[]> =
    found.length === 0 ? omit('key-findings', 'nothing-found') : render('key-findings', found)

  const cards = formatCards(findings)
  const formatCardsComponent: Component<readonly FormatCardData[]> =
    cards.length === 0 ? omit('format-cards', 'nothing-found') : render('format-cards', cards)

  // Held by default. The gate above still decided; this only decides whether
  // the client is shown the promise it decided about.
  const guarantee: Component<GuaranteeData> =
    input.guaranteeReleased === true
      ? render('guarantee', {
          text: input.guaranteeText,
          policyVersion: input.guaranteePolicyVersion,
          passed: snapshot.guarantee.guaranteePassed,
          qualifyingFormatCount: snapshot.guarantee.qualifyingFormatCount,
          required: GUARANTEE_FORMATS_REQUIRED,
          failures: snapshot.guarantee.briefs.flatMap((brief) =>
            brief.failures.map((failure) => `${brief.briefId}: ${failure}`),
          ),
        })
      : omit('guarantee', 'commercially-held')

  const firstVideos: Component<FirstVideosData> =
    snapshot.briefs.length === 0
      ? omit('first-videos', 'nothing-found')
      : render('first-videos', {
          briefs: snapshot.briefs,
          produced: snapshot.briefs.length,
          complete: snapshot.briefs.filter((brief) => brief.isComplete).length,
          guaranteeRequires: GUARANTEE_FORMATS_REQUIRED,
        })

  const cadence = findings.postingPatterns.map((claim) => claim.text)
  const plan30: Component<readonly string[]> =
    cadence.length === 0 ? omit('plan-30', 'nothing-found') : render('plan-30', cadence)

  const offerLadder: OmittedComponent | RenderedComponent<null> =
    input.offerLadderReleased === true
      ? render('offer-ladder', null)
      : omit('offer-ladder', 'commercially-held')

  const view: Omit<ReportView, 'ordered'> = {
    standing,
    cover,
    scanMetrics,
    keyFindings: keyFindingsComponent,
    // Not "none found" — we never look. See the table in the module note.
    winnerList: omit('winner-list', 'account-aggregates-absent'),
    formatCards: formatCardsComponent,
    guarantee,
    gapAnalysis: omit('gap-analysis', 'client-baseline-unavailable'),
    firstVideos,
    plan30,
    compliance: render('compliance', COMPLIANCE_NOTES),
    offerLadder,
  }

  return {
    ...view,
    ordered: [
      view.cover,
      view.scanMetrics,
      view.keyFindings,
      view.winnerList,
      view.formatCards,
      view.guarantee,
      view.gapAnalysis,
      view.firstVideos,
      view.plan30,
      view.compliance,
      view.offerLadder,
    ],
  }
}

/** The components this view will actually draw. */
export function renderedIds(view: ReportView): readonly ReportComponentId[] {
  return view.ordered
    .filter((component) => component.state === 'rendered')
    .map((component) => component.id)
}

/** The components it will not, with why. */
export function omittedComponents(view: ReportView): readonly OmittedComponent[] {
  return view.ordered.filter(
    (component): component is OmittedComponent => component.state === 'omitted',
  )
}

/**
 * Omissions a reader needs told about, as opposed to all of them.
 *
 * ## The distinction, and why it is a function rather than a judgement call
 *
 * Every omission is recorded internally — that is what the typed reasons are
 * for. But a client-facing report listing all of them would be a page of
 * diagnostics about our own roadmap, and one listing none of them would be
 * quietly thinner than the sample it was sold from. Neither is honest.
 *
 * The line is **whether the absence changes how the rest of the page should be
 * read**:
 *
 * - `account-aggregates-absent` — a reader who expected "who is winning" needs
 *   to know we looked at posts rather than ranking accounts. Material.
 * - `client-baseline-unavailable` — "you versus the top of your niche" is
 *   absent because we do not hold your numbers. Material, and actionable.
 * - `not-measured` — we do not compute it. Material: the alternative is a
 *   reader assuming we did and found nothing.
 * - `nothing-found` — this scan found nothing solid. **Material**, and the
 *   most important of the four: a thin section with no explanation reads as a
 *   statement about the client's niche.
 * - `commercially-held` — not published yet. **Not material.** It is a fact
 *   about our price list rather than about this research, and a client reading
 *   their own report has no use for it.
 *
 * A function rather than a per-surface decision, so the screen and the PDF
 * cannot disagree about what the client was told.
 */
export function materialOmissions(view: ReportView): readonly OmittedComponent[] {
  return omittedComponents(view).filter((component) => component.reason !== 'commercially-held')
}
