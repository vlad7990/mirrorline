/**
 * The wire between the script agents and the guarantee gate.
 *
 * This file used to assert something uncomfortable and true: **no brief the
 * pipeline could produce passed the gate**, because seven of master §7.1's
 * eleven components had no field on `VideoIdea` to live in. It was written to
 * fail "the day somebody adds the last missing field — which is the day the
 * $79 report becomes deliverable and somebody should be told."
 *
 * That day arrived. `brief-fields.ts` added the seven, and the blocks below
 * were rewritten rather than deleted, because the distinction they drew is
 * still the one that matters:
 *
 * - **A brief carrying only the original four** is still refused, with
 *   `brief-incomplete` named as the reason. Every brief in the database and
 *   every brief the live agent writes is in this state.
 * - **A brief carrying all eleven** passes — and `isComplete` is no longer
 *   overridden anywhere to show it.
 *
 * **What a green suite here still does not establish.** These are unit tests
 * over an adapter. They prove the gate can pass a complete brief; they prove
 * nothing about whether the live script agent produces one, because
 * `first-videos.ts` does not yet ask it to. That step is D134-gated and needs
 * an owner-run eval. A reader concluding from this file that the $79 report is
 * deliverable would be making exactly the mistake the original comment warned
 * about, one layer further along.
 */

import { describe, expect, it } from 'vitest'

import type { OriginalityVerdict } from '../originality/gate'
import { BRIEF_COMPONENTS, type BriefComponent } from '../scripts/brief-contract'
import { UNWRITTEN_BRIEF_COMPONENTS } from '../scripts/brief-fields'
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

/**
 * A brief carrying only the four components that existed before
 * `brief-fields.ts`. The seven others are null, so this is the "incomplete"
 * case the gate must keep refusing; `completeIdea` below is the passing one.
 */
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
    ...UNWRITTEN_BRIEF_COMPONENTS,
    ...overrides,
  }
}

/**
 * A brief carrying **all eleven** §7.1 components.
 *
 * This is the builder that could not be written before `brief-fields.ts`: the
 * seven components had no field, so the only way to see the gate pass was to
 * override `isComplete` by hand. Nothing is overridden here — every component
 * is a real value on a real field, and `briefCompleteness` reads them.
 */
function completeIdea(overrides: Partial<VideoIdea> = {}): VideoIdea {
  return {
    ...idea(),
    objective: {
      goal: 'Book more recall-problem owners into a first session.',
      audience: 'Owners whose dog ignores them off-lead at the park.',
    },
    evidence: [
      {
        sourceRef: 'https://example.com/a-real-post',
        relevance: 'A force-free trainer in a comparable city runs this format weekly.',
        classification: 'post_observation',
        limitations: 'One account over four weeks. Not a sample of the niche.',
      },
    ],
    creativeDirection: {
      targetSeconds: 32,
      pacing: 'One idea per beat, no filler between cuts.',
      captionStyle: 'Burned-in, two lines maximum, high contrast.',
      brandTone: 'Calm and instructional. No hype.',
      bRoll: null,
    },
    clientFacts: {
      factRefs: ['We train force-free in Austin.'],
      cta: 'Ask about a first session.',
    },
    restrictions: {
      avoid: ['prong collars', 'dominance framing'],
      consent: 'Client films their own dogs and clients who have agreed.',
      aiDisclosure: 'No AI scenes in this brief.',
    },
    validation: {
      completeness: 'passed',
      originality: 'passed',
      fact: 'passed',
      brand: 'passed',
      withheldReasons: [],
    },
    handoff: { briefId: 'report-1:0', version: 1, approvalRef: null },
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

describe('a brief carrying only the original four components', () => {
  /**
   * The seven §7.1 components an idea written before `brief-fields.ts` has no
   * value for.
   *
   * They now have *fields*; this builder leaves them null, which is the state
   * of every brief already in the database and of every brief the live agent
   * writes until `first-videos.ts` asks for them. Written out rather than
   * counted so a change to the list has to be deliberate.
   */
  const UNFILLED: readonly BriefComponent[] = [
    'objective',
    'evidence',
    'creative-direction',
    'client-facts',
    'restrictions',
    'validation',
    'handoff',
  ]

  it('reports exactly those seven as absent', () => {
    expect(missingComponents(idea())).toEqual(UNFILLED)
  })

  it('carries the other four, so this is unfilled rather than unsupported', () => {
    const covered = BRIEF_COMPONENTS.filter((component) => !UNFILLED.includes(component))

    expect(covered).toEqual(['identity', 'hook', 'four-beats', 'shot-list'])
  })

  it('fails closed, and names incompleteness as the reason', () => {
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

describe('what passes now the schema carries all eleven', () => {
  /**
   * A genuinely complete brief, through the real adapter.
   *
   * **`isComplete` is no longer overridden.** This block used to force it to
   * `true` because the schema could not express seven of the components, and
   * the comment here said so: "a test granting a future schema's output, not a
   * bypass". That future is now, so the flag comes from `briefCompleteness`
   * reading real fields on `completeIdea`.
   *
   * `fact` and `brand` are still supplied, and that is not a bypass either:
   * `BriefGateInput.verdicts` exists precisely because those two checks are
   * the caller's to run, and neither has a producer in the pipeline yet. The
   * adapter defaults them to `not-checked`, so a caller that supplies nothing
   * gets a refusal — which the block below also asserts.
   */
  function complete(overrides: Partial<BriefGateInput> = {}): GateBrief {
    return gateBriefFor({
      ...input({ idea: completeIdea(), ...overrides }),
      verdicts: { fact: 'passed', brand: 'passed' },
    })
  }

  it('reports no missing components at all', () => {
    expect(missingComponents(completeIdea())).toEqual([])
  })

  it('derives isComplete from the fields, with nothing overridden', () => {
    expect(complete().isComplete).toBe(true)
  })

  it('still refuses a complete brief whose fact and brand checks never ran', () => {
    // The one that matters most. A brief can carry all eleven components and
    // still be unqualified, because `not-checked` is not a pass (D126). If
    // this ever goes green, completeness has started standing in for
    // validation.
    const unchecked = gateBriefFor(input({ idea: completeIdea() }))
    const outcome = checkGuarantee([unchecked])

    expect(unchecked.isComplete).toBe(true)
    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.briefs[0]?.failures).toContain('fact-check-not-run')
    expect(outcome.briefs[0]?.failures).toContain('brand-check-not-run')
  })

  it('passes three complete briefs of three distinct formats', () => {
    // The whole point of the $79 report, asserted end to end through the real
    // adapter: three distinct formats, each a brief carrying all eleven
    // components, and the guarantee holds with no refund owed.
    const outcome = checkGuarantee([
      complete({ briefId: 'a', idea: completeIdea({ formatName: 'The correction' }) }),
      complete({ briefId: 'b', idea: completeIdea({ formatName: 'The myth' }) }),
      complete({ briefId: 'c', idea: completeIdea({ formatName: 'The walkthrough' }) }),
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
      complete({ briefId: 'a', idea: completeIdea({ formatName: 'The correction' }) }),
      complete({ briefId: 'b', idea: completeIdea({ formatName: 'The correction, on camera' }) }),
      complete({ briefId: 'c', idea: completeIdea({ formatName: 'The correction, outdoors' }) }),
    ])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.qualifyingFormatCount).toBe(1)
  })

  it('still refuses a complete brief whose evidence is guidance only', () => {
    // Completeness is not the only rule, and satisfying it must not lift the
    // rest. Master §6.3: an industry guide is an opinion, not evidence that a
    // format is working.
    const guidanceOnly: GateBrief = {
      ...complete(),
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
