/**
 * The pre-sale record, and the one contradiction it is built to catch.
 *
 * Most of these assertions are about completeness, and they are cheap. The
 * block that matters is `a verdict may not contradict its own checks`:
 * marking an account *qualified* over a check that said otherwise is the
 * failure a revenue target creates pressure for, and the one a human reviewer
 * skimming a column of outcomes would never spot.
 *
 * The other thing worth stating is what this suite deliberately does **not**
 * assert: that a qualified account will deliver. §9.1 forbids promising that,
 * so `mayAcceptPayment` is tested as licensing a sale and nothing more, and
 * the guarantee gate is left entirely alone by this module.
 */

import { describe, expect, it } from 'vitest'

import {
  QUALIFICATION_CHECKS,
  mayAcceptPayment,
  reviewQualification,
  suggestedOutcome,
  type CheckFinding,
  type QualificationCheck,
  type QualificationRecord,
} from './qualification'

/** Every check at one finding, as a starting point to vary from. */
function allFindings(finding: CheckFinding): Record<QualificationCheck, CheckFinding> {
  return {
    'permitted-examples': finding,
    'observation-provenance': finding,
    'sufficient-business-facts': finding,
    'path-to-three-formats': finding,
  }
}

/** A complete, internally consistent pass. Synthetic throughout. */
function record(overrides: Partial<QualificationRecord> = {}): QualificationRecord {
  return {
    operator: 'vlad',
    checkedAt: '2026-11-30T19:05:00Z',
    outcome: 'qualified',
    findings: allFindings('met'),
    reason: 'Four linkable posts in the niche, dated, and the profile names three services.',
    evidenceRefs: ['teaser-obs-1', 'teaser-obs-2', 'profile-fact-3'],
    ...overrides,
  }
}

describe('a complete record', () => {
  it('is accepted, and licenses a sale', () => {
    const review = reviewQualification(record())

    expect(review.status).toBe('ok')
    expect(mayAcceptPayment(record())).toBe(true)
  })

  it('covers the four checks §9.1 names and no others', () => {
    // The list is the contract with the operator's form. Adding a fifth check
    // silently would leave every stored record missing a finding.
    expect(QUALIFICATION_CHECKS).toEqual([
      'permitted-examples',
      'observation-provenance',
      'sufficient-business-facts',
      'path-to-three-formats',
    ])
  })
})

describe('an incomplete record is not a record', () => {
  it('rejects a decision nobody signed', () => {
    const review = reviewQualification(record({ operator: '  ' }))

    expect(review.status).toBe('rejected')
    expect(review.status === 'rejected' && review.failures).toContain('operator-missing')
  })

  it('rejects a missing time', () => {
    const review = reviewQualification(record({ checkedAt: '' }))

    expect(review.status === 'rejected' && review.failures).toContain('checked-at-missing')
  })

  it('rejects a time nothing can order', () => {
    // "last Tuesday" is a note, not a timestamp. An audit needs to place this
    // record against the sale and against the delivery.
    const review = reviewQualification(record({ checkedAt: 'last Tuesday' }))

    expect(review.status === 'rejected' && review.failures).toContain('checked-at-unparseable')
  })

  it('rejects a pass with no reason, not only a refusal with none', () => {
    // The reason on a pass is the one somebody will want later, when the
    // report failed and the question is why we sold it.
    const review = reviewQualification(record({ reason: '' }))

    expect(review.status === 'rejected' && review.failures).toContain('reason-missing')
  })

  it('rejects a pass that points at no evidence', () => {
    const review = reviewQualification(record({ evidenceRefs: [] }))

    expect(review.status === 'rejected' && review.failures).toContain('evidence-refs-missing')
  })

  it('allows a decline to point at no evidence, because that is the case', () => {
    // Declining for want of evidence is exactly the situation with none to
    // cite. Demanding a reference here would push an operator to invent one.
    const review = reviewQualification(
      record({
        outcome: 'declined',
        findings: { ...allFindings('met'), 'permitted-examples': 'unmet' },
        evidenceRefs: [],
        reason: 'Nothing public in this niche we are permitted to use.',
      }),
    )

    expect(review.status).toBe('ok')
  })

  it('rejects a record missing a finding entirely', () => {
    const partial = { ...allFindings('met') } as Record<QualificationCheck, CheckFinding>
    delete (partial as Partial<Record<QualificationCheck, CheckFinding>>)['path-to-three-formats']

    const review = reviewQualification(record({ findings: partial }))

    expect(review.status === 'rejected' && review.failures).toContain('finding-missing')
  })

  it('reports every objection at once, not just the first', () => {
    // An operator fixing one field at a time through four rejections is an
    // operator who starts filling the form in to make it stop.
    const review = reviewQualification(
      record({ operator: '', reason: '', checkedAt: '', evidenceRefs: [] }),
    )

    expect(review.status === 'rejected' && review.failures.length).toBeGreaterThan(3)
  })
})

