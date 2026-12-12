/**
 * The scan eval — five fixed cases against the real model (D134). `pnpm eval:scan`.
 *
 * ============================================================================
 * Why this exists
 * ============================================================================
 *
 * **Of three live production scans, one produced a report.** Nobody found that
 * out from a test; they found it out from a client-facing report that said
 * "Nothing was saved." The hermetic suite proves the parser, the schema and the
 * budgets, and it cannot prove the only thing that was actually broken: whether
 * a real research run, on a real niche, with a real profile, ends in a report.
 *
 * So this is the regression guard Vlad asked for, and the rule that comes with
 * it: **run it before merging any change to the scan or the script agents, and
 * record the result in the pull request.** A change to `research.ts`,
 * `write-leg.ts`, `notes.ts`, `scan.ts`, `first-videos.ts`, `fact-check.ts` or
 * `report.ts` is a change to the thing this measures.
 *
 * ============================================================================
 * What it measures, per case
 * ============================================================================
 *
 * Success rate, wall clock, searches and **cost**, each read from the rows the
 * run actually wrote rather than from what we meant to spend. `usd` and
 * `web_searches` are the migration's column names — reading them as `cost_usd`
 * and `searches` returns *nothing* and prints a confident `$0`, which briefly
 * looked like a broken spend cap once (see `scan.live.test.ts`).
 *
 * It also records what the runs said, because a failure's shape is the
 * diagnosis: a scan that failed in research is a different bug from one that
 * researched fine and could not write the report twice.
 *
 * ============================================================================
 * It costs real money, and it says how much
 * ============================================================================
 *
 * Five scans at roughly a dollar each. It is `*.live.test.ts` so the hermetic
 * suite can never reach it, it never runs in CI, and running it is a deliberate
 * act. Every case prints its own bill and the summary prints the total.
 *
 * ============================================================================
 * Running one case three times, which is what D needs
 * ============================================================================
 *
 * D132 may only merge after **three consecutive successful preview runs of the
 * dog-trainer profile**. That is this, filtered and repeated:
 *
 *     SCAN_EVAL_CASE=dog-trainers SCAN_EVAL_REPEATS=3 pnpm eval:scan
 *
 * Each repeat is its own workspace and its own report, so three repeats are
 * three independent runs rather than one run measured three times.
 */

import { writeFileSync } from 'node:fs'

import { afterAll, beforeAll, expect, test } from 'vitest'

import { hasAnthropicKey } from '../agents/anthropic-client'
import {
  measureEvidenceBacking,
  unresolvedFormatNames,
  type EvidenceBacking,
} from '../guarantee/evidence-backing'
import { missingComponents } from '../guarantee/from-briefs'
import type { BriefComponent } from '../scripts/brief-contract'
import { parseVideoIdeas } from '../scripts/video-idea'
import { requireServerSupabaseConfig } from '../supabase/env'
import { restDelete, restInsert, restSelect, type RestCredentials } from '../supabase/rest'

import { takeEvidencePassReport, type TracedUrl } from './evidence-pass'
import { takeResearchTraceReport } from './trace-notes'
import { runNicheScan } from './scan'

/**
 * The two §7.1 components the script agent is never asked for (D161, D162).
 *
 * `validation` records a check that has not run when the script is written, and
 * `handoff` references a report row `writeReport` has not created yet. Both are
 * minted at delivery time, so a brief missing only these two is complete as far
 * as the agent is concerned. Any other absence is a component the agent *was*
 * asked for and did not fill.
 */
const MINTED_AT_DELIVERY: ReadonlySet<BriefComponent> = new Set(['validation', 'handoff'])

