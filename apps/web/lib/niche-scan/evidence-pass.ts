/**
 * The supplementary evidence pass — one narrow call, when the guarantee's
 * evidence is short.
 *
 * ============================================================================
 * The defect, in one line
 * ============================================================================
 *
 * **Post-backed evidence rests on a single optional field, and nothing notices
 * when it is empty until the report is already written.**
 *
 * `sources.ts` stamps `kind: 'post'` on exactly two things: `examples[].url`
 * and `formats[].whereSeen[]`. Everything else becomes `guide`, which
 * `gate.ts` classifies `industry_guidance` and which can never qualify a
 * brief. Live runs show `examples` coming back **empty even on good runs**, so
 * in practice the guarantee depends on `whereSeen` alone — and `whereSeen` is
 * `required` by the schema while still permitting `[]`.
 *
 * So about one dog-trainer run in three (EV-4 #2, Packet A #2) produces a
 * report with no post-backed evidence at all. Under the guarantee each of
 * those fails pre-send and becomes a refund.
 *
 * ============================================================================
 * What this does, and what it refuses to do
 * ============================================================================
 *
 * After leg one has written its notes, count the formats carrying at least one
 * usable post URL. If that is below `MIN_QUALIFYING_FORMATS`, make **one**
 * further call that names the formats missing a link and asks for public post
 * URLs for them — no prose, no numbers, no new formats, no new claims.
 *
 * It **adds evidence or it adds nothing**:
 *
 *   - It can only attach URLs to a format leg one already found, matched by
 *     exact name. It cannot invent a format, and a name it does not recognise
 *     is discarded rather than appended.
 *   - It never touches `basis`. That field is the research leg's own honesty
 *     marker about how it read the format, and a URL found afterwards does not
 *     retroactively change how the format was first described.
 *   - It never promotes `industry_guidance` to `post_observation`, never
 *     relaxes `MIN_QUALIFYING_FORMATS`, and never writes a URL the model did
 *     not return. Every URL goes through `isPageUrl`, so rule 2's ban on media
 *     files holds here exactly as it does in `notes.ts`.
 *
 * The gate is unchanged. A report that genuinely has no post-backed evidence
 * still fails, and still should — this closes the gap between "we have none"
 * and "we stopped looking before we had enough".
 *
 * ============================================================================
 * Why it fits in budgets already paid for
 * ============================================================================
 *
 * The model is told it has `RESEARCH_MAX_SEARCHES` (12); the hard cut-off is
 * `RESEARCH_SEARCH_CEILING` (32). Observed runs used 17–18. So roughly
 * fourteen searches are already projected, already admitted, and unspent —
 * `checkAgentSpend` projects at 32 regardless, which is why using them changes
 * nothing about what the run was admitted for.
 *
 * Time is the same story: the research leg has six minutes and finished in
 * 84–199s. This pass takes a slice of what is left over and is bounded
 * separately, so a slow leg one simply means no supplementary pass rather than
 * a write leg with its clock eaten.
 */

import type Anthropic from '@anthropic-ai/sdk'

import { MIN_QUALIFYING_FORMATS } from '../guarantee/gate'

import { isPageUrl, type ResearchNotes } from './notes'

/**
 * How many searches this pass may make, on top of whatever leg one spent.
 *
 * Eight, against roughly fourteen typically unspent. It is a second bound
 * rather than the only one: `searchCeiling` still stops the run at 32 across
 * both calls, so the smaller number here is what keeps a cheap top-up from
 * turning into a second research leg.
 */
export const SUPPLEMENT_MAX_SEARCHES = 8

/** Short. It returns a list of links, not prose. */
export const SUPPLEMENT_MAX_TOKENS = 2_000

/**
 * Its own slice of the clock, taken from what leg one left behind.
 *
 * Ninety seconds, and never borrowed from the write leg: the caller passes a
 * deadline that is already the minimum of this and the research deadline, so a
 * leg one that ran long yields a pass with no time, which is a pass that does
 * not happen.
 */
export const SUPPLEMENT_TIME_BUDGET_MS = 90 * 1000

/** One attempt. A stalled top-up is a top-up we do without, not one we retry. */
export const SUPPLEMENT_MAX_ATTEMPTS = 1

/** At most four post links per format, matching `notes.ts`'s own cap. */
const URLS_PER_FORMAT = 4

/** How many formats we will ask about, so the prompt cannot grow unbounded. */
const MAX_FORMATS_ASKED = 6

export const SUPPLEMENT_SYSTEM = `You find public post links for named short-video formats, and you return links and nothing else.

Hard rules. These are not style preferences:
1. Return ONLY links to public POST or video pages — an Instagram post, a TikTok video, a YouTube video or Short. NEVER a link to a media file (.mp4, .mov, .m4a, .jpg, .png), and never a profile, a hashtag page, a search page or an article.
2. Every link must be one you actually opened and which actually shows the format it is filed under. A link that merely mentions the topic is not an example of the format.
3. Use ONLY the format names you are given, copied exactly. Never invent a format, never rename one, and never file a link under a format it does not demonstrate.
4. If you cannot find a real post for a format, return an empty list for it. An empty list is a correct answer and a wrong link is not — these links become the evidence a report stands on, and one that does not show what it claims is worse than none.
5. No prose, no commentary, no numbers, no descriptions. The links are the whole reply.`

