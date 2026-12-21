/**
 * Results that are true for a real account today (D215).
 *
 * Spec 15 §3 names seven KPI tiers. Three need nothing connected, because
 * our own system is the source: Production, Quality and safety, and Agent
 * operations. The other four come from platform, booking and commerce
 * connections; until those exist they are "Not connected", never zero
 * (15 §3, §8). This module is pure: counts in, cards out.
 */

import { BOTH_PRIVATE_UNTIL_APPROVED } from '../copy/platform-limits'

export const RANGES = [7, 28, 90] as const
export type RangeDays = (typeof RANGES)[number]

export function parseRange(value: unknown): RangeDays {
  const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN
  return (RANGES as readonly number[]).includes(parsed) ? (parsed as RangeDays) : 7
}

/** [start, end) of this period and the one before it, as ISO timestamps. */
export function periods(now: Date, days: RangeDays): {
  readonly current: { readonly from: string; readonly to: string }
  readonly previous: { readonly from: string; readonly to: string }
} {
  const day = 86_400_000
  const end = now.getTime()
  return {
    current: { from: new Date(end - days * day).toISOString(), to: new Date(end).toISOString() },
    previous: {
      from: new Date(end - 2 * days * day).toISOString(),
      to: new Date(end - days * day).toISOString(),
    },
  }
}

export interface Counted {
  readonly current: number
  readonly previous: number
}

export interface MetricCard {
  readonly key: string
  readonly label: string
  readonly value: string
  /** The measured number behind `value`, for the count-up; null when there is none. */
  readonly figure: { readonly value: number; readonly unit: 'count' | 'percent' } | null
  /** "+2 vs previous 7 days", or null when nothing compares. */
  readonly change: string | null
  readonly direction: 'up' | 'down' | 'flat' | null
  readonly definition: string
  readonly source: string
}

/** Change against the previous period of the same length, in plain words. */
export function changeOf(counted: Counted, days: RangeDays, unit: 'count' | 'points' = 'count'): {
  readonly change: string | null
  readonly direction: MetricCard['direction']
} {
  const delta = counted.current - counted.previous
  if (counted.current === 0 && counted.previous === 0) return { change: null, direction: null }
  const suffix = `vs previous ${days} days`
  if (delta === 0) return { change: `Same as previous ${days} days`, direction: 'flat' }
  const sign = delta > 0 ? '+' : '−'
  const amount = unit === 'points' ? `${Math.abs(Math.round(delta))} pts` : `${Math.abs(delta)}`
  return { change: `${sign}${amount} ${suffix}`, direction: delta > 0 ? 'up' : 'down' }
}

function countCard(
  key: string,
  label: string,
  counted: Counted | null,
  days: RangeDays,
  definition: string,
  source: string,
): MetricCard {
  if (counted === null) {
    return { key, label, value: '—', figure: null, change: 'Could not read just now', direction: null, definition, source }
  }
  return {
    key,
    label,
    value: String(counted.current),
    figure: { value: counted.current, unit: 'count' },
    ...changeOf(counted, days),
    definition,
    source,
  }
}

export interface ProductionCounts {
  readonly ideasWritten: Counted | null
  readonly ideasApproved: Counted | null
  readonly footageUploaded: Counted | null
  readonly clipsMade: Counted | null
  readonly postsPublished: Counted | null
}

export function productionCards(counts: ProductionCounts, days: RangeDays): readonly MetricCard[] {
  return [
    countCard('ideas-written', 'Ideas written', counts.ideasWritten, days, 'Video ideas the Remake Producer wrote, including any the checks held back.', 'Our system'),
    countCard('ideas-approved', 'Ideas approved', counts.ideasApproved, days, 'Ideas you approved to film.', 'Our system'),
    countCard('footage', 'Footage uploaded', counts.footageUploaded, days, 'Files you uploaded for the agents to cut.', 'Our system'),
    countCard('clips', 'Clips made', counts.clipsMade, days, 'Clips the Multiplier cut that are ready.', 'Our system'),
    countCard('posts', 'Posts published', counts.postsPublished, days, 'Posts that went live on a connected account.', 'Our system'),
  ]
}

export interface QualityCounts {
  /** Ideas with a gate verdict, and how many of those passed. */
  readonly gateChecked: Counted | null
  readonly gatePassed: Counted | null
  readonly heldBack: Counted | null
  readonly declinedByYou: Counted | null
}

export function passRate(passed: number, checked: number): number | null {
  return checked === 0 ? null : Math.round((passed / checked) * 100)
}