/**
 * The five cases.
 *
 * Fixed, so the numbers are comparable between runs — an eval whose inputs move
 * measures the inputs. They are five *shapes* rather than five dog trainers:
 *
 * 1. **dog-trainers** — tonight's real profile. The named case, and the one D132
 *    has to pass three times. Dense, visible short-video scene.
 * 2. **physio** — a licensed trade with a strict method boundary, which is the
 *    profile field most likely to make a format unusable.
 * 3. **b2b-bookkeeping** — a niche with very little public short video. Rule 11
 *    says a thin report is a finding, so a *pass* here means an honest
 *    guidance-only report rather than an empty one.
 * 4. **wedding-photography** — the opposite extreme: saturated, visual, and full
 *    of accounts coasting on raw views, which is what the views-per-follower
 *    ranking exists to resist.
 * 5. **no-profile** — the same niche as case 1 with an **empty profile**. The
 *    script agent is not called at all, so a pass is a report with no videos and
 *    the note that says why. It is here because an empty profile is what a brand
 *    new workspace has.
 */
interface EvalCase {
  readonly key: string
  readonly niche: string
  readonly brandName: string | null
  readonly serviceArea: string | null
  readonly method: string | null
  readonly avoid: readonly string[]
  readonly services: readonly { readonly name: string; readonly price: string | null }[]
  readonly handles: Readonly<Record<string, string>>
  /** Do we expect "Your first N videos" to have anything in it? */
  readonly expectsVideos: boolean
}

const CASES: readonly EvalCase[] = [
  {
    key: 'dog-trainers',
    niche: 'independent dog trainers',
    brandName: 'Maya Torres Coaching',
    serviceArea: 'Austin, Texas',
    method: 'positive reinforcement, force-free, no prong, choke or e-collars',
    avoid: ['prong collars', 'e-collars', 'dominance theory'],
    services: [
      { name: 'Private reactive-dog sessions, $150 per session', price: null },
      { name: 'Reactive Rover 6-week package, $750', price: null },
      { name: 'Puppy foundations, $90 per session', price: null },
    ],
    handles: { instagram: '@mayatorrescoaching' },
    expectsVideos: true,
  },
  {
    key: 'physio',
    niche: 'sports physiotherapists',
    brandName: 'Kerr Physio',
    serviceArea: 'Glasgow',
    method: 'graded loading and education, never passive-only treatment',
    avoid: ['dry needling', 'claims that a joint can be put back in place'],
    services: [
      { name: 'Running assessment', price: '£85' },
      { name: 'Return-to-sport block', price: '£420 for 6 sessions' },
    ],
    handles: { instagram: '@kerrphysio' },
    expectsVideos: true,
  },
  {
    key: 'b2b-bookkeeping',
    niche: 'bookkeepers for small construction firms',
    brandName: 'Ledger & Line',
    serviceArea: 'online only, UK',
    method: 'fixed monthly fee, no hourly billing',
    avoid: ['promises about tax refunds'],
    services: [{ name: 'Monthly bookkeeping', price: 'from £240 a month' }],
    handles: {},
    expectsVideos: true,
  },
  {
    key: 'wedding-photography',
    niche: 'wedding photographers',
    brandName: 'Alder & Oak Photography',
    serviceArea: 'Portland, Oregon',
    method: 'documentary, no posed group shots beyond the family set',
    avoid: ['drone footage', 'heavy presets'],
    services: [
      { name: 'Full day coverage', price: '$4,200' },
      { name: 'Elopement half day', price: '$1,800' },
    ],
    handles: { instagram: '@alderandoakphoto' },
    expectsVideos: true,
  },
  {
    key: 'no-profile',
    niche: 'independent dog trainers',
    brandName: null,
    serviceArea: null,
    method: null,
    avoid: [],
    services: [],
    handles: {},
    // No facts, so every draft would fail the fact check and the agent is not
    // called. A report with no videos and an honest note is the right outcome.
    expectsVideos: false,
  },
]

/**
 * How often the scan has to end in a report for the suite to pass.
 *
 * 0.8 — four of five. Not 1.0, because one case is deliberately a thin niche and
 * a live model occasionally has a bad run, and a guard that cries wolf gets
 * switched off. Not lower, because two failures in three is the state this whole
 * change exists to leave behind.
 *
 * **The named case is asserted separately and absolutely.** A run where
 * `dog-trainers` fails is a failed run whatever the other four did: it is the
 * profile the product was reviewed on.
 */
