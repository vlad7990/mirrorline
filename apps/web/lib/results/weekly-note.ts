/**
 * The Performance Analyst's weekly note, from what really happened (D215).
 *
 * 15 §5 tab 7 asks for three things: what worked, what we will change, and
 * what we need from you. Until posts have results, "what worked" can only be
 * what the agents and the client did — so that is what it says, in counts it
 * can stand behind. No performance claim is made without performance data.
 */

import type { PathStep } from '../calendar/pipeline'
import type { LearningSummary } from '../review/review-kinds'

import type { ProductionCounts, QualityCounts } from './metrics'

export interface NoteLine {
  readonly text: string
  readonly href?: string | null
}

export interface WeeklyNote {
  readonly happened: readonly NoteLine[]
  readonly change: readonly NoteLine[]
  readonly need: readonly NoteLine[]
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}

export function weeklyNote(input: {
  readonly days: number
  readonly scans: readonly string[]
  readonly production: ProductionCounts
  readonly quality: QualityCounts
  readonly learning: LearningSummary | null
  readonly next: PathStep | null
}): WeeklyNote {
  const { production, quality, learning, next } = input
  const happened: NoteLine[] = []

  if (input.scans.length > 0) {
    const niches = [...new Set(input.scans)].map((niche) => `“${niche}”`).join(', ')
    happened.push({ text: `The Trend Scout ran ${plural(input.scans.length, 'Niche Scan')}: ${niches}.`, href: '/app/trends' })
  }
  const written = production.ideasWritten?.current ?? 0
  const held = quality.heldBack?.current ?? 0
  if (written > 0) {
    happened.push({
      text: `The Remake Producer wrote ${plural(written, 'idea')}${held > 0 ? `; the checks held back ${held}` : ''}.`,
    })
  }
  const approved = production.ideasApproved?.current ?? 0
  const declined = quality.declinedByYou?.current ?? 0
  if (approved + declined > 0) {
    happened.push({
      text: `You approved ${plural(approved, 'idea')} and declined ${declined}.`,
      href: '/app/review',
    })
  }
  const clips = production.clipsMade?.current ?? 0
  const posts = production.postsPublished?.current ?? 0
  if (clips > 0) happened.push({ text: `The Multiplier cut ${plural(clips, 'clip')}.` })
  if (posts > 0) happened.push({ text: `The Publisher posted ${plural(posts, 'video')}.`, href: '/app/calendar' })
  if (happened.length === 0) {
    happened.push({ text: `Nothing ran in the last ${input.days} days.` })
  }

  const change: NoteLine[] = []
  if (learning && learning.declined > 0) {
    const reasons = learning.reasons
      .slice(0, 2)
      .map((reason) => `“${reason.label}”`)
      .join(' and ')
    change.push({
      text: `The next ideas won’t repeat what you declined${reasons ? `, most often for ${reasons}` : ''}.`,
    })
  }
  if (learning && learning.approved > 0) {
    change.push({ text: `They lean towards the ${plural(learning.approved, 'idea')} you approved.` })
  }
  if (change.length === 0) {
    change.push({
      text: 'Nothing to change yet: approve or decline ideas in Review, and the next scan learns from it.',
      href: '/app/review',
    })
  }
  change.push({
    text: 'Once your posts have results, this note says which hooks, formats and times won, and what next week leans towards.',
  })

  const need: NoteLine[] = next
    ? [{ text: `${next.label}. ${next.detail}.`.replace(/\.\.$/, '.'), href: next.opensSoon ? null : next.href }]
    : [{ text: 'Nothing right now. Keep approving what you like in Review.', href: '/app/review' }]

  return { happened, change, need }
}
