/**
 * Scheduled posts waiting on a person (D183), for the Review screen. The pure
 * half: wording for values we have, tested without a network.
 */

export interface ReviewPostRow {
  readonly id: string
  readonly platform: string
  readonly title: string
  /** `YYYY-MM-DD`, a plain date with no zone. */
  readonly scheduled_date: string
  /** "14:15". */
  readonly scheduled_time24: string
}

export interface ReviewPost {
  readonly id: string
  readonly title: string
  readonly platformLabel: string
  /** "Mon 21 Dec · 14:15". */
  readonly whenLabel: string
}

const PLATFORM_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube Shorts',
  linkedin: 'LinkedIn',
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  // The column is a plain date. Formatting it in UTC prints the day stored,
  // rather than the day before for anyone west of Greenwich.
  timeZone: 'UTC',
})

export function toReviewPost(row: ReviewPostRow): ReviewPost {
  const parts = row.scheduled_date.split('-').map(Number)
  const [year, month, day] = parts
  const valid =
    parts.length === 3 && parts.every((part) => Number.isInteger(part)) && year !== undefined
  const date = valid ? DATE_FORMAT.format(new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1))) : ''
  return {
    id: row.id,
    title: row.title,
    platformLabel: PLATFORM_LABELS[row.platform] ?? row.platform,
    whenLabel: date === '' ? row.scheduled_time24 : `${date} · ${row.scheduled_time24}`,
  }
}