const MIN_SUCCESS_RATE = 0.8

/** A scan is research plus two write attempts plus the script agent. */
const CASE_TIMEOUT_MS = 16 * 60 * 1000

const SELECTED = process.env.SCAN_EVAL_CASE ?? ''
const REPEATS = Math.max(1, Number.parseInt(process.env.SCAN_EVAL_REPEATS ?? '1', 10) || 1)

const selected = SELECTED === '' ? CASES : CASES.filter((entry) => entry.key === SELECTED)

const runId = globalThis.crypto.randomUUID().slice(0, 8)

interface Row {
  readonly id: string
}

interface RunRow {
  readonly agent: string
  readonly status: string
  readonly web_searches: number | null
  readonly usd: number | string | null
  readonly reason: string | null
}

interface ReportRow {
  readonly id: string
  readonly status: string
  readonly top_formats: readonly unknown[] | null
  readonly first_videos: readonly unknown[] | null
}

interface DraftRow {
  readonly status: string
}

interface Measurement {
  readonly key: string
  readonly attempt: number
  readonly ok: boolean
  readonly outcome: string
  readonly seconds: number
  readonly searches: number
  readonly usd: number
  readonly formats: number
  readonly videos: number
  readonly withheld: number
  /** Kept ideas whose only absent §7.1 components are the two minted later. */
  readonly briefsComplete: number
  /** Evidence references that survived grounding, across every kept idea. */
  readonly evidenceRefs: number
  /** Profile facts that survived grounding, across every kept idea. */
  readonly factRefs: number
  /** The components an idea was asked for and did not carry, named. */
  readonly missing: readonly string[]
  readonly reasons: readonly string[]
  /**
   * What the evidence alone says about the guarantee (#87).
   *
   * `evidenceRefs` above is one unclassified total, and E-02's scoring asks
   * per case for a *distinct qualifying format count*. A total cannot answer
   * that: three kept references are equally three qualifying observations and
   * three published guides. EV-4 ran into exactly this — two of its three runs
   * reported `examples=0/0` and nothing said whether their briefs were still
   * post-backed through the research sources.
   */
  readonly backing: EvidenceBacking
  /**
   * Brief format names matching no row in the report's own `top_formats`.
   *
   * A brief built on a format the report never analysed is one the reader
   * cannot look up, and a distinct-format count that counts it is counting
   * something the report does not contain.
   */
  readonly unresolvedFormats: readonly string[]
  /**
   * Every URL the supplementary evidence pass offered, with its verdict.
   *
   * Empty when the pass did not run, which is a different thing from a pass
   * that ran and found nothing — `evidencePassRan` is what tells them apart.
   */
  readonly passUrls: readonly TracedUrl[]
  readonly evidencePassRan: boolean
  /**
   * Every post url **leg one** wrote, with its verdict.
   *
   * The stage that matters most, and the one that went unchecked longest: the
   * supplementary pass adds a link or two, while `whereSeen` is where nearly
   * all post-backed evidence comes from. A run can only be called clean when
   * both stages are.
   */
  readonly researchUrls: readonly TracedUrl[]
  /**
   * False when the run's search results could not be read at all.
   *
   * Reported, and fatal to the success criterion. Those urls were **kept** in
   * production — deleting a run's whole evidence base over our own parser bug
   * is the worse failure — so the eval is the thing that must refuse to call
   * such a run verified.
   */
  readonly researchCheckable: boolean
}

/** Shouted when a url is not backed, because that is what must catch the eye. */
function verdictMark(verdict: TracedUrl['verdict']): string {
  if (verdict === 'traceable') return 'traceable'
  return verdict === 'unchecked' ? 'UNCHECKED' : 'UNTRACEABLE'
}

/** One url line in the report, with its verdict spelled out. */
function urlLine(entry: TracedUrl): string {
  return `[${verdictMark(entry.verdict)}] ${entry.formatName} — ${entry.url}`
}