export const SUPPLEMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['formats'],
  properties: {
    formats: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'urls'],
        properties: {
          name: { type: 'string' },
          urls: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
} as const

/** A format carries post evidence when at least one of its links survived parsing. */
function hasPostUrl(notes: ResearchNotes, formatName: string): boolean {
  const named = notes.formats.find((format) => format.name === formatName)
  if (named && named.whereSeen.length > 0) return true

  // `examples` is the other path `sources.ts` stamps as a post. In practice it
  // is usually empty, which is the whole reason this module exists — but a run
  // where it is not must not trigger a pass it does not need.
  return notes.examples.some((example) => example.formatName === formatName)
}

/**
 * Formats the guarantee cannot use, because nothing post-backed points at them.
 *
 * Returned in the notes' own order and capped, so a research leg that found
 * twelve formats does not produce a prompt asking about twelve.
 */
export function formatsLackingPosts(notes: ResearchNotes): readonly string[] {
  return notes.formats
    .map((format) => format.name)
    .filter((name) => !hasPostUrl(notes, name))
    .slice(0, MAX_FORMATS_ASKED)
}

/** How many distinct formats currently carry a post link. */
export function postBackedFormatCount(notes: ResearchNotes): number {
  return notes.formats.filter((format) => hasPostUrl(notes, format.name)).length
}

/**
 * Is a supplementary pass worth making?
 *
 * Three conditions, and all three matter:
 *
 *   - we are **below** what the guarantee needs, not merely short of perfect;
 *   - there is **something to ask about** — a run that found no formats at all
 *     has a different problem, and searching for links to nothing would spend
 *     the budget on a question with no subject;
 *   - and there is a **format name to use**, since rule 3 gives the model
 *     nothing to work from otherwise.
 */
export function needsEvidencePass(notes: ResearchNotes): boolean {
  if (notes.formats.length === 0) return false
  if (postBackedFormatCount(notes) >= MIN_QUALIFYING_FORMATS) return false
  return formatsLackingPosts(notes).length > 0
}

export function supplementTurn(
  niche: string,
  formatNames: readonly string[],
): Anthropic.MessageParam {
  const list = formatNames.map((name) => `- ${name}`).join('\n')

  return {
    role: 'user',
    content: `Find public posts that show each of these short-video formats, in this niche: ${niche}

${list}

For each format, return up to ${URLS_PER_FORMAT} links to public posts that actually show it. Copy the format names exactly as written above. Where you cannot find a real post for a format, return an empty list for that format.`,
  }
}

interface SupplementFormat {
  readonly name: string
  readonly urls: readonly string[]
}

/**
 * Read the reply, keeping only what we can stand behind.
 *
 * Every layer here drops rather than repairs: a row that is not an object, a
 * name that is not a string, a URL that is not a page URL. The alternative —
 * coercing a near-miss into something usable — is how an invented link reaches
 * a report.
 */
export function parseSupplement(value: unknown): readonly SupplementFormat[] {
  if (typeof value !== 'object' || value === null) return []
  const rows = (value as Record<string, unknown>).formats
  if (!Array.isArray(rows)) return []

  return rows
    .map((row): SupplementFormat | null => {
      if (typeof row !== 'object' || row === null) return null
      const record = row as Record<string, unknown>
      const name = typeof record.name === 'string' ? record.name.trim() : ''
      if (name === '') return null

      const urls = Array.isArray(record.urls)
        ? record.urls
            .filter((url): url is string => typeof url === 'string')
            .map((url) => url.trim())
            .filter((url) => isPageUrl(url))
            .slice(0, URLS_PER_FORMAT)
        : []

      return { name, urls }
    })
    .filter((row): row is SupplementFormat => row !== null && row.urls.length > 0)
}

/**
 * Merge found links into the notes.
 *
 * **Exact name match, and no new formats.** A format the research leg did not
 * find is not one this pass may add: leg two writes the report from these
 * notes, and a format with a link but no `howItGoes` is a row the writer would
 * have to invent the substance of.
 *
 * Returns the notes unchanged when nothing matched, so a caller can compare by
 * reference to know whether anything happened.
 */
export function mergeSupplement(
  notes: ResearchNotes,
  found: readonly SupplementFormat[],
): ResearchNotes {
  if (found.length === 0) return notes

  const byName = new Map(found.map((row) => [row.name, row.urls]))
  let changed = false

  const formats = notes.formats.map((format) => {
    const extra = byName.get(format.name)
    if (extra === undefined || extra.length === 0) return format

    // Deduplicated against what is already there, and capped. A model handed
    // its own earlier link back would otherwise double-count it as evidence.
    const merged = [...new Set([...format.whereSeen, ...extra])].slice(0, URLS_PER_FORMAT)
    if (merged.length === format.whereSeen.length) return format

    changed = true
    // `basis` is deliberately untouched — see the header.
    return { ...format, whereSeen: merged }
  })

  return changed ? { ...notes, formats } : notes
}
