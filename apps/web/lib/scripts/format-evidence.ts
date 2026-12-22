/**
 * Which posts show which format, and which ideas that lets us stand behind.
 *
 * The guarantee counts distinct formats whose brief cites a real post. Seven
 * scans in a row missed it on 21 December 2026, and not only for want of posts:
 * the script agent was never told which post showed which format, and the ideas
 * kept were the first three written rather than the best supported.
 *
 * Nothing here relaxes the gate. It decides what is offered and what is chosen;
 * `guarantee/gate.ts` still decides what qualifies.
 */

import type { BriefEvidenceRef } from './brief-fields'
import { normaliseSourceRef } from './brief-grounding'
import { saysTheSameAs, type VideoIdea } from './video-idea'

/** A real post we hold, and every format name it was recorded under. */
export interface FormatPost {
  readonly url: string
  /** Empty when the research read the post without tying it to a format. */
  readonly formatNames: readonly string[]
  /** One line about the post, or null when only its link was recorded. */
  readonly detail: string | null
}

/**
 * The formats, of those offered, that this post shows.
 *
 * By name, because two different legs wrote them. Empty means we cannot say.
 */
export function formatsShownBy(post: FormatPost, formatNames: readonly string[]): readonly string[] {
  return formatNames.filter((name) => post.formatNames.some((seen) => saysTheSameAs(seen, name)))
}

/** Formats with a post first, otherwise in the order they came. */
export function withPostsFirst<T extends { readonly name: string }>(
  formats: readonly T[],
  posts: readonly FormatPost[],
): readonly T[] {
  const hasPost = (format: T) => posts.some((post) => formatsShownBy(post, [format.name]).length > 0)
  return [...formats.filter(hasPost), ...formats.filter((format) => !hasPost(format))]
}

export interface MatchedEvidence {
  readonly kept: readonly BriefEvidenceRef[]
  /** Posts that show a different format from the one the idea is built on. */
  readonly mismatched: readonly BriefEvidenceRef[]
}

/**
 * Drop a post cited for a format we know it does not show.
 *
 * Only when we know. A post tied to no offered format stays, since "we cannot
 * say" is not "it is wrong".
 */
export function matchEvidence(
  refs: readonly BriefEvidenceRef[],
  formatName: string,
  posts: readonly FormatPost[],
  formatNames: readonly string[],
): MatchedEvidence {
  const byUrl = new Map(posts.map((post) => [normaliseSourceRef(post.url), post]))
  const wrong = (ref: BriefEvidenceRef) => {
    const post = byUrl.get(normaliseSourceRef(ref.sourceRef))
    const shown = post === undefined ? [] : formatsShownBy(post, formatNames)
    return shown.length > 0 && !shown.some((name) => saysTheSameAs(name, formatName))
  }
  return { kept: refs.filter((ref) => !wrong(ref)), mismatched: refs.filter(wrong) }
}

function isPostBacked(idea: VideoIdea): boolean {
  return (idea.evidence ?? []).some(
    (ref) => ref.classification === 'post_observation' && ref.relevance.trim().length > 0,
  )
}

/**
 * The ideas to keep: post-backed and each on its own format first.
 *
 * Then a new format without a post, then whatever is left, so choosing never
 * delivers fewer ideas than before. Returned in the order they were written.
 */
export function chooseIdeas(ideas: readonly VideoIdea[], limit: number): readonly VideoIdea[] {
  const chosen: VideoIdea[] = []
  const take = (accept: (idea: VideoIdea) => boolean) => {
    for (const idea of ideas) {
      if (chosen.length < limit && !chosen.includes(idea) && accept(idea)) chosen.push(idea)
    }
  }
  const isNewFormat = (idea: VideoIdea) =>
    !chosen.some((taken) => saysTheSameAs(taken.formatName, idea.formatName))

  take((idea) => isPostBacked(idea) && isNewFormat(idea))
  take(isNewFormat)
  take(isPostBacked)
  take(() => true)

  return ideas.filter((idea) => chosen.includes(idea))
}