/**
 * The guarantee inputs this harness cannot supply, and will not pretend to.
 *
 * Brand validation and human review are PR #79's, and their tables are not in
 * preview until its migration lands. The final verdict needs both. Printing
 * `not-evaluated` is the point: a line omitted reads as a question that never
 * came up, and `checkGuarantee` remains the only thing allowed to answer it.
 */
const UNAVAILABLE_INPUTS = 'brand=not-evaluated · review=not-evaluated · guarantee=not-evaluated'

let serviceRole: RestCredentials
const created: string[] = []
const measurements: Measurement[] = []

beforeAll(() => {
  if (selected.length === 0) {
    throw new Error(
      `SCAN_EVAL_CASE="${SELECTED}" matches no case. Known: ${CASES.map((entry) => entry.key).join(', ')}`,
    )
  }
  if (!hasAnthropicKey(process.env)) {
    throw new Error(
      'The scan eval calls the real model and needs ANTHROPIC_API_KEY in apps/web/.env.local (or exported).',
    )
  }

  const server = requireServerSupabaseConfig()
  // `accessToken: null` is how `rest.ts` says "no user identity" — the service
  // role sends only an apiKey.
  serviceRole = { url: server.url, apiKey: server.serviceRoleKey, accessToken: null }
})

afterAll(async () => {
  // One delete per workspace; the report, its examples, its drafts and its runs
  // go with it. D76 put every preview on one project, so leaving rows behind
  // would pile them up where real work happens.
  for (const workspaceId of created) {
    await restDelete(serviceRole, `workspaces?id=eq.${workspaceId}`)
  }

  if (measurements.length === 0) return

  const passed = measurements.filter((entry) => entry.ok)
  const rate = passed.length / measurements.length
  const totalUsd = measurements.reduce((sum, entry) => sum + entry.usd, 0)
  const totalSeconds = measurements.reduce((sum, entry) => sum + entry.seconds, 0)

  const rows = measurements
    .map(
      (entry) =>
        `  ${entry.ok ? 'PASS' : 'FAIL'}  ${entry.key}#${entry.attempt}  ` +
        `${entry.seconds}s  ${entry.searches} search(es)  $${entry.usd.toFixed(3)}  ` +
        `formats=${entry.formats} videos=${entry.videos} withheld=${entry.withheld}\n` +
        `        briefs: ${entry.briefsComplete}/${entry.videos} complete  ` +
        `${entry.evidenceRefs} evidence ref(s) kept  ${entry.factRefs} fact ref(s) kept\n` +
        `        evidence: ${entry.backing.postObservations} post-backed  ` +
        `${entry.backing.guidanceRefs} guidance  ${entry.backing.unavailableRefs} unavailable\n` +
        `        qualifying: ${entry.backing.postBackedBriefs} brief(s)  ` +
        `${entry.backing.distinctPostBackedFormats} distinct format(s)  ` +
        `evidence-dimension=${entry.backing.wouldQualifyOnEvidence ? 'would qualify' : 'would not qualify'}\n` +
        `        ${UNAVAILABLE_INPUTS}` +
        (entry.backing.failureCodes.length > 0
          ? `\n        evidence failures: ${entry.backing.failureCodes.join(', ')}`
          : '') +
        (entry.unresolvedFormats.length > 0
          ? `\n        formats not in this report: ${entry.unresolvedFormats.join(', ')}`
          : '') +
        (entry.missing.length > 0 ? `\n        missing: ${entry.missing.join(', ')}` : '') +
        (entry.ok ? '' : `\n        why: ${entry.outcome}`) +
        (entry.reasons.length > 0 ? `\n        runs: ${entry.reasons.join(' | ')}` : '') +
        /*
         * The evidence pass, per run, URL by URL.
         *
         * "did not run" and "ran and found nothing" are printed differently
         * on purpose: the first means the research already had what the
         * guarantee needs, and the second means it did not and we could not
         * find more. A single "0 urls" line would hide which happened.
         */
        /*
         * Leg one's own urls first, because that is where the evidence is.
         */
        (entry.researchUrls.length === 0
          ? '\n        research urls: none written'
          : `\n        research urls: ${entry.researchUrls.length} written, ` +
            `${entry.researchUrls.filter((u) => u.verdict === 'untraceable').length} untraceable, ` +
            `${entry.researchUrls.filter((u) => u.verdict === 'unchecked').length} unchecked` +
            (entry.researchCheckable ? '' : ' (SEARCH RESULTS UNREADABLE)') +
            '\n' +
            entry.researchUrls.map((u) => `          ${urlLine(u)}`).join('\n')) +
        (!entry.evidencePassRan
          ? '\n        evidence pass: did not run (research already had enough)'
          : entry.passUrls.length === 0
            ? '\n        evidence pass: ran, returned no urls'
            : `\n        evidence pass: ${entry.passUrls.length} url(s), ` +
              `${entry.passUrls.filter((u) => u.verdict === 'untraceable').length} untraceable\n` +
              entry.passUrls.map((u) => `          ${urlLine(u)}`).join('\n')),
    )
    .join('\n')

  /*
   * The guarantee's own number, said out loud.
   *
   * The success rate above counts reports produced; this counts reports that
   * could be *delivered* under the guarantee, which is a different and
   * stricter question — `MIN_QUALIFYING_FORMATS` distinct post-backed formats.
   * They were the same number until a run produced a perfectly good report
   * with no post-backed evidence in it, which under the guarantee is a refund.
   */
  const qualifying = measurements.filter((entry) => entry.backing.wouldQualifyOnEvidence)
  const qualifyingRate = measurements.length === 0 ? 0 : qualifying.length / measurements.length

  /*
   * The spot-check list, and it is the point of the whole report.
   *
   * Five URLs a person opens by hand. "Traceable" means a search result in
   * that same run returned it — it does **not** mean the page shows the
   * format it is filed under, and no amount of code can establish that. So
   * the evidence ends in somebody clicking five links, and the sample is
   * taken across runs rather than from the first, which would over-sample
   * whichever run happened to produce the most.
   */
  const everyUrl = measurements.flatMap((entry) => [
    ...entry.researchUrls.map((url, index) => ({
      ...url,
      index,
      stage: 'research' as const,
      run: `${entry.key}#${entry.attempt}`,
    })),
    ...entry.passUrls.map((url, index) => ({
      ...url,
      index,
      stage: 'pass' as const,
      run: `${entry.key}#${entry.attempt}`,
    })),
  ])

  // Interleaved by position within each run, so five links are spread across
  // runs rather than taken from whichever run produced the most.
  const spread = [...everyUrl].sort((a, b) => a.index - b.index)
  const spotCheck = spread.slice(0, 5)
  const untraceableTotal = everyUrl.filter((url) => url.verdict === 'untraceable').length
  const uncheckedTotal = everyUrl.filter((url) => url.verdict === 'unchecked').length

  const spotCheckBlock =
    everyUrl.length === 0
      ? '[scan-eval] no urls were written at all, so there is nothing to open by hand\n'
      : `[scan-eval] OPEN THESE BY HAND (${spotCheck.length} of ${everyUrl.length}) — ` +
        'traceable means a search in that run returned the url, NOT that the page shows the ' +
        'format it is filed under:\n' +
        spotCheck
          .map(
            (url, i) =>
              `  ${i + 1}. [${verdictMark(url.verdict)}] ${url.run} · ${url.stage} · ` +
              `${url.formatName}\n     ${url.url}`,
          )
          .join('\n') +
        '\n'

  const summary =
    `\n[scan-eval] ${passed.length}/${measurements.length} succeeded ` +
    `(${(rate * 100).toFixed(0)}%) · ${totalSeconds}s total · $${totalUsd.toFixed(2)} total\n` +
    `[scan-eval] ${qualifying.length}/${measurements.length} would qualify on evidence ` +
    `(${(qualifyingRate * 100).toFixed(0)}%)\n` +
    `[scan-eval] ${everyUrl.length} post url(s) across both stages ` +
    `(${everyUrl.filter((u) => u.stage === 'research').length} research, ` +
    `${everyUrl.filter((u) => u.stage === 'pass').length} evidence pass), ` +
    `${untraceableTotal} untraceable, ${uncheckedTotal} unchecked\n` +
    `[scan-eval] SUCCESS = every run qualifying AND zero untraceable AND zero unchecked, ` +
    `in BOTH stages — ` +
    `${
      qualifying.length === measurements.length && untraceableTotal === 0 && uncheckedTotal === 0
        ? 'MET'
        : 'NOT MET'
    }\n` +
    `${spotCheckBlock}${rows}\n`

  console.log(summary)

  /*
   * Written to a file as well, and that is not belt-and-braces.
   *
   * A passing run of this suite printed nothing at all once — vitest kept the
   * console output of a file whose tests all passed — and the evidence for
   * that run was simply gone, because `afterAll` had already deleted the
   * workspaces and the `agent_runs` rows cascaded with them. An evaluation
   * whose results survive only in a terminal scrollback is not evidence.
   */
  const out = process.env.SCAN_EVAL_OUT
  if (out) {
    writeFileSync(out, summary, 'utf8')
    console.log(`[scan-eval] summary written to ${out}`)
  }
})

