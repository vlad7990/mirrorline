/**
 * The posting plan the calendar shows before anything is scheduled (D211).
 *
 * Buffer fills an empty week with suggested slots. Ours come from the one
 * honest source we hold: this account's own Niche Scan, whose posting
 * patterns often state a weekly cadence ("Post 3 to 5 short videos per
 * week"). That is published industry guidance, not a measurement of this
 * audience, and the screen labels it so. No best-time claim is made: that
 * needs this account's own posting history.
 */

export interface PostingPlan {
  /** Posts a week the plan aims for: the low end of the stated range. */
  readonly perWeek: number
  /** The range as stated, for the label ("3 to 5"). */
  readonly rangeLabel: string
  /** The sentence it came from. */
  readonly source: string
  /** True when the sentence came from guides rather than posts we read. */
  readonly isGuidance: boolean
}

const RANGE = /(\d{1,2})\s*(?:to|–|-)\s*(\d{1,2})\b[^.]*?\b(?:a|per|each)\s+week/i
const SINGLE = /(\d{1,2})\b[^.]*?\b(?:a|per|each)\s+week/i
const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 }

function wordsToDigits(text: string): string {
  return text.replace(/\b(one|two|three|four|five|six|seven)\b/gi, (word) => String(WORDS[word.toLowerCase()]))
}

export function planFromPatterns(
  patterns: readonly { readonly text: string; readonly basis: string }[],
): PostingPlan | null {
  for (const pattern of patterns) {
    const text = wordsToDigits(pattern.text)
    const range = RANGE.exec(text)
    const single = range ? null : SINGLE.exec(text)
    const low = range ? Number(range[1]) : single ? Number(single[1]) : null
    const high = range ? Number(range[2]) : low
    if (low === null || high === null || low < 1 || low > 14 || high < low) continue
    return {
      perWeek: Math.min(low, 7),
      rangeLabel: low === high ? `${low}` : `${low} to ${high}`,
      source: pattern.text,
      isGuidance: pattern.basis !== 'posts',
    }
  }
  return null
}

/**
 * Which weekdays (0 = Monday) the plan's slots fall on, spread through the
 * week rather than bunched at its start.
 */
export function plannedWeekdays(perWeek: number): readonly number[] {
  const n = Math.max(0, Math.min(7, Math.round(perWeek)))
  if (n === 0) return []
  return Array.from({ length: n }, (_unused, index) => Math.floor((index * 7) / n + 7 / (2 * n)))
}

export interface WeekLoad {
  /** Monday of the week, YYYY-MM-DD. */
  readonly start: string
  readonly planned: number
  readonly scheduled: number
}
