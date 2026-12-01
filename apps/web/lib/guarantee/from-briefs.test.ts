/**
 * The wire between the script agents and the guarantee gate.
 *
 * The block that matters most is `the schema blocks the guarantee`. It asserts
 * something uncomfortable and currently true: **no brief the pipeline can
 * produce passes the gate**, because seven of master §7.1's eleven components
 * have no field on `VideoIdea` to live in.
 *
 * That is a fact about the schema rather than about any brief, and until now
 * it was recorded only in a comment on `briefCompleteness`. Asserting it does
 * two things a comment cannot. It fails the day somebody adds the last missing
 * field — which is the day the $79 report becomes deliverable and somebody
 * should be told. And it stops a future reader concluding from a green suite
 * that the guarantee works end to end. It does not. It is failing closed,
 * correctly, for a reason nobody has fixed yet.
 */

import { describe, expect, it } from 'vitest'

import type { OriginalityVerdict } from '../originality/gate'
import { BRIEF_COMPONENTS, type BriefComponent } from '../scripts/brief-contract'
import type { VideoIdea } from '../scripts/video-idea'
import {
  checkGuaranteeForBriefs,
  gateBriefFor,
  missingComponents,
  originalityVerdictOf,
  type BriefGateInput,
} from './from-briefs'
import { checkGuarantee, type BriefEvidence, type GateBrief } from './gate'

/** A verdict shaped like the real one, with only `outcome` load-bearing. */
function verdict(outcome: OriginalityVerdict['outcome']): OriginalityVerdict {
  return {
    outcome,
    similarity: 0,
    limit: 0.5,
    longestPhrase: { phrase: '', words: 0 },
    phraseWordLimit: 7,
    copiedSentences: [],
    reasons: [],
    attempt: 1,
    isTerminal: false,
    comparedAgainst: [],
    notComparedAgainst: [],
  }
}

/** The best brief the current schema can express. Four of eleven components. */
function idea(overrides: Partial<VideoIdea> = {}): VideoIdea {
  return {
    title: 'The recall correction',
    formatName: 'The correction',
    hook: 'Your dog ignores you at the park. Here is why.',
    beats: [
      { label: 'Hook', text: 'Your dog ignores you at the park.' },
      { label: 'Setup', text: 'Most owners repeat the cue, louder.' },
      { label: 'Payoff', text: 'Reward the turn, not the arrival.' },
      { label: 'Call to action', text: 'Try it on one walk this week.' },
    ],
    footage: ['Wide shot at the park', 'Close on the lead'],
    fact: 'We train force-free in Austin.',
    originality: verdict('passed'),
    ...overrides,
  }
}

/** One observation carrying both halves the gate requires. */
function observation(): BriefEvidence {
  return {
    evidenceId: 'ev-1',
    sourceRef: 'https://example.com/a-real-post',
    classification: 'post_observation',
    relevance: 'A force-free trainer in a comparable city runs this format weekly.',
  }
}

function input(overrides: Partial<BriefGateInput> = {}): BriefGateInput {
  return {
    briefId: 'brief-1',
    idea: idea(),
    evidence: [observation()],
    profileFit: 'Force-free dog training, Austin.',
    ...overrides,
  }
}

describe('originalityVerdictOf', () => {
  it('reads an absent verdict as not-checked, never as a pass', () => {
    // D126: an unrun check is not a clean one, and the gate keeps a separate
    // code for it so a broken checker stays distinguishable from a bad brief.
    expect(originalityVerdictOf(null)).toBe('not-checked')
  })

  it('passes only an approvable verdict', () => {
    expect(originalityVerdictOf(verdict('passed'))).toBe('passed')
  })

  it('fails a rewritten or a blocked verdict', () => {
    // Deferring to `isApprovable` keeps one definition of approvable. Both
    // non-passing outcomes fail, and there is no third answer.
    expect(originalityVerdictOf(verdict('rewritten'))).toBe('failed')
    expect(originalityVerdictOf(verdict('blocked'))).toBe('failed')
  })
})

describe('gateBriefFor', () => {
  it('carries the idea’s own fields across unchanged', () => {
    const brief = gateBriefFor(input())

    expect(brief.briefId).toBe('brief-1')
    expect(brief.formatName).toBe('The correction')
    expect(brief.profileFit).toBe('Force-free dog training, Austin.')
    expect(brief.evidence).toHaveLength(1)
  })

  it('leaves the fact and brand checks unrun unless the caller states them', () => {
    // Neither check exists in the pipeline. Defaulting either to `passed`
    // would make the gate easiest to clear exactly when the checking
    // machinery is missing, which is the failure it was built against.
    const brief = gateBriefFor(input())

    expect(brief.fact).toBe('not-checked')
    expect(brief.brand).toBe('not-checked')
  })

  it('takes the caller’s verdicts when it has them', () => {
    const brief = gateBriefFor(input({ verdicts: { fact: 'passed', brand: 'failed' } }))

    expect(brief.fact).toBe('passed')
    expect(brief.brand).toBe('failed')
  })

  it('never invents evidence for a brief that has none', () => {
    // The report has sources; the brief does not, and the link between them is
    // the missing `evidence` component. Borrowing report-level sources would
    // make every brief look supported while proving nothing about this format,
    // so an empty list stays empty and the gate says `evidence-missing`.
    const brief = gateBriefFor(input({ evidence: [] }))

    expect(brief.evidence).toEqual([])
    expect(checkGuarantee([brief]).briefs[0]?.failures).toContain('evidence-missing')
  })
})