async function measure(entry: EvalCase, attempt: number): Promise<Measurement> {
  const workspace = await restInsert<Row>(serviceRole, 'workspaces', [
    { name: `Scan eval ${entry.key} ${runId}#${attempt}`, niche: entry.niche, plan_name: 'pilot' },
  ])
  const workspaceId = workspace.rows[0]?.id
  if (!workspace.ok || workspaceId === undefined) {
    throw new Error(
      `could not create the workspace for ${entry.key}: HTTP ${workspace.status} ${workspace.errorMessage ?? ''}`,
    )
  }
  created.push(workspaceId)

  // The profile is what makes the fit scores and the videos about *this*
  // business. Inserted with the service role, because `client_profiles` revokes
  // insert from `authenticated` — the write is normally a definer function.
  if (entry.brandName !== null || entry.serviceArea !== null || entry.services.length > 0) {
    const profile = await restInsert(serviceRole, 'client_profiles', [
      {
        workspace_id: workspaceId,
        brand_name: entry.brandName,
        service_area: entry.serviceArea,
        method: entry.method,
        avoid: entry.avoid,
        services: entry.services,
        handles: entry.handles,
      },
    ])
    if (!profile.ok) {
      throw new Error(
        `could not write the profile for ${entry.key}: HTTP ${profile.status} ${profile.errorMessage ?? ''}`,
      )
    }
  }

  const startedAt = Date.now()
  const outcome = await runNicheScan({ workspaceId, niche: entry.niche })
  const seconds = Math.round((Date.now() - startedAt) / 1000)

  /*
   * Read immediately, and the immediacy is the contract — see the note on
   * `takeEvidencePassReport`. Repeats are sequential and `fileParallelism` is
   * off, so nothing else can have written it between the call above and this
   * line. It clears on read, so a run that made no pass reports none rather
   * than inheriting the previous run's.
   */
  const pass = takeEvidencePassReport()
  // Same contract, same immediacy, same clear-on-read. Leg one always traces,
  // so a null here means the research leg wrote no post urls at all.
  const researchTrace = takeResearchTraceReport()

  // Said out loud before any assertion: the per-leg lines are already in the
  // output above this, and this is the line that ties them to a case.
  console.log(`[scan-eval] ${entry.key}#${attempt}: ${seconds}s · ${JSON.stringify(outcome)}`)

  const runs = await restSelect<RunRow>(
    serviceRole,
    `agent_runs?workspace_id=eq.${workspaceId}&select=agent,status,web_searches,usd,reason`,
  )
  const runRows = runs.ok ? runs.rows : []

  const searches = runRows.reduce((sum, row) => sum + (row.web_searches ?? 0), 0)
  const usd = runRows.reduce((sum, row) => sum + Number(row.usd ?? 0), 0)
  const reasons = runRows.map(
    (row) => `${row.agent}:${row.status}${row.reason ? ` (${row.reason})` : ''}`,
  )

  const reports = await restSelect<ReportRow>(
    serviceRole,
    `niche_reports?workspace_id=eq.${workspaceId}&select=id,status,top_formats,first_videos`,
  )
  const report = reports.ok ? reports.rows[0] : undefined

  const drafts = await restSelect<DraftRow>(
    serviceRole,
    `drafts?workspace_id=eq.${workspaceId}&select=status`,
  )
  const withheld = (drafts.ok ? drafts.rows : []).filter(
    (row) => row.status === 'rejected' || row.status === 'blocked',
  ).length

  // What D162 actually changed, read off the row the run wrote rather than off
  // the model's reply. A scan that completes is not the same thing as an agent
  // that filled the brief: an idea whose every citation was dropped by
  // grounding still renders, still counts as a video, and is a brief the
  // guarantee gate cannot qualify. Nothing above this line would notice.
  const ideas = parseVideoIdeas(report?.first_videos ?? [])
  const absences = ideas.map((idea) =>
    missingComponents(idea).filter((component) => !MINTED_AT_DELIVERY.has(component)),
  )
  const briefsComplete = absences.filter((absent) => absent.length === 0).length
  const missing = [...new Set(absences.flat())].sort()
  const evidenceRefs = ideas.reduce((sum, idea) => sum + (idea.evidence?.length ?? 0), 0)
  const factRefs = ideas.reduce((sum, idea) => sum + (idea.clientFacts?.factRefs.length ?? 0), 0)

  // The guarantee signals E-02 scores on. `measureEvidenceBacking` runs the
  // authoritative `checkGuarantee` over the evidence dimension rather than
  // re-counting `post_observation` here, so there is still exactly one place
  // that decides what qualifying evidence means.
  const backing = measureEvidenceBacking(ideas)

  // Does every brief's format exist in the report's own format list? The rule
  // lives in `evidence-backing.ts` so it is unit-tested; a live spec cannot be.
  const formatNames = ((report?.top_formats ?? []) as readonly { readonly name?: unknown }[])
    .map((format) => (typeof format.name === 'string' ? format.name : ''))
    .filter((name) => name !== '')
  const unresolvedFormats = unresolvedFormatNames(ideas, formatNames)

  return {
    passUrls: pass?.considered ?? [],
    evidencePassRan: pass !== null,
    researchUrls: researchTrace?.considered ?? [],
    // No trace at all means nothing was checked, which is not the same as a
    // clean check — but it is also not an unreadable reply, and a run with no
    // urls has nothing to be unreadable about. True is the honest default here.
    researchCheckable: researchTrace?.checkable ?? true,
    key: entry.key,
    attempt,
    // A pass is a report that exists and has research in it. The videos are
    // asserted per case rather than counted here, because the `no-profile` case
    // legitimately has none.
    ok: outcome.status === 'complete' && (report?.top_formats?.length ?? 0) > 0,
    outcome: outcome.status === 'complete' ? 'complete' : `${outcome.status}: ${outcome.message}`,
    seconds,
    searches,
    usd,
    formats: report?.top_formats?.length ?? 0,
    videos: report?.first_videos?.length ?? 0,
    withheld,
    briefsComplete,
    evidenceRefs,
    factRefs,
    missing,
    reasons,
    backing,
    unresolvedFormats,
  }
}

