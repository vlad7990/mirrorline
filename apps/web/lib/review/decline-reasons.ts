/**
 * Why a client turns an idea down (D189). A fixed list, so the agents can
 * count it; the same list the database's check constraint holds, so a reason
 * the screen offers is always one the table accepts.
 */

export const DECLINE_REASONS = [
  { key: 'not-my-audience', label: 'Not my audience' },
  { key: 'claim-too-strong', label: 'Claim too strong' },
  { key: 'cannot-film', label: 'Can’t film this' },
  { key: 'off-brand', label: 'Off-brand' },
  { key: 'done-before', label: 'Done it before' },
  { key: 'not-interested', label: 'Just not interested' },
] as const

export type DeclineReason = (typeof DECLINE_REASONS)[number]['key']

const KEYS = new Set<string>(DECLINE_REASONS.map((reason) => reason.key))

export const MAX_NOTE = 500

export function isDeclineReason(value: unknown): value is DeclineReason {
  return typeof value === 'string' && KEYS.has(value)
}

export function reasonLabel(key: string): string {
  return DECLINE_REASONS.find((reason) => reason.key === key)?.label ?? key
}

/** Unknown reasons dropped, duplicates removed, note trimmed and capped. */
export function cleanDecline(
  reasons: unknown,
  note: unknown,
): { readonly reasons: DeclineReason[]; readonly note: string | null } {
  const list = Array.isArray(reasons) ? reasons.filter(isDeclineReason) : []
  const text = typeof note === 'string' ? note.trim().slice(0, MAX_NOTE) : ''
  return { reasons: [...new Set(list)], note: text === '' ? null : text }
}

export interface FeedbackTally {
  readonly key: string
  readonly label: string
  readonly count: number
}

/** Reasons by how often they were given, most first. */
export function tallyReasons(rows: readonly { readonly reasons: readonly string[] }[]): FeedbackTally[] {
  const counts = new Map<string, number>()
  for (const row of rows) for (const key of row.reasons) counts.set(key, (counts.get(key) ?? 0) + 1)
  return [...counts.entries()]
    .map(([key, count]) => ({ key, label: reasonLabel(key), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}
