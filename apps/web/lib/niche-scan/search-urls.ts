/**
 * The urls a run's own web searches actually returned (D173).
 *
 * Its own module because **three callers need it and one of them is
 * `stream-leg.ts`**, which sits below `notes.ts` in the import order. Leaving
 * this in `evidence-pass.ts` — where it was born, for the supplementary pass —
 * would have made the streaming layer import the guarantee layer to answer a
 * question about a url.
 *
 * Nothing here knows what a format or a note is. It takes provider content
 * blocks and gives back a set of comparable keys, and that is the whole job.
 */

import 'server-only'

/**
 * Query parameters a search result and a quoted link routinely disagree on.
 *
 * Stripped before comparing, because a url that *is* traceable must not be
 * refused over an `igshid` the model dropped. The list is short and named on
 * purpose: anything not here is kept, so two genuinely different pages never
 * normalise onto each other.
 */
const TRACKING_PARAMS = new Set([
  'igshid',
  'si',
  'feature',
  'app',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
])

/**
 * Compare two urls the way a person would, and no more loosely than that.
 *
 * A search result and the model's quotation of it routinely disagree about a
 * trailing slash, a `www.`, a scheme or an `igshid` — and a url that genuinely
 * *is* traceable must not be refused over any of those. Everything else is
 * kept, so two different pages can never normalise onto each other.
 *
 * **The path keeps its case.** An Instagram shortcode is case-sensitive:
 * `/p/AbC/` and `/p/abc/` are different posts, and lowercasing the path would
 * let a near-miss pass as a match. Only the host is folded.
 */
export function canonical(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null

  for (const name of [...parsed.searchParams.keys()]) {
    if (TRACKING_PARAMS.has(name.toLowerCase())) parsed.searchParams.delete(name)
  }

  const host = parsed.host.toLowerCase().replace(/^www\./, '')
  const path = parsed.pathname.replace(/\/+$/, '')
  const query = parsed.searchParams.toString()

  return `${host}${path}${query ? `?${query}` : ''}`
}

/**
 * Every url this run's web searches actually returned.
 *
 * Two sources, because the API puts them in two places: the
 * `web_search_tool_result` blocks hold what each search returned, and a text
 * block's `citations` hold what the model said it was quoting. Both are read
 * defensively — these are blocks from a provider, and a shape we did not
 * expect must drop out rather than throw inside a paid run.
 *
 * An empty set is a real answer **only when no search ran**. A reply that did
 * search and still yields nothing here means this reader has stopped
 * understanding the provider's shape, not that the model invented every link —
 * which is why callers are given `searches` to tell those two apart rather than
 * being left to infer it. See `trace-notes.ts`.
 */
export function searchResultUrls(content: readonly unknown[]): ReadonlySet<string> {
  const urls = new Set<string>()

  const add = (value: unknown) => {
    if (typeof value !== 'string') return
    const key = canonical(value)
    if (key !== null) urls.add(key)
  }

  for (const block of content) {
    if (typeof block !== 'object' || block === null) continue
    const row = block as Record<string, unknown>

    if (row.type === 'web_search_tool_result' && Array.isArray(row.content)) {
      for (const result of row.content) {
        if (typeof result === 'object' && result !== null) {
          add((result as Record<string, unknown>).url)
        }
      }
    }

    if (Array.isArray(row.citations)) {
      for (const citation of row.citations) {
        if (typeof citation === 'object' && citation !== null) {
          add((citation as Record<string, unknown>).url)
        }
      }
    }
  }

  return urls
}

/* ========================================================================== */
/* Whether a url traces back to a search, and whether we can even tell        */
/* ========================================================================== */

/**
 * What we are able to say about one url's provenance.
 *
 * Three values rather than a boolean, because "we checked and it is not
 * backed" and "we could not check" must not collapse into the same answer. The
 * first is a model inventing a citation. The second is **our** reader failing,
 * and treating it as the first would delete a run's entire evidence base over
 * a bug on our side of the line.
 */
export type UrlVerdict = 'traceable' | 'untraceable' | 'unchecked'

export interface TracedUrl {
  /** The format the url was filed under, for the audit trail. */
  readonly formatName: string
  readonly url: string
  readonly verdict: UrlVerdict
}

/**
 * Is a provenance check meaningful for this reply at all?
 *
 * Two readings of an empty url set, and they call for opposite answers:
 *
 *   - **No search ran.** Then nothing was returned, every url in the reply came
 *     out of the model's memory, and "untraceable" is exactly right.
 *   - **Searches ran and we extracted nothing.** The model cannot have searched
 *     and received nothing; what has failed is `searchResultUrls` understanding
 *     the provider's block shape. Calling those urls inventions would drop
 *     every one of them — a self-inflicted outage dressed up as rigour.
 *
 * So the question is answered from the search *count*, which comes off
 * `server_tool_use` blocks and does not depend on this module being right about
 * result shapes.
 */
export function provenanceIsCheckable(searches: number, searched: ReadonlySet<string>): boolean {
  return searches === 0 || searched.size > 0
}

export function verdictFor(
  url: string,
  searched: ReadonlySet<string>,
  checkable: boolean,
): UrlVerdict {
  if (!checkable) return 'unchecked'
  const key = canonical(url)
  if (key === null) return 'untraceable'
  return searched.has(key) ? 'traceable' : 'untraceable'
}

/**
 * Does this url survive into the report?
 *
 * `unchecked` is kept. The alternative — dropping what we could not verify — is
 * the failure mode described on `provenanceIsCheckable`, and it fires hardest
 * exactly when something upstream has changed and the run is least able to
 * absorb it. The eval reports `unchecked` separately and refuses to call such a
 * run a pass, so keeping it here does not quietly launder it into evidence.
 */
export function isKept(verdict: UrlVerdict): boolean {
  return verdict !== 'untraceable'
}
