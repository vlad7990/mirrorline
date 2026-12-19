/**
 * The Niche Scan's read — as the signed-in user, so RLS decides the rows (V1).
 *
 * Same shape and same reasoning as `read-results.ts` (B2.4):
 *
 * - **No workspace id.** `niche_reports_select_members` scopes the rows, so
 *   there is nothing to pass and nothing to get wrong.
 * - **Null is "could not read", empty is "no scan yet".** They render
 *   differently and the difference matters: an error returning "no report"
 *   would tell the client we researched their niche and found nothing, which
 *   is a statement about their niche rather than about our request.
 * - **No fixture fallback.** D110's trap. The screen is handed either a real
 *   report, or the labelled sample, or an honest nothing — and which of the
 *   three it got is explicit rather than inferred from an empty array.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

import { createSupabaseServerClient } from '@/lib/supabase/server-client'

import {
  evidenceCaveatFor,
  normaliseFit,
  parseClaims,
  parseExample,
  parseLengths,
  parseSources,
  type FormatFinding,
  type LengthFinding,
  type NicheReportFindings,
  type TrendExample,
} from '../niche-scan/report'
import { parseVideoIdeas } from '../scripts/video-idea'

/**
 * How many `trends` rows one read pulls.
 *
 * 30 matches `parseReport`'s own cap on examples, so a scan cannot produce
 * rows this read would silently hide.
 */
const TREND_LIMIT = 30

export interface StoredNicheReport {
  readonly id: string
  readonly niche: string
  readonly status: 'running' | 'complete' | 'failed'
  readonly createdAt: string
  readonly completedAt: string | null
  readonly error: string | null
  readonly findings: NicheReportFindings
}

/**
 * jsonb comes back as `unknown`; each column is parsed, never cast.
 *
 * The fit is re-normalised on the way out, not only on the way in: rows
 * written before the scale was fixed hold 0–100 values, and the screen draws
 * whatever this returns. A read that trusted the stored number would keep
 * showing the old reports' bars at a tenth of their length forever.
 */
function asFormatList(value: unknown): readonly FormatFinding[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(
      (entry): entry is FormatFinding =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as FormatFinding).name === 'string',
    )
    // `fitReason` is `?? null` rather than assumed: every row written before
    // P1 has no such field, and `undefined` reaching a `string | null` prop is
    // the kind of difference TypeScript cannot see through a jsonb column.
    .map((entry) => ({ ...entry, fit: normaliseFit(entry.fit), fitReason: entry.fitReason ?? null }))
}

/**
 * Lengths, through the writer's own parser.
 *
 * Hand-rolled filters were how `top_hooks` and `lengths` were read until P1,
 * and they could not survive a shape change: a row written as
 * `{ seconds: 21 }` before lengths became ranges would simply have vanished
 * from the screen. `parseReport` already turns both shapes into the current
 * one, so the read borrows it rather than keeping a second opinion.
 */
function asLengthList(value: unknown): readonly LengthFinding[] {
  return parseLengths(value)
}

export interface ReportRow {
  readonly id: string
  readonly niche: string
  readonly status: string
  readonly created_at: string
  readonly completed_at: string | null
  readonly error: string | null
  readonly top_formats: unknown
  readonly top_hooks: unknown
  readonly topics: unknown
  readonly lengths: unknown
  readonly posting_patterns: unknown
  readonly sources_used: unknown
  readonly first_videos: unknown
}

const STATUSES = ['running', 'complete', 'failed'] as const

/**
 * The outcome of a read.
 *
 * `null` from the function means the read failed. A resolved result holding
 * `report: null` means "no scan yet" — so the caller distinguishes the two
 * without a sentinel value.
 */
export interface NicheReportResult {
  readonly report: StoredNicheReport | null
  /**
   * Whether this workspace has ever been scanned.
   *
   * Carried separately from `report` because the screen's empty state is about
   * *us* — nothing has run — and the sample report renders in its place. The
   * caller must not have to infer "no scan yet" from an empty array, which is
   * the inference D110 is a monument to.
   */
  readonly hasScanned: boolean
}

/** The columns both reads select. One list, so they cannot diverge. */
export const REPORT_COLUMNS =
  'id, niche, status, created_at, completed_at, error, top_formats, top_hooks, topics, lengths, posting_patterns, sources_used, first_videos'

