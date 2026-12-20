/**
 * Agent activity from this account's own rows (D187), as pure functions.
 *
 * Every line is something that happened, read back from the table it happened
 * in: a scan run, an idea written or refused, a clip cut, an upload, a yes.
 * Nothing is invented to fill the card. An account with nothing yet gets an
 * empty list, and the card says so.
 */

import type { AgentFeedLine } from '@/components/home/home-data'

export interface ActivityEvent {
  readonly id: string
  /** ISO timestamp. */
  readonly at: string
  readonly agentName: string
  readonly message: string
}

export interface ScanRow {
  readonly id: string
  readonly niche: string
  readonly status: string
  readonly created_at: string
}

export interface DraftRow {
  readonly id: string
  readonly title: string
  readonly status: string
  readonly originality_outcome: string | null
  readonly created_at: string
  readonly approved_at: string | null
}

export interface RenderRow {
  readonly id: string
  readonly title: string
  readonly status: string
  readonly verdict: string | null
  readonly created_at: string
}

export interface AssetRow {
  readonly id: string
  readonly original_name: string
  readonly created_at: string
}

const SCAN_MESSAGE: Record<string, (niche: string) => string> = {
  complete: (niche) => `Finished the Niche Scan of “${niche}”`,
  running: (niche) => `Scanning “${niche}”`,
  failed: (niche) => `The Niche Scan of “${niche}” did not finish`,
}

export function scanEvents(rows: readonly ScanRow[]): ActivityEvent[] {
  return rows.map((row) => ({
    id: `scan-${row.id}`,
    at: row.created_at,
    agentName: 'Trend Scout',
    message: (SCAN_MESSAGE[row.status] ?? SCAN_MESSAGE.running!)(row.niche),
  }))
}

export function draftEvents(rows: readonly DraftRow[]): ActivityEvent[] {
  return rows.flatMap((row) => {
    const written: ActivityEvent =
      row.originality_outcome === 'blocked' || row.status === 'blocked'
        ? {
            id: `draft-${row.id}`,
            at: row.created_at,
            agentName: 'Compliance',
            message: `Refused “${row.title}” at the Originality Gate`,
          }
        : {
            id: `draft-${row.id}`,
            at: row.created_at,
            agentName: 'Remake Producer',
            message: `Wrote the video idea “${row.title}”`,
          }
    const approved: ActivityEvent[] =
      row.approved_at === null
        ? []
        : [
            {
              id: `draft-approved-${row.id}`,
              at: row.approved_at,
              agentName: 'You',
              message: `Approved “${row.title}” to film`,
            },
          ]
    return [written, ...approved]
  })
}

const VERDICT_TAIL: Record<string, string> = {
  passed: ' · passed compliance',
  'needs-review': ' · flagged for review',
  blocked: ' · blocked by compliance',
}

export function renderEvents(rows: readonly RenderRow[]): ActivityEvent[] {
  return rows
    .filter((row) => row.status !== 'queued')
    .map((row) => ({
      id: `render-${row.id}`,
      at: row.created_at,
      agentName: 'Multiplier',
      message:
        row.status === 'failed'
          ? `Could not cut “${row.title}”`
          : `Cut “${row.title}”${row.verdict ? (VERDICT_TAIL[row.verdict] ?? '') : ''}`,
    }))
}

export function assetEvents(rows: readonly AssetRow[]): ActivityEvent[] {
  return rows.map((row) => ({
    id: `asset-${row.id}`,
    at: row.created_at,
    agentName: 'You',
    message: `Uploaded “${row.original_name}”`,
  }))
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** "just now", "12 min ago", "3 h ago", "yesterday", "Dec 14". */
export function relativeTime(iso: string, now: Date): string {
  const then = new Date(iso)
  const ms = now.getTime() - then.getTime()
  if (!Number.isFinite(ms)) return ''
  if (ms < MINUTE) return 'just now'
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min ago`
  if (ms < DAY) return `${Math.floor(ms / HOUR)} h ago`
  if (ms < 2 * DAY) return 'yesterday'
  return DATE.format(then)
}

/** Newest first, as the card's lines. */
export function toFeedLines(
  events: readonly ActivityEvent[],
  now: Date,
  limit: number,
): readonly AgentFeedLine[] {
  return [...events]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit)
    .map((event) => ({
      id: event.id,
      timeLabel: relativeTime(event.at, now),
      agentName: event.agentName,
      costLabel: null,
      message: event.message,
    }))
}
