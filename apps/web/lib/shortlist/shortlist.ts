/**
 * The Niche Shortlist — the free teaser (master v1.2 §2.1, D178, D179).
 *
 * ============================================================================
 * What it is for
 * ============================================================================
 *
 * The shortlist shows **what** is growing and the public posts that prove it.
 * The $79 report shows **how**: a ready-to-film brief for each format. So the
 * shortlist is derived from the same findings the report is, and deliberately
 * carries less of them:
 *
 * - up to three format **names**, each with one line on why it is rising and
 *   one linked post — never their beats or a brief;
 * - **our pick** of where to start, and why;
 * - **one sample recipe** — a fixed, generic one, never one of the client's
 *   own formats, so it demonstrates the shape of a brief without being one.
 *
 * Built as a pure function over `NicheReportFindings` so that a real scan can
 * produce a real shortlist later with no second template to drift. Today it
 * renders the labelled sample on /niche-scan/sample.
 *
 * ============================================================================
 * Honesty rules, enforced by tests
 * ============================================================================
 *
 * - A format with no linked public post is left out, not shown without proof.
 *   If fewer than three survive, the shortlist says how many and why
 *   (master §2.1: "three … when supportable"; §9: disclose, never
 *   manufacture).
 * - No views, ratios or rankings: the report omits comparative performance it
 *   cannot substantiate (D164), and the teaser cannot claim more than the
 *   report.
 * - The observation date is the latest post date we actually hold, or absent.
 */

import type { NicheReportFindings, TrendPlatform } from '../niche-scan/report'

/** The most formats a shortlist names. Master §2.1. */
export const SHORTLIST_FORMATS_MAX = 3

export interface ShortlistEvidence {
  readonly url: string
  readonly platform: TrendPlatform
  /** As the scan stored it; null when the post carried no date. */
  readonly postedAt: string | null
  /** What the scan noted about the source — "Sample data — not a real source" on the sample. */
  readonly sourceNote: string
}

export interface ShortlistFormat {
  readonly name: string
  /** One line. The report carries the beats and the brief. */
  readonly whyRising: string
  readonly evidence: ShortlistEvidence
}

export interface ShortlistRecipe {
  readonly name: string
  readonly beats: readonly string[]
  readonly why: string
}

export interface Shortlist {
  /** The niche, in the client's own words. */
  readonly preparedFor: string
  readonly brandName: string | null
  readonly formats: readonly ShortlistFormat[]
  /** Null only when no format survived. */
  readonly pick: { readonly formatName: string; readonly why: string } | null
  /** The latest post date among the evidence, or null if none carried one. */
  readonly observedThrough: string | null
  readonly sampleRecipe: ShortlistRecipe
  /** True for the labelled sample. Drives the label, nothing else. */
  readonly isSample: boolean
}

/**
 * The sample recipe every shortlist carries.
 *
 * Fixed and generic on purpose: it shows what a complete recipe looks like
 * without being one of the client's formats, so the shortlist never gives
 * away what the report is paid for.
 */
export const SAMPLE_RECIPE: ShortlistRecipe = {
  name: 'The question you get every week',
  beats: [
    'The question, on screen, in the customer’s words',
    'The one-line answer',
    'Why most people get it wrong',
    'What to do instead',
    'Where to ask the next one',
  ],
  why: 'It is built from a question people already search for, so the first second answers “is this for me?” before they can scroll.',
}

export interface ShortlistInput {
  readonly findings: NicheReportFindings
  readonly preparedFor: string
  readonly brandName?: string | null
  readonly isSample: boolean
}

/** Build the shortlist from a scan's findings. Pure; decides everything. */
export function shortlistFromFindings(input: ShortlistInput): Shortlist {
  const { findings } = input

  const formats: ShortlistFormat[] = []
  for (const format of findings.topFormats) {
    if (formats.length >= SHORTLIST_FORMATS_MAX) break
    const example = findings.examples.find((candidate) => candidate.formatName === format.name)
    // No linked post, no place on the shortlist (module note).
    if (example === undefined) continue
    formats.push({
      name: format.name,
      whyRising: firstSentence(format.whyItWorks),
      evidence: {
        url: example.url,
        platform: example.platform,
        postedAt: example.postedAt,
        sourceNote: example.sourceNote,
      },
    })
  }

  // The pick is the best-fitting format that made the list.
  const ranked = findings.topFormats
    .filter((format) => formats.some((kept) => kept.name === format.name))
    .slice()
    .sort((a, b) => b.fit - a.fit)
  const best = ranked[0]
  const pick =
    best === undefined
      ? null
      : {
          formatName: best.name,
          why: best.fitReason ?? firstSentence(best.whyItWorks),
        }

  const dates = formats
    .map((format) => format.evidence.postedAt)
    .filter((date): date is string => date !== null)
    .sort()

  return {
    preparedFor: input.preparedFor,
    brandName: input.brandName ?? null,
    formats,
    pick,
    observedThrough: dates.at(-1) ?? null,
    sampleRecipe: SAMPLE_RECIPE,
    isSample: input.isSample,
  }
}

/** What the shortlist says when it holds fewer than three formats. */
export function shortfallNote(shortlist: Shortlist): string | null {
  const count = shortlist.formats.length
  if (count >= SHORTLIST_FORMATS_MAX) return null
  if (count === 0) {
    return 'We did not find a format we could show you a public post for, so this shortlist names none. We would rather say so than guess.'
  }
  return `We found ${count === 1 ? 'one format' : 'two formats'} we could show you a public post for, not three. We would rather say so than pad the list.`
}

function firstSentence(text: string): string {
  const match = /^.*?[.!?](?=\s|$)/.exec(text.trim())
  return (match?.[0] ?? text).trim()
}