export async function readLatestNicheReport(): Promise<NicheReportResult | null> {
  const supabase = await createSupabaseServerClient()

  const reportResult = await supabase
    .from('niche_reports')
    .select(REPORT_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(1)

  if (reportResult.error) {
    console.error('[niche-scan] could not read the report', reportResult.error.message)
    return null
  }

  const row = (reportResult.data ?? [])[0] as ReportRow | undefined
  if (!row) return { report: null, hasScanned: false }

  return hydrate(supabase, row)
}

/**
 * One report by id, for a URL that names it.
 *
 * **No workspace id, for the same reason the latest read has none.** RLS
 * scopes the rows, so a report id belonging to somebody else's workspace comes
 * back as "no such report" rather than as a permission error we had to
 * remember to raise. A reader that could ask for any id and get a row is a
 * reader with the check in the wrong place.
 *
 * `report: null` here means **no report with that id that you may see** — and
 * the two are deliberately indistinguishable, because telling them apart would
 * confirm the existence of another workspace's report. `hasScanned` is false
 * for the same reason: this read is about one id, not about a history.
 */
export async function readNicheReportById(id: string): Promise<NicheReportResult | null> {
  const supabase = await createSupabaseServerClient()

  const reportResult = await supabase
    .from('niche_reports')
    .select(REPORT_COLUMNS)
    .eq('id', id)
    .limit(1)

  if (reportResult.error) {
    console.error('[niche-scan] could not read the report by id', reportResult.error.message)
    return null
  }

  const row = (reportResult.data ?? [])[0] as ReportRow | undefined
  if (!row) return { report: null, hasScanned: false }

  return hydrate(supabase, row)
}

/**
 * A row, plus its examples, as a `StoredNicheReport`.
 *
 * Shared by both reads, so a report opened by id and the same report opened as
 * "the latest" go through one parser. Two parsers for one row is how a field
 * starts rendering differently depending on which link you followed.
 */
export async function hydrate(
  // Any client with read access: the signed-in user's, or the service client
  // the public showcase reads with (D180).
  supabase: Pick<SupabaseClient, 'from'>,
  row: ReportRow,
): Promise<NicheReportResult | null> {
  const trendsResult = await supabase
    .from('trends')
    .select(
      'id, url, platform, format, from_niche, growth_percent, fit, beats, hook_type, length_seconds, views, views_per_follower, account_size_bucket, posted_at, why_it_works, source_note',
    )
    .eq('report_id', row.id)
    .limit(TREND_LIMIT)

  if (trendsResult.error) {
    console.error('[niche-scan] could not read the examples', trendsResult.error.message)
    return null
  }

  const trendRows = (trendsResult.data ?? []) as readonly Record<string, unknown>[]

  // Reused rather than reimplemented: the same parser the agent writes
  // through, so a row that would not have been accepted is not displayed
  // either. `format` is the column name; the parser calls it `formatName`.
  const examples = trendRows
    .map((stored) => parseExample({ ...stored, formatName: stored.format }).example)
    .filter((entry): entry is TrendExample => entry !== null)

  const status = STATUSES.find((entry) => entry === row.status) ?? 'failed'

  return {
    hasScanned: true,
    report: {
      id: row.id,
      niche: row.niche,
      status,
      createdAt: row.created_at,
      completedAt: row.completed_at,
      error: row.error,
      findings: {
        topFormats: asFormatList(row.top_formats),
        // Hooks, topics and patterns go through the writer's own parser,
        // which is what carries the rows written as bare strings before a
        // claim had a source (P1.9). They become `unstated`, never `posts`.
        topHooks: parseClaims(row.top_hooks, 10),
        topics: parseClaims(row.topics, 12),
        lengths: asLengthList(row.lengths),
        postingPatterns: parseClaims(row.posting_patterns, 8),
        firstVideos: parseVideoIdeas(row.first_videos),
        // The same rule the writer used, from the same function, over the
        // examples that still parse today.
        evidenceCaveat: evidenceCaveatFor(examples.length),
        // The same parser the agent writes through, so a stored source that
        // would not be accepted today is not printed today either — including
        // the bare-url rows written before sources had a shape.
        sourcesUsed: parseSources(row.sources_used),
        examples,
      },
    },
  }
}