for (const entry of selected) {
  for (let attempt = 1; attempt <= REPEATS; attempt += 1) {
    test(
      `${entry.key}#${attempt} — "${entry.niche}" ends in a report`,
      async () => {
        const measurement = await measure(entry, attempt)
        measurements.push(measurement)

        // Per-case, so a failure names the case rather than a percentage. The
        // summary in `afterAll` is what carries the rate into the PR.
        expect(measurement.outcome, `${entry.key}#${attempt} did not produce a report`).toBe(
          'complete',
        )
        expect(measurement.formats).toBeGreaterThan(0)

        if (entry.expectsVideos) {
          // §V2's output. A profile with facts should end in something to film —
          // and after D133 the fact check no longer refuses the client's own
          // prices, so an empty list here is a real regression.
          expect(measurement.videos).toBeGreaterThan(0)

          // D162's own bar, and the reason this file changed with it. The
          // three assertions are separate because they fail for different
          // reasons: a component the agent skipped, a citation set that
          // grounding emptied, and a claim standing on no profile fact.
          expect(
            measurement.missing,
            `${entry.key}#${attempt}: the agent left §7.1 components empty`,
          ).toEqual([])
          expect(
            measurement.evidenceRefs,
            `${entry.key}#${attempt}: every evidence reference was discarded by grounding — ` +
              'either the agent cited nothing it was given, or it invented URLs we could not match',
          ).toBeGreaterThan(0)
          expect(
            measurement.factRefs,
            `${entry.key}#${attempt}: no profile fact survived grounding, so the claims rest on nothing`,
          ).toBeGreaterThan(0)
        } else {
          // No facts, so the agent is never called. Zero is correct, and a
          // non-zero count would mean a script stood on a fact nobody gave us.
          expect(measurement.videos).toBe(0)
        }

        /*
         * Not one URL that the run's own searches did not return.
         *
         * `traceSupplement` already drops these before they reach the notes,
         * so a non-zero count here is not a leak — it is the model having
         * invented a link, which is worth failing the run over even though
         * nothing shipped. A pass that routinely invents is a pass whose
         * accepted URLs deserve less trust, and we would rather know.
         */
        const untraceable = measurement.passUrls.filter((row) => row.verdict === 'untraceable')
        expect(
          untraceable.map((row) => row.url),
          `${entry.key}#${attempt}: the evidence pass returned url(s) no search result backs`,
        ).toEqual([])

        /*
         * And the same of leg one, which is where the evidence actually is.
         *
         * `traceNotes` drops these too, so again this is not a leak — it is the
         * research leg having written a link its own searches never returned,
         * and the run's surviving citations deserve less trust for it.
         */
        expect(
          measurement.researchUrls.filter((row) => row.verdict === 'untraceable').map((row) => row.url),
          `${entry.key}#${attempt}: the research leg wrote post url(s) no search result backs`,
        ).toEqual([])

        /*
         * A run we could not check is not a run that passed.
         *
         * Production keeps these urls, on purpose — see `UrlVerdict`. The eval
         * is the half of that bargain that refuses to call them verified, and
         * failing here is how a provider shape change reaches a person instead
         * of quietly turning provenance checking off.
         */
        expect(
          measurement.researchCheckable,
          `${entry.key}#${attempt}: the run's search results could not be read, so no url in it ` +
            'was verified — searchResultUrls has probably stopped matching the provider shape',
        ).toBe(true)
      },
      CASE_TIMEOUT_MS,
    )
  }
}

test('the suite as a whole clears the success rate', () => {
  // Runs last, reading what the cases above recorded. Vitest runs tests in
  // declaration order within a file, and `fileParallelism: false` keeps it so.
  const passed = measurements.filter((entry) => entry.ok).length
  const rate = measurements.length === 0 ? 0 : passed / measurements.length

  const named = measurements.filter((entry) => entry.key === 'dog-trainers')
  if (named.length > 0) {
    // Absolute, and separate from the rate: this is the profile the product was
    // reviewed on, so a run where it fails is a failed run whatever else passed.
    expect(
      named.every((entry) => entry.ok),
      'the dog-trainers case must pass — it is the profile the review was done on',
    ).toBe(true)
  }

  expect(rate, `${passed}/${measurements.length} cases produced a report`).toBeGreaterThanOrEqual(
    MIN_SUCCESS_RATE,
  )
})
