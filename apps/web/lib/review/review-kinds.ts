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
  /**
   * `declined` is the client's own "no" (D189); `set-aside` is an agent's
   * (a refused fact check); `refused` is the Originality Gate.
   */
  readonly outcome: 'approved' | 'declined' | 'set-aside' | 'refused'
  /** Why, when the row says: the client's reasons, or the agent's. */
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

/** What the client has told the agents so far (D189). */
export interface LearningSummary {
  readonly approved: number
  readonly declined: number
  readonly reasons: readonly { readonly key: string; readonly label: string; readonly count: number }[]
  /** The client's own notes, newest first. */
  readonly notes: readonly string[]
}

/** An approved idea nobody has filmed yet (D191). */
export interface ReadyToFilm {
  readonly id: string
  readonly title: string
  readonly hook: string | null
  readonly footage: readonly string[]
  readonly approvedAt: string | null
  /** D214: the day the client plans to film it, or null. */
  readonly filmOn?: string | null
}