describe('a verdict may not contradict its own checks', () => {
  it('refuses a pass recorded over a failing check', () => {
    // The control this module exists for.
    const review = reviewQualification(
      record({ findings: { ...allFindings('met'), 'path-to-three-formats': 'unmet' } }),
    )

    expect(review.status).toBe('rejected')
    expect(review.status === 'rejected' && review.failures).toContain('qualified-over-unmet-check')
  })

  it('refuses a pass recorded over an unanswered check', () => {
    // `unknown` is not a pass. A check nobody ran is the reason
    // *clarification needed* exists as an outcome.
    const review = reviewQualification(
      record({ findings: { ...allFindings('met'), 'permitted-examples': 'unknown' } }),
    )

    expect(review.status === 'rejected' && review.failures).toContain(
      'qualified-over-unknown-check',
    )
  })

  it('will not license a sale on a contradicted pass', () => {
    // The assertion connecting the control to the money. A rejected record
    // cannot authorise an order however it is labelled.
    const contradicted = record({
      findings: { ...allFindings('met'), 'sufficient-business-facts': 'unmet' },
    })

    expect(mayAcceptPayment(contradicted)).toBe(false)
  })

  it('flags a decline where every check was met', () => {
    // Not forbidden — an operator may have a reason the four checks miss —
    // but surprising enough that it has to be deliberate.
    const review = reviewQualification(
      record({ outcome: 'declined', reason: 'Owner asked us not to take this one.' }),
    )

    expect(review.status === 'rejected' && review.failures).toContain(
      'declined-with-no-unmet-check',
    )
  })

  it('accepts clarification-needed over an unanswered check', () => {
    const review = reviewQualification(
      record({
        outcome: 'clarification-needed',
        findings: { ...allFindings('met'), 'observation-provenance': 'unknown' },
        reason: 'Two of the four posts have no visible date; asking the client.',
      }),
    )

    expect(review.status).toBe('ok')
  })
})

describe('mayAcceptPayment', () => {
  it('licenses a sale only on a qualified record', () => {
    expect(mayAcceptPayment(record({ outcome: 'qualified' }))).toBe(true)

    const needsClarity = record({
      outcome: 'clarification-needed',
      findings: { ...allFindings('met'), 'permitted-examples': 'unknown' },
    })
    expect(mayAcceptPayment(needsClarity)).toBe(false)
  })

  it('refuses an incomplete record however it is labelled', () => {
    expect(mayAcceptPayment(record({ reason: '' }))).toBe(false)
  })
})

describe('suggestedOutcome', () => {
  /**
   * Advisory only. The operator's verdict is the record — this is what a form
   * can offer as a default, and the review enforces consistency rather than
   * this function's answer.
   */
  it('suggests declining when any check failed', () => {
    expect(suggestedOutcome({ ...allFindings('met'), 'permitted-examples': 'unmet' })).toBe(
      'declined',
    )
  })

  it('suggests clarifying when any check is unanswered and none failed', () => {
    expect(suggestedOutcome({ ...allFindings('met'), 'permitted-examples': 'unknown' })).toBe(
      'clarification-needed',
    )
  })

  it('prefers declining over clarifying when both are present', () => {
    // A failed check is a reason to stop; an unanswered one is a reason to
    // ask. Stopping is the safer default when a record holds both.
    expect(
      suggestedOutcome({
        ...allFindings('met'),
        'permitted-examples': 'unknown',
        'path-to-three-formats': 'unmet',
      }),
    ).toBe('declined')
  })

  it('suggests qualifying only when every check is met', () => {
    expect(suggestedOutcome(allFindings('met'))).toBe('qualified')
  })

  it('agrees with the review on a record the review accepts as qualified', () => {
    // The two must not disagree where it matters: a record the review calls a
    // valid pass is one this would have suggested passing.
    const passing = record()

    expect(reviewQualification(passing).status).toBe('ok')
    expect(suggestedOutcome(passing.findings)).toBe('qualified')
  })
})

describe('what preflight does not promise', () => {
  it('licenses a sale without deciding anything about delivery', () => {
    // §9.1: "Do not guarantee success from preflight alone. The final gate
    // below remains mandatory." This module decides nothing about delivery —
    // a qualified account that fails the pre-send gate owes the guarantee
    // exactly as written.
    expect(mayAcceptPayment(record())).toBe(true)
    expect(Object.keys(record())).not.toContain('guaranteePassed')
  })
})
