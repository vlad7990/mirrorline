/**
 * The scans this workspace has run, and what changed between the last two
 * in the same niche (D210).
 *
 * The page showed only the newest report, so a client could not tell whether
 * a new scan found anything new. Format names are compared loosely —
 * lower-cased, punctuation dropped — because the agent words the same format
 * slightly differently from one scan to the next.
 */

import { normalizeNiche } from '../review/feedback-scope'

export interface ScanRow {
  readonly id: string
  readonly niche: string
  readonly status: string
  readonly created_at: string
  readonly completed_at: string | null
  readonly top_formats: unknown
}

export interface ScanHistoryItem {
  readonly id: string
  readonly niche: string
  readonly status: string
  /** ISO time the scan finished, or was asked for when it never did. */
  readonly at: string
  readonly formatCount: number
}

export interface FormatChanges {
  readonly added: readonly string[]
  readonly kept: readonly string[]
  readonly dropped: readonly string[]
}

export function formatNames(topFormats: unknown): readonly string[] {
  if (!Array.isArray(topFormats)) return []
  return topFormats.flatMap((format) => {
    const name = (format as { name?: unknown } | null)?.name
    return typeof name === 'string' && name.trim() !== '' ? [name.trim()] : []
  })
}

function key(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function historyFrom(rows: readonly ScanRow[]): readonly ScanHistoryItem[] {
  return rows.map((row) => ({
    id: row.id,
    niche: row.niche,
    status: row.status,
    at: row.completed_at ?? row.created_at,
    formatCount: formatNames(row.top_formats).length,
  }))
}

/**
 * The newest complete scan against the previous complete one in the same
 * niche, or null when there is no earlier one to compare with.
 */
export function changesSinceLast(newestFirst: readonly ScanRow[]): FormatChanges | null {
  const complete = newestFirst.filter((row) => row.status === 'complete')
  const latest = complete[0]
  if (!latest) return null
  const previous = complete
    .slice(1)
    .find((row) => normalizeNiche(row.niche) === normalizeNiche(latest.niche))
  if (!previous) return null

  const now = formatNames(latest.top_formats)
  const before = formatNames(previous.top_formats)
  const beforeKeys = new Set(before.map(key))
  const nowKeys = new Set(now.map(key))
  return {
    added: now.filter((name) => !beforeKeys.has(key(name))),
    kept: now.filter((name) => beforeKeys.has(key(name))),
    dropped: before.filter((name) => !nowKeys.has(key(name))),
  }
}
