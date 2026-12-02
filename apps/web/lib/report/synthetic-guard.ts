/**
 * RD-10, as one function: is there anything synthetic in here?
 *
 * > *No synthetic evidence, synthetic source, synthetic observation date, case
 * > identifier or fixture artifact may enter a customer-publishable report or
 * > PDF.*
 *
 * ============================================================================
 * Why this gate exists at all, and why it is new rather than obvious
 * ============================================================================
 *
 * We deliberately made our fixtures more realistic. `eval-fixtures.ts` gained
 * `provenance` and `observedAt`, so the frozen 10+2 suite could exercise
 * §9.1's observation-date check — a real gap, correctly closed.
 *
 * But it created a hazard that did not exist before: **a derived date is
 * indistinguishable from a real one once it is a string in a column.**
 * `2026-09-14` reads exactly the same whether a scan saw the post that day or
 * whether `anchorPlusDays` computed it from a fixture id. Before that change
 * the fixtures looked obviously fake; now they look like evidence.
 *
 * So the defence cannot be "the dates look wrong". It has to be structural,
 * and it has to run on the one artefact both customer surfaces share.
 *
 * ============================================================================
 * What it looks for, and why each one
 * ============================================================================
 *
 * 1. **`provenance: 'synthetic'`** — the explicit marker. The only completely
 *    reliable signal, which is exactly why `eval-fixtures.ts` was made to
 *    carry it. Anything holding it is a fixture, whatever else it looks like.
 *
 * 2. **Reserved and example hosts** — `example.com`, `example.net`,
 *    `example.org`, any `*.example` TLD, and `localhost`. RFC 2606 reserves
 *    these precisely so they cannot be mistaken for real, and `canned.ts` uses
 *    them on purpose: "a canned report naming real accounts would be a claim
 *    about those accounts that nobody researched". A customer report citing
 *    `example.com` is either sample data that escaped or a model that invented
 *    a placeholder.
 *
 * 3. **The sample labels** — the strings `canned.ts` uses. Sample prose
 *    reaching a paid report is the non-negotiable-7 failure.
 *
 * ============================================================================
 * It reports paths, not a boolean
 * ============================================================================
 *
 * A bare `false` tells whoever is holding a blocked report nothing about why.
 * Each finding carries the **path** it was found at, so "this report is not
 * publishable" becomes "`briefs[1].evidence[0].sourceRef` is example.com" —
 * the difference between a mystery and a bug report.
 *
 * ============================================================================
 * What it cannot do
 * ============================================================================
 *
 * **It cannot detect a plausible invented URL.** `https://instagram.com/p/xyz`
 * for a post that never existed passes every check here, because nothing about
 * the string is wrong. That is not this gate's job: grounding
 * (`brief-grounding.ts`) is what refuses a reference we cannot match to a
 * source we hold, and it runs before anything reaches a snapshot. This gate
 * catches the *other* failure — fixture and sample material taking a path
 * around the pipeline entirely, which grounding never sees.
 *
 * Both are needed. Neither substitutes for the other.
 */

/** RFC 2606 reserved names, plus the loopback. Never a real citation. */
const RESERVED_HOSTS: readonly string[] = ['example.com', 'example.net', 'example.org', 'localhost']

/** Sample strings from `canned.ts`. Prose, not hosts. */
const SAMPLE_PHRASES: readonly string[] = [
  'sample data',
  'sample report, not research about your account',
  'sample business',
  'no sources were consulted',
  'not a real source',
]

/** Why a value was refused. Codes, so a log and the UI cannot drift. */
export const SYNTHETIC_REASONS = ['synthetic-provenance', 'reserved-host', 'sample-phrase'] as const

export type SyntheticReason = (typeof SYNTHETIC_REASONS)[number]

export interface SyntheticFinding {
  /** Where it was found, e.g. `briefs[1].evidence[0].sourceRef`. */
  readonly path: string
  readonly reason: SyntheticReason
  /** The offending value, truncated. For an operator, never for a client. */
  readonly value: string
}

/** How much of an offending value to keep. Enough to identify, not to dump. */
const VALUE_LIMIT = 200

/**
 * Is this host reserved?
 *
 * Matches the host itself and any subdomain of it, plus the `.example` TLD.
 * Suffix-matched on a dot boundary, so `notexample.com` is not caught and
 * `cdn.example.com` is.
 */
export function isReservedHost(host: string): boolean {
  const lower = host.trim().toLowerCase().replace(/\.$/, '')
  if (lower.length === 0) return false

  if (lower === 'example' || lower.endsWith('.example')) return true

  return RESERVED_HOSTS.some((reserved) => lower === reserved || lower.endsWith(`.${reserved}`))
}

/** The host of a URL-ish string, or null when there is none to read. */
function hostOf(value: string): string | null {
  const match = /^[a-z][a-z0-9+.-]*:\/\/([^/?#\s]+)/i.exec(value.trim())
  const authority = match?.[1]
  if (authority === undefined) return null

  // Strip credentials and port; neither is part of the host.
  const afterCredentials = authority.includes('@')
    ? (authority.split('@').pop() ?? authority)
    : authority

  return afterCredentials.split(':')[0] ?? null
}

function offendingReason(value: string): SyntheticReason | null {
  const host = hostOf(value)
  if (host !== null && isReservedHost(host)) return 'reserved-host'

  const lower = value.toLowerCase()
  if (SAMPLE_PHRASES.some((phrase) => lower.includes(phrase))) return 'sample-phrase'

  return null
}

function join(path: string, key: string): string {
  return path.length === 0 ? key : `${path}.${key}`
}

/**
 * Every synthetic thing in a value, with where it was.
 *
 * Walks plain objects and arrays. Strings are checked for reserved hosts and
 * sample phrases; an object carrying `provenance: 'synthetic'` is reported at
 * its own path rather than at the field, because the whole record is the
 * fixture.
 *
 * Cycles are survived with a visited set — a snapshot should never contain one,
 * and a guard that infinite-loops on malformed input is a guard that fails
 * open.
 */
export function findSyntheticContent(value: unknown, path = ''): readonly SyntheticFinding[] {
  return collect(value, path, new Set<object>())
}

function collect(value: unknown, path: string, seen: Set<object>): readonly SyntheticFinding[] {
  if (typeof value === 'string') {
    const reason = offendingReason(value)
    if (reason === null) return []
    return [{ path, reason, value: value.slice(0, VALUE_LIMIT) }]
  }

  if (typeof value !== 'object' || value === null) return []
  if (seen.has(value)) return []
  seen.add(value)

  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => collect(entry, `${path}[${index}]`, seen))
  }

  const row = value as Record<string, unknown>
  const findings: SyntheticFinding[] = []

  // The explicit marker, checked before the fields, so the finding names the
  // record rather than whichever of its strings happened to look wrong.
  if (row.provenance === 'synthetic') {
    findings.push({
      path: path.length === 0 ? 'provenance' : path,
      reason: 'synthetic-provenance',
      value: 'synthetic',
    })
  }

  for (const [key, entry] of Object.entries(row)) {
    findings.push(...collect(entry, join(path, key), seen))
  }

  return findings
}

/**
 * Nothing synthetic anywhere in here.
 *
 * The question a publishing path asks. Phrased positively so the call site
 * reads as a permission rather than a double negative.
 */
export function isFreeOfSyntheticContent(value: unknown): boolean {
  return findSyntheticContent(value).length === 0
}
