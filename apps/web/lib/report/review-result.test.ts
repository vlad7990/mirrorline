/**
 * Reading what the database answered — the boundary where a jsonb reply becomes
 * a sentence somebody acts on.
 *
 * The distinction every test here defends is **refused versus error**, and it is
 * not cosmetic. A refusal is the function's own sentence, shown verbatim,
 * because the refusals it writes are the ones a reviewer needs ("that brief has
 * changed since you opened it"). An error is ours, said as ours. A reply we
 * cannot read must be the second — reporting it as a refusal would tell a
 * reviewer a control stopped them when in fact nothing is known.
 */

import { describe, expect, test } from 'vitest'

import { RATIONALE_REQUIRED_MESSAGE, REVIEW_ERROR_MESSAGE, readReviewReply } from './review-result'

describe('a reply that recorded a decision', () => {
  test('is done, and says which decision', () => {
    for (const [decision, fragment] of [
      ['approved', 'accepted'],
      ['rejected', 'rejected'],
      ['revision-requested', 'rewrite'],
    ] as const) {
      const result = readReviewReply({
        ok: true,
        reason: null,
        decision,
        reviewedAt: '2026-12-01T12:00:00.000Z',
      })

      expect(result.status).toBe('done')
      expect(result.message).toContain(fragment)
    }
  })

  test('an ok reply naming a decision we do not know is an error, not a success', () => {
    // The check constraint would have refused it, so the reply cannot be
    // trusted at all — and reporting "recorded" for a word we cannot map would
    // be a lie with a tick beside it.
    const result = readReviewReply({ ok: true, reason: null, decision: 'escalated' })

    expect(result).toEqual({ status: 'error', message: REVIEW_ERROR_MESSAGE })
  })
})

describe('a reply that refused', () => {
  test('is refused, and carries the function’s own sentence', () => {
    const reason = 'That brief could not be found, or it has changed since you opened it.'

    expect(readReviewReply({ ok: false, reason })).toEqual({ status: 'refused', message: reason })
  })

  test('the blank-rationale refusal is worded the same on both sides', () => {
    // The function returns this sentence and the action pre-empts it with the
    // same constant. Two phrasings of one rule is how a reviewer learns to
    // distrust whichever they saw second.
    expect(readReviewReply({ ok: false, reason: RATIONALE_REQUIRED_MESSAGE })).toEqual({
      status: 'refused',
      message: RATIONALE_REQUIRED_MESSAGE,
    })
  })

  test('a refusal with no sentence falls back to ours rather than to an empty one', () => {
    const result = readReviewReply({ ok: false })

    expect(result.status).toBe('refused')
    expect(result.message).toBe(REVIEW_ERROR_MESSAGE)
  })
})

describe('a reply we cannot read', () => {
  test.each([null, undefined, 'ok', 42, []])('%s is an error, never a refusal', (value) => {
    expect(readReviewReply(value).status).toBe('error')
  })

  test('a missing ok is not treated as success', () => {
    // `ok !== true` rather than `ok === false`, so an absent field fails closed.
    expect(readReviewReply({ reason: 'something' }).status).toBe('refused')
  })
})
