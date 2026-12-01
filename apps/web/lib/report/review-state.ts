/**
 * What a reviewer has to look at, assembled once for every surface that asks.
 *
 * ============================================================================
 * `needsHumanReview` finally has a consumer
 * ============================================================================
 *
 * D165 computed `needsHumanReview` per brief and nothing read it. A flag with
 * no consumer is a flag that can be wrong without anybody noticing — and the
 * first supervised clients are reviewed by hand, so the supervision
 * requirement was resting on a boolean no surface rendered.
 *
 * This is the shape a person needs in order to decide, and it is deliberately
 * one shape rather than one per surface: the report page, the review panel and
 * the printed copy read the same states, so none of them can disagree about
 * which briefs are outstanding.
 *
 * ============================================================================
 * Four states, and they must not look alike
 * ============================================================================
 *
 * | State | Means | What a reviewer does |
 * |---|---|---|
 * | `unvalidated` | no assessment of this text | ask for validation; nothing has been paid for |
 * | `stale` | assessed, then the brief or the profile or the policy moved | ask for validation — and the reason is *what moved* |
 * | `needs-review` | validated, verdict is not `passed`, nobody has decided | read it and decide |
 * | `settled` | passed, or already decided at this revision | nothing |
 *
 * Collapsing the first two into "not checked" is the tempting simplification
 * and the wrong one. "We have never checked this" and "we checked it and it
 * then changed" are different sentences, lead to different conversations, and —
 * because the second means money was already spent — carry different costs for
 * getting them confused.
 *
 * ============================================================================
 * A review is shown, never applied
 * ============================================================================
 *
 * `review` carries the decision in force, and **nothing here lets it change a
 * verdict.** `verdict` comes from `brandVerdictFrom` through the rehydrated
 * assessment, every time. An approval records that a person accepted a brief;
 * it does not convert `uncertain` into `passed`, and `isPublishable` never
 * consults it.
 *
 * That is the bypass the directive forbids and the one the predecessor
 * project's gate died of, so it is worth being explicit: the only way a brief's
 * verdict improves is a better assessment of a better brief.
 */

import type { BrandRequirements } from '../compliance/brand-requirements'
import type { BrandReviewRecord } from '../compliance/brand-review'
import { reviewInForce } from '../compliance/brand-review'
import type {
  BrandRevision,
  StalenessReason,
  StoredBrandAssessment,
} from '../compliance/brand-validation'
import { revisionFor, stalenessOf } from '../compliance/brand-validation'
import type { BrandCheckFailure, BrandCheckResult } from '../compliance/brand-verdict'
import { briefAsText } from '../compliance/brief-text'
import type { CheckVerdict } from '../guarantee/gate'
import type { VideoIdea } from '../scripts/video-idea'

/** Where a brief stands, from a reviewer's point of view. */
export const REVIEW_STATES = ['unvalidated', 'stale', 'needs-review', 'settled'] as const

export type ReviewState = (typeof REVIEW_STATES)[number]

export interface BriefReviewState {
  /** The id the snapshot mints for the same brief, so a list matches a page. */
  readonly briefId: string
  readonly title: string
  /**
   * The brief **exactly as the assessor read it**, one labelled passage per
   * line.
   *
   * Not a prettier rendering of the brief, and that is the point: every quote
   * in `result.assessment` is copied from this text, so a reviewer checking a
   * quote is checking it against the bytes that were sent rather than against a
   * second presentation of the same data that might differ in a detail.
   */
  readonly briefText: string
  readonly state: ReviewState
  readonly revision: BrandRevision
  readonly verdict: CheckVerdict
  /** Every reason the verdict is not `passed`. Empty exactly when it is. */
  readonly failures: readonly BrandCheckFailure[]
  /** One line in a reviewer's words, or null when there is nothing to say. */
  readonly reason: string | null
  /** What moved since the assessment. Empty unless `state` is `stale`. */
  readonly staleness: readonly StalenessReason[]
  /** The decision in force at this exact revision, or null. */
  readonly review: BrandReviewRecord | null
  /** The verdict's own detail, for a surface showing the quotes. */
  readonly result: BrandCheckResult | null
}

