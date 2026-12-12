/**
 * Leg one's own urls, checked against leg one's own searches (D173, amended).
 *
 * ============================================================================
 * The gap this closes
 * ============================================================================
 *
 * The supplementary evidence pass already refuses a url its searches did not
 * return. The research leg never did — and the research leg is where **almost
 * all** post-backed evidence comes from. So the provenance rule was being
 * applied to the top-up, which exists to add a link or two, while the field the
 * guarantee actually rests on went unchecked.
 *
 * `sources.ts` stamps `kind: 'post'` on exactly two things, and both are
 * written by the model in leg one:
 *
 *   - `formats[].whereSeen[]`
 *   - `examples[].url`
 *
 * Those two feed `gate.ts`, decide whether a brief qualifies, and are printed
 * in the report as the evidence a client can click. A url in either place that
 * no search returned is an invention that reaches a paying reader.
 *
 * ============================================================================
 * What it does
 * ============================================================================
 *
 * Keep the urls this run's searches returned; drop the rest and count them.
 * Nothing is repaired, nothing is substituted, and no note is rewritten beyond
 * losing a url it should not have had.
 *
 *   - A **format** that loses every `whereSeen` url stays. Its `howItGoes` is
 *     the research leg's own description and is not made false by a bad link;
 *     what it loses is its post-backing, which is the correct consequence.
 *   - An **example** that loses its url is **dropped whole**. An example *is*
 *     its link — `notes.ts` already refuses one without a url, because the
 *     report prints it as a post somebody can open.
 *   - `pages[]` are **left alone**, and deliberately: they are stamped with the
 *     model's own `kind` rather than `post`, they can never qualify a brief,
 *     and they are what rule 8's coverage note is argued from. This is a
 *     narrowing, and it is named in the decision rather than left implied.
 *
 * ============================================================================
 * Order matters: this runs before the top-up, not after
 * ============================================================================
 *
 * Dropping a url changes how much post-backed evidence the run has, and the
 * supplementary pass fires on exactly that number. Tracing afterwards would let
 * a run whose `whereSeen` urls were all invented look adequately backed, skip
 * the top-up that would have found real links, and then fail the guarantee with
 * budget left unspent.
 */

import 'server-only'

import {
  isKept,
  provenanceIsCheckable,
  verdictFor,
  type TracedUrl,
  type UrlVerdict,
} from './search-urls'

import type { ResearchNotes } from './notes'

/** `examples[]` rows carry no format of their own in the audit trail. */
const EXAMPLE_FIELD = 'example'

export interface TracedNotes {
  /** The notes with untraceable post urls removed. */
  readonly notes: ResearchNotes
  /** Every post url considered, with its verdict — for the eval's report. */
  readonly considered: readonly TracedUrl[]
  /** Urls no search result backs. Dropped. */
  readonly untraceable: readonly TracedUrl[]
  /** Urls we could not check, because the reply's searches were unreadable. */
  readonly unchecked: readonly TracedUrl[]
}

/**
 * Keep only the post urls this run's searches actually returned.
 *
 * `searches` is passed separately from `searched` on purpose — see
 * `provenanceIsCheckable`. It is the count of `server_tool_use` blocks, which
 * is independent of whether we parsed the *results* correctly, and so it is the
 * one input that can tell "nothing was searched" from "we cannot read what was".
 */
export function traceNotes(
  notes: ResearchNotes,
  searched: ReadonlySet<string>,
  searches: number,
): TracedNotes {
  const checkable = provenanceIsCheckable(searches, searched)
  const considered: TracedUrl[] = []

  const judge = (formatName: string, url: string): UrlVerdict => {
    const verdict = verdictFor(url, searched, checkable)
    considered.push({ formatName, url, verdict })
    return verdict
  }

  const formats = notes.formats.map((format) => {
    const whereSeen = format.whereSeen.filter((url) => isKept(judge(format.name, url)))
    // Returned unchanged when nothing was dropped, so an untouched run's notes
    // stay reference-identical and a caller can see that nothing happened.
    if (whereSeen.length === format.whereSeen.length) return format
    // `basis` is untouched: it records how the leg read the format, and a bad
    // link does not retroactively change that.
    return { ...format, whereSeen }
  })

  const examples = notes.examples.filter((example) =>
    isKept(judge(example.formatName || EXAMPLE_FIELD, example.url)),
  )

  const dropped =
    examples.length !== notes.examples.length ||
    formats.some((format, index) => format !== notes.formats[index])

  return {
    notes: dropped ? { ...notes, formats, examples } : notes,
    considered,
    untraceable: considered.filter((entry) => entry.verdict === 'untraceable'),
    unchecked: considered.filter((entry) => entry.verdict === 'unchecked'),
  }
}

/* ========================================================================== */
/* What the last trace found, for the evaluation to read                      */
/* ========================================================================== */

export interface ResearchTraceReport {
  /** Every post url leg one wrote, with whether a search of its own backs it. */
  readonly considered: readonly TracedUrl[]
  /** How many post-backed formats the drop cost the run. */
  readonly lost: number
  /** False when the reply's searches could not be read — see `UrlVerdict`. */
  readonly checkable: boolean
}

/**
 * The last trace's report, held in a module variable.
 *
 * **Diagnostic only, and nothing in the product reads it.** The same argument
 * as `evidence-pass.ts`'s own report, and the same cost: it is meaningful only
 * when read immediately after a single run, which is what the eval does — its
 * repeats are sequential and `fileParallelism` is off. Cleared on read, so a
 * run that traced nothing cannot inherit the previous run's verdicts and look
 * as though it did.
 */
let lastReport: ResearchTraceReport | null = null

export function recordResearchTrace(report: ResearchTraceReport): void {
  lastReport = report
}

/** Read the last report and clear it. See the note above on its lifetime. */
export function takeResearchTraceReport(): ResearchTraceReport | null {
  const report = lastReport
  lastReport = null
  return report
}
