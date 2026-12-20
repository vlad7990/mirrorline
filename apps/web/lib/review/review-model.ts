/**
 * The Review screen's items (D188), as pure functions.
 *
 * Three kinds of thing wait for a person, and they now share one screen:
 *
 * - **ideas** — scripts from a Niche Scan, waiting for "approve to film";
 * - **clips** — cuts from the client's own video, waiting for approval, or
 *   flagged by the Compliance agent with its findings;
 * - **posts** — calendar slots the client asked to check before they go out.
 *
 * Every check shown is in plain words. "0% of the phrasing is shared · limit
 * 30% · attempt 1 of 2" was true and unreadable; "Original wording" with the
 * figure beside it is the same fact, said to a business owner.
 */

import type { FormatFinding, TrendExample } from '@/lib/niche-scan/report'
import type { OriginalityVerdict } from '@/lib/originality/gate'
import { absoluteClaimIn, type VideoIdea } from '@/lib/scripts/video-idea'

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

// The gate reports whole percentages already (`similarity > SIMILARITY_LIMIT`).
const PERCENT = (value: number) => `${Math.round(value)}%`

/** The Originality Gate's verdict, as a person would say it. */
export function originalityCheck(verdict: OriginalityVerdict | null): ReviewCheck {
  if (verdict === null) {
    return { label: 'Originality', detail: 'Not checked yet', tone: 'info' }
  }
  const shared = PERCENT(verdict.similarity)
  if (verdict.outcome === 'passed') {
    return {
      label: 'Original wording',
      detail: `${shared} overlap with the sources, under the ${PERCENT(verdict.limit)} limit`,
      tone: 'pass',
    }
  }
  if (verdict.outcome === 'rewritten') {
    return {
      label: 'Rewritten to be original',
      detail: `Now ${shared} overlap, under the ${PERCENT(verdict.limit)} limit`,
      tone: 'pass',
    }
  }
  return { label: 'Too close to a source', detail: `${shared} overlap`, tone: 'warn' }
}

export function claimCheck(found: string | null): ReviewCheck {
  return found === null
    ? { label: 'No absolute claims', detail: 'Nothing says always, never or guaranteed', tone: 'pass' }
    : {
        label: `Says “${found.toLowerCase()}”`,
        detail: 'An absolute claim. Reword it before filming, or it may mislead viewers.',
        tone: 'warn',
      }
}

export function factCheck(fact: string | null): ReviewCheck {
  return fact
    ? { label: 'Built on your business', detail: fact, tone: 'pass' }
    : { label: 'Business fact', detail: 'Not linked to a fact from your profile', tone: 'info' }
}

/** Match a stored draft to the idea it was written from, by title. */
export function ideaFor(title: string, ideas: readonly VideoIdea[]): VideoIdea | null {
  const key = title.trim().toLowerCase()
  return ideas.find((idea) => idea.title.trim().toLowerCase() === key) ?? null
}

export function evidenceFor(
  idea: VideoIdea | null,
  formats: readonly FormatFinding[],
  examples: readonly TrendExample[],
): IdeaEvidence | null {
  if (idea === null) return null
  const format = formats.find((f) => f.name === idea.formatName) ?? null
  const example = examples.find((e) => e.formatName === idea.formatName) ?? null
  return {
    formatName: idea.formatName,
    whyItWorks: format?.whyItWorks ?? example?.whyItWorks ?? null,
    exampleUrl: example?.url ?? null,
    examplePlatform: example?.platform ?? null,
  }
}

export interface DraftForReview {
  readonly id: string
  readonly title: string
  readonly originality: OriginalityVerdict | null
  readonly createdAt: string
}

export function toReviewIdea(
  draft: DraftForReview,
  idea: VideoIdea | null,
  evidence: IdeaEvidence | null,
): ReviewIdea {
  const claim = absoluteClaimIn({
    title: draft.title,
    hook: idea?.hook ?? '',
    beats: idea?.beats ?? [],
  })
  return {
    kind: 'idea',
    id: draft.id,
    title: draft.title,
    hook: idea?.hook ?? null,
    beats: idea?.beats ?? [],
    footage: idea?.footage ?? [],
    fact: idea?.fact ?? null,
    evidence,
    checks: [originalityCheck(draft.originality), claimCheck(claim), factCheck(idea?.fact ?? null)],
    claimWarning: claim,
    createdAt: draft.createdAt,
  }
}

/** Items in the order a person should work through them: oldest first. */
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
