/**
 * The Review screen's item shapes and the few helpers the client board needs
 * (D188). Kept apart from `review-model.ts`, which imports the script agent's
 * checks — those are server-only, and a client component must not pull them
 * into the browser bundle.
 */

export type ReviewKind = 'idea' | 'clip' | 'post'

export const KIND_LABEL: Record<ReviewKind, string> = {
  idea: 'Ideas',
  clip: 'Clips',
  post: 'Posts',
}

export type CheckTone = 'pass' | 'warn' | 'info'

export interface ReviewCheck {
  readonly label: string
  readonly detail: string
  readonly tone: CheckTone
}

export interface IdeaEvidence {
  readonly formatName: string
  readonly whyItWorks: string | null
  /** A real public post using the format, when the scan kept one. */
  readonly exampleUrl: string | null
  readonly examplePlatform: string | null
}

export interface ReviewIdea {
  readonly kind: 'idea'
  readonly id: string
  readonly title: string
  readonly hook: string | null
  readonly beats: readonly { readonly label: string; readonly text: string }[]
  readonly footage: readonly string[]
  readonly fact: string | null
  readonly evidence: IdeaEvidence | null
  readonly checks: readonly ReviewCheck[]
  /** The absolute the claim check found, e.g. "Always". */
  readonly claimWarning: string | null
  readonly createdAt: string
}

export interface ReviewClip {
  readonly kind: 'clip'
  readonly id: string
  readonly title: string
  readonly posterUrl: string | null
  readonly durationLabel: string | null
  /** True when the gate passed it and only a person's yes is missing. */
  readonly approvable: boolean
  readonly checks: readonly ReviewCheck[]
  readonly findings: readonly string[]
  readonly createdAt: string
}

export interface ReviewPostItem {
  readonly kind: 'post'
  readonly id: string
  readonly title: string
  readonly platformLabel: string
  readonly whenLabel: string
}

export type ReviewItem = ReviewIdea | ReviewClip | ReviewPostItem

export interface DecidedItem {
  readonly id: string
  readonly title: string
  readonly outcome: 'approved' | 'declined' | 'refused'
  /** Why it was declined or refused, when the row says. */
  readonly reason: string | null
  readonly at: string
}

/** How many of each kind are waiting. */
export function countsByKind(items: readonly ReviewItem[]): Record<ReviewKind, number> {
  return {
    idea: items.filter((item) => item.kind === 'idea').length,
    clip: items.filter((item) => item.kind === 'clip').length,
    post: items.filter((item) => item.kind === 'post').length,
  }
}

/** "3 cleared today" as a share of the day's whole queue, for the bar. */
export function clearedShare(cleared: number, waiting: number): number {
  const total = cleared + waiting
  return total === 0 ? 1 : cleared / total
}
