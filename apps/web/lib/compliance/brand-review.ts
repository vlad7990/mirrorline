/**
 * A person's decision about one validated brief — the vocabulary and the
 * matching rule, with no database in them (D168).
 *
 * Split from `brand-store.ts` so three different kinds of module can share it
 * without dragging a Supabase client along: the store that reads the rows, the
 * pure review-state assembly, and the `'use client'` panel that renders the
 * result. `brand-store.ts` is `server-only`; this is not, and it imports
 * nothing but a type.
 *
 * The immediate reason is a build error worth recording: a `'use server'`
 * module may export **only async functions**, so the reply reader and the
 * shared vocabulary cannot live beside the action that uses them.
 * `approve-reply.ts` exists for the same reason and says so.
 *
 * **The three decisions mirror `brand_reviews.decision`'s check constraint.**
 * The database is the authority; this list exists so a caller cannot send a
 * fourth word and discover it at runtime, and `brand-validation.test.ts` reads
 * the migration to assert the two agree.
 */

import type { BrandRevision } from './brand-validation'

/** What `record_brand_review` will accept. The check constraint, in types. */
export const REVIEW_DECISIONS = ['approved', 'rejected', 'revision-requested'] as const

export type ReviewDecision = (typeof REVIEW_DECISIONS)[number]

export interface BrandReviewRecord extends BrandRevision {
  readonly decision: ReviewDecision
  /**
   * Why, in the reviewer's own words. Never empty — the column refuses blank.
   *
   * It is the whole value of a human review: a decision with no rationale is a
   * timestamp, and an auditor reading it a month later learns nothing a boolean
   * would not have told them.
   */
  readonly rationale: string
  /** Null when the account that decided has since been deleted. */
  readonly reviewedBy: string | null
  /** As stored. Formatting a date is the renderer's job. */
  readonly reviewedAt: string
}

/**
 * The decision in force for one revision, or null.
 *
 * Matched on the **whole revision**, never on the brief alone. A decision made
 * about a brief as it was before an edit is not a decision about the brief as it
 * is now, and `brand_reviews_needs_its_validation` already refuses to let one
 * survive the other. This is that rule on the read side, so a surface cannot
 * display a decision the database would not have kept.
 *
 * Expects `reviews` newest-first, which is how `readBrandReviews` orders them:
 * the table is append-only, so the first match is the current one.
 */
export function reviewInForce(
  reviews: readonly BrandReviewRecord[],
  revision: BrandRevision,
): BrandReviewRecord | null {
  return (
    reviews.find(
      (review) =>
        review.briefRevision === revision.briefRevision &&
        review.brandRevision === revision.brandRevision &&
        review.policyVersion === revision.policyVersion,
    ) ?? null
  )
}
