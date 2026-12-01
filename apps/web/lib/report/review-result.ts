/**
 * What a review action answered, and how to read the database's reply.
 *
 * Split out of `review-actions.ts` for two reasons, one of them a build error
 * rather than a preference:
 *
 * - A `'use server'` module may export **only async functions**, so a
 *   synchronous reply reader cannot live beside the action that calls it.
 * - A `'use client'` panel needs the result *type*, and `server-only.test.ts`
 *   walks the real import graph — so a type living beside a server action would
 *   drag that action's whole chain into the sweep.
 *
 * `approve-reply.ts` exists for exactly this and says so. This file imports one
 * type and nothing else.
 *
 * **`refused` is its own outcome, separate from `error`.** A spend cap, a blank
 * rationale, or a brief that changed while somebody had it open are *working
 * controls* rather than faults — `18 §6`'s rule, and the reason `jobs` records
 * a refusal as a completed job. Painting a working control red teaches the
 * reader to distrust it.
 */

import { REVIEW_DECISIONS, type ReviewDecision } from '../compliance/brand-review'

export type ReviewActionResult =
  | { readonly status: 'done'; readonly message: string }
  | { readonly status: 'refused'; readonly message: string }
  | { readonly status: 'error'; readonly message: string }

/** Ours, and said as ours. Never "your report is broken". */
export const REVIEW_ERROR_MESSAGE = 'Something went wrong at our end. Nothing was changed.'

/**
 * Deliberately the same sentence for "no such report" and "not your report".
 *
 * Telling the two apart would confirm that another workspace's report exists,
 * which is the rule the report route already follows with its 404.
 */
export const REPORT_NOT_FOUND_MESSAGE = 'That report could not be found.'

/** The sentence `record_brand_review` returns too, so the two cannot drift. */
export const RATIONALE_REQUIRED_MESSAGE = 'A review needs a reason. Say why, in your own words.'

/** Not a decision we record. Same wording as the function's refusal. */
export const UNKNOWN_DECISION_MESSAGE = 'That is not a decision we record.'

const DONE_MESSAGE: Readonly<Record<ReviewDecision, string>> = {
  approved: 'Recorded: you accepted this brief.',
  rejected: 'Recorded: you rejected this brief.',
  'revision-requested': 'Recorded: you asked for a rewrite.',
}

/**
 * Read what `record_brand_review` answered. jsonb, so parsed and never cast.
 *
 * `ok: false` carries the function's own sentence and is returned verbatim —
 * the refusals it writes are the ones a reviewer needs to read ("that brief has
 * changed since you opened it"), and a second phrasing here would be a second
 * opinion wearing the same label.
 *
 * Anything unrecognisable is an `error`, not a `refused`. A reply we cannot
 * read is our problem, and reporting it as a refusal would tell a reviewer a
 * control stopped them when in fact nothing is known.
 */
export function readReviewReply(value: unknown): ReviewActionResult {
  // `Array.isArray` is not belt-and-braces. `typeof [] === 'object'` and an
  // empty array has no `ok`, so without this line a jsonb array would read as a
  // *refusal* — inventing a control that stopped somebody when in fact the
  // reply was unintelligible. Caught by `review-result.test.ts`.
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { status: 'error', message: REVIEW_ERROR_MESSAGE }
  }

  const reply = value as Record<string, unknown>
  const reason = typeof reply.reason === 'string' ? reply.reason : null

  if (reply.ok !== true) {
    return { status: 'refused', message: reason ?? REVIEW_ERROR_MESSAGE }
  }

  const decision = REVIEW_DECISIONS.find((allowed) => allowed === reply.decision)
  if (decision === undefined) return { status: 'error', message: REVIEW_ERROR_MESSAGE }

  return { status: 'done', message: DONE_MESSAGE[decision] }
}