export interface ReviewStateRequest {
  readonly reportId: string
  readonly ideas: readonly VideoIdea[]
  readonly requirements: BrandRequirements
  readonly stored: readonly StoredBrandAssessment[]
  readonly reviews: readonly BrandReviewRecord[]
  /** The rehydrated verdicts, keyed by brief identity. */
  readonly results: ReadonlyMap<VideoIdea, BrandCheckResult>
}

/** The sentence for each staleness reason, in the client's terms. */
const STALENESS_NOTE: Readonly<Record<StalenessReason, string>> = {
  'brief-edited': 'the brief changed after it was checked',
  'brand-profile-changed': 'your stated method or boundaries changed after it was checked',
  'policy-changed': 'our brand checks changed after this was checked',
}

const DECISION_LABEL: Readonly<Record<BrandReviewRecord['decision'], string>> = {
  approved: 'Accepted by a person',
  rejected: 'Rejected by a person',
  'revision-requested': 'A rewrite was asked for',
}

export function reviewStates(request: ReviewStateRequest): readonly BriefReviewState[] {
  const { reportId, ideas, requirements, stored, reviews, results } = request

  return ideas.map((idea, index) => {
    const revision = revisionFor(idea, requirements)
    const result = results.get(idea) ?? null
    const review = reviewInForce(reviews, revision)
    const staleness = stalenessFor(result, stored, revision)

    return {
      // The same convention the report snapshot uses, so a line in the review
      // panel matches a brief on the page without a second scheme.
      briefId: idea.handoff?.briefId ?? `${reportId}:${index}`,
      title: idea.title,
      briefText: briefAsText(idea),
      state: stateOf({ result, staleness, review }),
      revision,
      verdict: result?.verdict ?? 'not-checked',
      failures: result?.failures ?? [],
      reason: reasonFor({ result, staleness, review }),
      staleness,
      review,
      result,
    }
  })
}

/**
 * What moved, for a brief with no current assessment.
 *
 * Empty for a brief that *has* one — a current assessment is not stale by
 * definition, and asking the question would invite an answer.
 */
function stalenessFor(
  result: BrandCheckResult | null,
  stored: readonly StoredBrandAssessment[],
  revision: BrandRevision,
): readonly StalenessReason[] {
  if (result !== null) return []

  // Records for this brief's exact text. Any of them is stale for the same
  // combination of reasons, because they share this brief revision and differ
  // only in the other two legs — so the first is as good as any, and one list
  // is what a reviewer can actually read.
  const previous = stored.find((record) => record.briefRevision === revision.briefRevision)

  return previous === undefined ? [] : stalenessOf(previous, revision)
}

interface StateInput {
  readonly result: BrandCheckResult | null
  readonly staleness: readonly StalenessReason[]
  readonly review: BrandReviewRecord | null
}

function stateOf({ result, staleness, review }: StateInput): ReviewState {
  if (result === null) return staleness.length > 0 ? 'stale' : 'unvalidated'
  if (!result.needsHumanReview) return 'settled'

  // A decision at this exact revision settles the brief for the reviewer's
  // purposes. It does not settle the verdict, which is a different question
  // held in a different field.
  return review === null ? 'needs-review' : 'settled'
}

function reasonFor({ result, staleness, review }: StateInput): string | null {
  if (result === null) {
    if (staleness.length === 0) return 'This brief has not been brand-checked yet.'
    return `This needs checking again: ${joinWords(staleness.map((why) => STALENESS_NOTE[why]))}.`
  }

  if (!result.needsHumanReview) return null
  if (review !== null) return `${DECISION_LABEL[review.decision]}: ${review.rationale}`

  // The checker's own sentence, not reworded here. It *is* the reason, and a
  // second phrasing of it would be a second opinion wearing the same label.
  return result.summary
}

/** "a", "a and b", "a, b and c". */
function joinWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? ''
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

/** The briefs a person still has to decide about. */
export function awaitingReview(states: readonly BriefReviewState[]): readonly BriefReviewState[] {
  return states.filter((state) => state.state === 'needs-review')
}

/** The briefs that need a paid validation before anybody can decide. */
export function awaitingValidation(
  states: readonly BriefReviewState[],
): readonly BriefReviewState[] {
  return states.filter((state) => state.state === 'unvalidated' || state.state === 'stale')
}