describe('the schema blocks the guarantee', () => {
  /**
   * The seven §7.1 components with no field on `VideoIdea`.
   *
   * Written out rather than counted, so changing the list has to be
   * deliberate. When one gains a field this test fails and names it — which is
   * the notification we want, because the last one to go is what makes the
   * report deliverable.
   */
  const UNSUPPORTED: readonly BriefComponent[] = [
    'objective',
    'evidence',
    'creative-direction',
    'client-facts',
    'restrictions',
    'validation',
    'handoff',
  ]

  it('cannot express seven of the eleven components', () => {
    expect(missingComponents(idea())).toEqual(UNSUPPORTED)
  })

  it('expresses the other four, so this is a gap rather than a blank schema', () => {
    const covered = BRIEF_COMPONENTS.filter((component) => !UNSUPPORTED.includes(component))

    expect(covered).toEqual(['identity', 'hook', 'four-beats', 'shot-list'])
  })

  it('fails closed on a perfect brief, and names incompleteness as the reason', () => {
    // Everything the schema *can* carry is present: a full four-beat arc in
    // order, a hook, a shot list, a real observation with its relevance
    // stated, a profile fit, and a passing originality verdict. It still does
    // not qualify, and that is correct.
    const outcome = checkGuaranteeForBriefs([input()])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.briefs[0]?.qualifies).toBe(false)
    expect(outcome.briefs[0]?.failures).toContain('brief-incomplete')
  })

  it('fails closed on three perfect briefs of three distinct formats', () => {
    // Three distinct formats is the whole guarantee. The gate still refuses,
    // because the count it needs is of *qualifying* briefs and none qualifies.
    const outcome = checkGuaranteeForBriefs([
      input({ briefId: 'a', idea: idea({ formatName: 'The correction' }) }),
      input({ briefId: 'b', idea: idea({ formatName: 'The myth' }) }),
      input({ briefId: 'c', idea: idea({ formatName: 'The walkthrough' }) }),
    ])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.qualifyingFormatCount).toBe(0)
  })

  it('records the refund intent that failing closed owes', () => {
    // Intent, not a refund. Nothing here moves money or calls a payment API;
    // it records that the obligation exists, per master §9.1.
    expect(checkGuaranteeForBriefs([input()]).refundIntent).toBe(true)
  })

  it('reports no qualifying formats for an empty report', () => {
    const outcome = checkGuaranteeForBriefs([])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.qualifyingFormatCount).toBe(0)
    expect(outcome.refundIntent).toBe(true)
  })
})

describe('what passes once the schema catches up', () => {
  /**
   * The gate's own behaviour, reached through the adapter and then with the
   * one blocker the schema imposes lifted.
   *
   * Without this the suite would only ever show the gate refusing, and a gate
   * that refuses everything is indistinguishable from a gate that is broken.
   * `isComplete` is overridden here and nowhere in `src` — there is no
   * override in the adapter, and this is a test granting a future schema's
   * output, not a bypass.
   */
  function asIfComplete(overrides: Partial<BriefGateInput> = {}): GateBrief {
    return {
      ...gateBriefFor(input(overrides)),
      isComplete: true,
      fact: 'passed',
      brand: 'passed',
    }
  }

  it('passes three complete briefs of three distinct formats', () => {
    const outcome = checkGuarantee([
      asIfComplete({ briefId: 'a', idea: idea({ formatName: 'The correction' }) }),
      asIfComplete({ briefId: 'b', idea: idea({ formatName: 'The myth' }) }),
      asIfComplete({ briefId: 'c', idea: idea({ formatName: 'The walkthrough' }) }),
    ])

    expect(outcome.guaranteePassed).toBe(true)
    expect(outcome.qualifyingFormatCount).toBe(3)
    expect(outcome.refundIntent).toBe(false)
  })

  it('still refuses three briefs that are one format renamed', () => {
    // The containment rule. Three openings on one pattern is one format, and
    // counting it as three would be the easiest way to clear the guarantee
    // without doing the work.
    const outcome = checkGuarantee([
      asIfComplete({ briefId: 'a', idea: idea({ formatName: 'The correction' }) }),
      asIfComplete({ briefId: 'b', idea: idea({ formatName: 'The correction, on camera' }) }),
      asIfComplete({ briefId: 'c', idea: idea({ formatName: 'The correction, outdoors' }) }),
    ])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.qualifyingFormatCount).toBe(1)
  })

  it('still refuses a complete brief whose evidence is guidance only', () => {
    // Completeness is not the only rule, and lifting it must not lift the
    // rest. Master §6.3: an industry guide is an opinion, not evidence that a
    // format is working.
    const guidanceOnly: GateBrief = {
      ...asIfComplete(),
      evidence: [
        {
          evidenceId: 'ev-2',
          sourceRef: 'https://example.com/an-agency-guide',
          classification: 'industry_guidance',
          relevance: 'A published guide recommends this structure.',
        },
      ],
    }

    const outcome = checkGuarantee([guidanceOnly])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.briefs[0]?.failures).toContain('evidence-guidance-only')
  })
})
