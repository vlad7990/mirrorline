import 'server-only'

/**
 * Check a client's new title before it is stored (D192).
 *
 * The same two checks the script agent's ideas pass: the Originality Gate,
 * against the same research the scan compared against, and the absolute-claim
 * check (D182). Both run here, on the server, because the database function
 * that stores the result is service-role only — the client never supplies a
 * verdict.
 *
 * The corpora mirror `comparisonCorpora` in `scripts/first-videos.ts`. They
 * are rebuilt here rather than imported because that file is gated by the
 * scan eval (D134) and exporting from it is a change to it. If the scan's
 * corpora ever change, this has to follow — the test beside this file pins
 * the shape.
 */

import type { FormatFinding, TrendExample } from '@/lib/niche-scan/report'
import { isApprovable, judgeOriginality, type ComparisonCorpus, type OriginalityVerdict } from '@/lib/originality/gate'
import { absoluteClaimIn, ideaDraft, type VideoIdea } from '@/lib/scripts/video-idea'

export const OWN_POSTS_LABEL = 'your own last 90 posts'

export function revisionCorpora(
  formats: readonly FormatFinding[],
  examples: readonly TrendExample[],
): readonly ComparisonCorpus[] {
  return [
    {
      label: 'the research in your niche report',
      texts: [
        ...formats.flatMap((format) => [format.whyItWorks, ...format.beats]),
        ...examples.flatMap((example) => [example.whyItWorks, example.hookType]),
      ],
    },
    { label: OWN_POSTS_LABEL, texts: [] },
  ]
}

export type RevisionCheck =
  | {
      readonly ok: true
      readonly title: string
      readonly body: string
      readonly verdict: OriginalityVerdict
    }
  | { readonly ok: false; readonly reason: string }

const MIN = 3
const MAX = 140

/**
 * @param idea the idea the draft was written from, when the report still has
 *   it; null falls back to swapping the first line of the stored body.
 */
export function checkRevision(input: {
  readonly title: string
  readonly idea: VideoIdea | null
  readonly body: string
  readonly corpora: readonly ComparisonCorpus[]
}): RevisionCheck {
  const title = input.title.replace(/\s+/g, ' ').trim()
  if (title.length < MIN || title.length > MAX) {
    return { ok: false, reason: `A title needs between ${MIN} and ${MAX} characters.` }
  }

  const claim = absoluteClaimIn({
    title,
    hook: input.idea?.hook ?? '',
    beats: input.idea?.beats ?? [],
  })
  if (claim !== null) {
    const where = absoluteClaimIn({ title, hook: '', beats: [] }) ? 'title' : 'script'
    return {
      ok: false,
      reason: `The ${where} still says “${claim.toLowerCase()}”. Reword it without an absolute.`,
    }
  }

  const body = input.idea
    ? ideaDraft({ ...input.idea, title })
    : [title, ...input.body.split('\n').slice(1)].join('\n')

  const verdict = judgeOriginality({ draft: body, corpora: input.corpora, attempt: 1 })
  if (!isApprovable(verdict)) {
    return { ok: false, reason: verdict.reasons.join(' ') || 'The new wording is too close to a source.' }
  }

  return { ok: true, title, body, verdict }
}