export function qualityCards(counts: QualityCounts, days: RangeDays): readonly MetricCard[] {
  const definition = 'Ideas passing the Originality Gate first time, as a share of ideas checked.'
  let gate: MetricCard
  if (counts.gateChecked === null || counts.gatePassed === null) {
    gate = { key: 'gate', label: 'Originality Gate pass rate', value: '—', figure: null, change: 'Could not read just now', direction: null, definition, source: 'Compliance agent' }
  } else {
    const now = passRate(counts.gatePassed.current, counts.gateChecked.current)
    const before = passRate(counts.gatePassed.previous, counts.gateChecked.previous)
    gate = {
      key: 'gate',
      label: 'Originality Gate pass rate',
      value: now === null ? 'No ideas checked' : `${now}%`,
      figure: now === null ? null : { value: now, unit: 'percent' },
      ...(now === null || before === null
        ? { change: null, direction: null }
        : changeOf({ current: now, previous: before }, days, 'points')),
      definition,
      source: 'Compliance agent',
    }
  }
  return [
    gate,
    countCard('held-back', 'Held back by the checks', counts.heldBack, days, 'Ideas an agent refused: shared phrasing, a fact not in your profile, or an absolute claim.', 'Compliance agent'),
    countCard('declined', 'Declined by you', counts.declinedByYou, days, 'Ideas you declined in Review. The next scan reads your reasons.', 'Review'),
  ]
}

export interface OperationsCounts {
  readonly monthUsd: number | null
  readonly capUsd: number
  readonly scans: Counted | null
  readonly failedRuns: Counted | null
}

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const USD_WHOLE = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

export function operationsCards(counts: OperationsCounts, days: RangeDays): readonly MetricCard[] {
  const spend: MetricCard =
    counts.monthUsd === null
      ? { key: 'spend', label: 'AI spend this month', value: '—', figure: null, change: 'Could not read just now', direction: null, definition: 'What the agents cost this calendar month.', source: 'Job queue' }
      : {
          key: 'spend',
          label: 'AI spend this month',
          value: USD.format(counts.monthUsd),
          figure: null,
          change: `${Math.round((counts.monthUsd / Math.max(counts.capUsd, 0.01)) * 100)}% of the ${USD_WHOLE.format(counts.capUsd)} monthly cap`,
          direction: null,
          definition: 'What the agents cost this calendar month. At the cap, the next run is refused at no cost.',
          source: 'Job queue',
        }
  return [
    spend,
    countCard('scans', 'Niche Scans run', counts.scans, days, 'Scans the Trend Scout ran for this account.', 'Job queue'),
    countCard('failed', 'Agent runs that failed', counts.failedRuns, days, 'Runs that stopped before finishing. A refused run is not a failure.', 'Job queue'),
  ]
}

/** The tiers that need a connection, and exactly what each unlocks (D215). */
export interface LockedTier {
  readonly key: string
  readonly title: string
  readonly metrics: readonly string[]
  readonly needs: string
  readonly href: string
  readonly action: string
}

export const LOCKED_TIERS: readonly LockedTier[] = [
  {
    key: 'content-health',
    title: 'Content health',
    metrics: ['3-second hold', 'Average watch %', 'Completion rate', 'Sends, saves and comments per 1,000 reach'],
    needs: `Connect Instagram, TikTok or YouTube, and publish your first posts. ${BOTH_PRIVATE_UNTIL_APPROVED}`,
    href: '/app/settings#connected-accounts',
    action: 'Connect accounts',
  },
  {
    key: 'growth',
    title: 'Growth',
    metrics: ['Net new followers', 'Follows per 1,000 views', 'Profile visits', 'Reach beyond your followers'],
    needs: 'Connect at least one account. Growth is measured from the day it connects.',
    href: '/app/settings#connected-accounts',
    action: 'Connect accounts',
  },
  {
    key: 'outcome',
    title: 'Outcomes',
    metrics: ['Link clicks', 'Leads from tracked links and DM keywords', 'Bookings', 'Sales'],
    needs: 'Connected accounts for clicks and leads; a booking tool for bookings; a store or payments for sales.',
    href: '/app/settings#connected-accounts',
    action: 'See connections',
  },
  {
    key: 'return',
    title: 'Return',
    metrics: ['Cost per lead', 'Cost per booking', 'Revenue against your plan cost'],
    needs: 'Needs Outcomes first. Calculated from your plan cost, never estimated.',
    href: '/app/goals',
    action: 'Set your goal',
  },
]
