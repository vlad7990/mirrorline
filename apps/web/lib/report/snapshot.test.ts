/**
 * The shared snapshot: delivery-time derivation, then the gate, then a freeze.
 *
 * The three blocks that carry the weight:
 *
 * `a complete brief passes the whole chain` is the one the $79 report depends
 * on. It supplies a brand checker — the only verdict with no producer — and
 * then asserts the guarantee passes and the snapshot is publishable, through
 * the real `buildReportSnapshot` with nothing else overridden.
 *
 * `the brand check has no producer` asserts the opposite for the **default**
 * path, which is what production actually runs today. Both have to be true at
 * once, or the first one is a demo rather than a proof.
 *
 * `nothing synthetic may be published` wires RD-10 to the snapshot, so a
 * fixture artefact blocks delivery even when the guarantee itself is satisfied.
 */

import { describe, expect, it } from 'vitest'

import type { NicheReportFindings } from '../niche-scan/report'
import type { OriginalityVerdict } from '../originality/gate'
import type { BriefEvidenceRef } from '../scripts/brief-fields'
import type { VideoIdea } from '../scripts/video-idea'

import {
  buildReportSnapshot,
  completenessVerdictFor,
  deepFreeze,
  unpublishableReasons,
  type ReportSnapshotInput,
} from './snapshot'

const APPROVED_FACTS = ['We train force-free in Austin', 'Reactive dog intensive, $450']

function passing(): OriginalityVerdict {
  return {
    outcome: 'passed',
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

function evidence(sourceRef = 'https://instagram.com/p/real-post'): BriefEvidenceRef {
  return {
    sourceRef,
    relevance: 'A force-free trainer in a comparable city runs this weekly.',
    classification: 'post_observation',
    limitations: 'One account over four weeks.',
  }
}

/** Everything the agent writes, with `validation` and `handoff` left to us. */
function writtenIdea(overrides: Partial<VideoIdea> = {}): VideoIdea {
  return {
    title: 'The recall correction',
    formatName: 'The correction',
    hook: 'Your dog ignores you at the park.',
    beats: [
      { label: 'Hook', text: 'Your dog ignores you at the park.' },
      { label: 'Setup', text: 'Most owners repeat the cue, louder.' },
      { label: 'Payoff', text: 'Reward the turn, not the arrival.' },
      { label: 'Call to action', text: 'Try it on one walk this week.' },
    ],
    footage: ['Wide at the park'],
    fact: 'We train force-free in Austin',
    originality: passing(),
    objective: { goal: 'Book first sessions', audience: 'Owners off-lead' },
    evidence: [evidence()],
    creativeDirection: {
      targetSeconds: 32,
      pacing: 'One idea per beat.',
      captionStyle: 'Burned in, two lines.',
      brandTone: 'Calm.',
      bRoll: null,
    },
    clientFacts: { factRefs: ['We train force-free in Austin'], cta: 'Ask about a session.' },
    restrictions: { avoid: ['prong collars'], consent: 'Own footage.', aiDisclosure: 'None.' },
    // Both ours, at delivery.
    validation: null,
    handoff: null,
    ...overrides,
  }
}

const FINDINGS: NicheReportFindings = {
  topFormats: [],
  topHooks: [],
  topics: [],
  lengths: [],
  postingPatterns: [],
  examples: [],
  sourcesUsed: [],
  evidenceCaveat: null,
  firstVideos: [],
}

function input(overrides: Partial<ReportSnapshotInput> = {}): ReportSnapshotInput {
  return {
    reportId: 'report-1',
    niche: 'independent dog trainers',
    findings: FINDINGS,
    firstVideos: [writtenIdea()],
    approvedFacts: APPROVED_FACTS,
    profileFitByFormat: { 'The correction': 'Force-free, matches her method.' },
    isSample: false,
    ...overrides,
  }
}

/** Three distinct formats, each a fully written brief. */
function threeFormats(): readonly VideoIdea[] {
  return [
    writtenIdea({ formatName: 'The correction' }),
    writtenIdea({ formatName: 'The myth' }),
    writtenIdea({ formatName: 'The walkthrough' }),
  ]
}

const FIT_FOR_THREE = {
  'The correction': 'Force-free, matches her method.',
  'The myth': 'Answers the question she gets weekly.',
  'The walkthrough': 'Shows the method she actually uses.',
}

describe('the completeness verdict is not circular', () => {
  it('passes when validation is the only thing absent', () => {
    const withHandoff = writtenIdea({ handoff: { briefId: 'r:0', version: 1, approvalRef: null } })

    expect(completenessVerdictFor(withHandoff)).toBe('passed')
  })

  it('fails when something other than validation is absent', () => {
    const withHandoff = writtenIdea({
      handoff: { briefId: 'r:0', version: 1, approvalRef: null },
      objective: null,
    })

    expect(completenessVerdictFor(withHandoff)).toBe('failed')
  })

  it('fails on an idea with no handoff, because handoff is absent too', () => {
    expect(completenessVerdictFor(writtenIdea())).toBe('failed')
  })
})

describe('delivery-time derivation', () => {
  it('mints a handoff naming the report and the position', () => {
    const snapshot = buildReportSnapshot(input({ firstVideos: threeFormats() }))

    expect(snapshot.briefs.map((brief) => brief.briefId)).toEqual([
      'report-1:0',
      'report-1:1',
      'report-1:2',
    ])
  })

  it('leaves the handoff unapproved, so VIDEO cannot act on it', () => {
    const snapshot = buildReportSnapshot(input())

    expect(snapshot.briefs[0]?.idea.handoff?.approvalRef).toBeNull()
    expect(snapshot.briefs[0]?.idea.handoff?.version).toBe(1)
  })

  it('records a validation set the agent never wrote', () => {
    const snapshot = buildReportSnapshot(input())
    const validation = snapshot.briefs[0]?.idea.validation

    expect(validation?.completeness).toBe('passed')
    expect(validation?.originality).toBe('passed')
    expect(validation?.fact).toBe('passed')
  })

  it('reports every component carried once the two derived ones land', () => {
    const snapshot = buildReportSnapshot(input())

    expect(snapshot.briefs[0]?.absent).toEqual([])
    expect(snapshot.briefs[0]?.isComplete).toBe(true)
  })
})

describe('the fact check is re-run against the profile as it is now', () => {
  /** A brief whose claim is a price, which is what the check is strict about. */
  function pricedIdea(): VideoIdea {
    return writtenIdea({
      fact: 'Reactive dog intensive, $450',
      clientFacts: { factRefs: ['Reactive dog intensive, $450'], cta: 'Ask about a session.' },
    })
  }

  it('fails a brief citing a price the client has since changed', () => {
    // The case this exists for: the client corrected their price list, and a
    // brief citing the old one must not keep passing on a verdict earned weeks
    // ago. A price is the right example rather than an incidental one —
    // `factIsGrounded` is strict about every number asserted, which is the half
    // of it that cannot be satisfied by paraphrase.
    const snapshot = buildReportSnapshot(
      input({
        firstVideos: [pricedIdea()],
        approvedFacts: ['Reactive dog intensive, $500'],
      }),
    )

    expect(snapshot.briefs[0]?.idea.validation?.fact).toBe('failed')
    expect(snapshot.guarantee.briefs[0]?.failures).toContain('fact-check-failed')
  })

  it('fails a brief whose fact has left the profile entirely', () => {
    const snapshot = buildReportSnapshot(
      input({ firstVideos: [pricedIdea()], approvedFacts: ['Something else entirely'] }),
    )

    expect(snapshot.briefs[0]?.idea.validation?.fact).toBe('failed')
  })

  it('says which fact went missing rather than only that one did', () => {
    const snapshot = buildReportSnapshot(
      input({ firstVideos: [pricedIdea()], approvedFacts: ['Something else entirely'] }),
    )

    expect(snapshot.briefs[0]?.idea.validation?.withheldReasons[0]).toContain(
      'Reactive dog intensive, $450',
    )
  })

  it('does NOT catch a changed place name, only a changed number', () => {
    // A limitation, asserted so it is known rather than discovered. The claim
    // says Austin and the profile now says Portland, and this still passes:
    // `factIsGrounded` is strict about numbers and uses token coverage for
    // words, so one swapped word out of five clears the bar.
    //
    // That leniency is deliberate — D133 exists because naive containment
    // refused three of a real client's own facts — but it means the
    // delivery-time re-check protects prices and counts, not geography. A
    // client who moved city needs a rescan, not a reread.
    const snapshot = buildReportSnapshot(
      input({ approvedFacts: ['We train force-free in Portland'] }),
    )

    expect(snapshot.briefs[0]?.idea.validation?.fact).toBe('passed')
  })

  it('records nothing withheld when the fact still holds', () => {
    const snapshot = buildReportSnapshot(input())

    expect(snapshot.briefs[0]?.idea.validation?.withheldReasons).toEqual([])
  })
})

describe('the brand check has no producer', () => {
  it('reports not-checked by default', () => {
    expect(buildReportSnapshot(input()).briefs[0]?.idea.validation?.brand).toBe('not-checked')
  })

  it('refuses the guarantee for it, even on an otherwise perfect report', () => {
    // What production runs today. Three complete briefs, three distinct
    // formats, real evidence, a passing fact check — and the gate still
    // refuses, because `not-checked` is not a pass (D126). This is the named
    // remaining blocker for gate E-02, and if it ever goes green by accident
    // this test is what says so.
    const snapshot = buildReportSnapshot(
      input({ firstVideos: threeFormats(), profileFitByFormat: FIT_FOR_THREE }),
    )

    expect(snapshot.guarantee.guaranteePassed).toBe(false)
    expect(snapshot.guarantee.briefs[0]?.failures).toContain('brand-check-not-run')
    expect(snapshot.isPublishable).toBe(false)
  })

  it('does not fail for anything else', () => {
    // The point of the assertion above is that brand is the *only* thing left.
    const snapshot = buildReportSnapshot(
      input({ firstVideos: threeFormats(), profileFitByFormat: FIT_FOR_THREE }),
    )

    expect(snapshot.guarantee.briefs[0]?.failures).toEqual(['brand-check-not-run'])
  })
})

describe('a complete brief passes the whole chain', () => {
  it('passes the guarantee and is publishable once a brand checker exists', () => {
    // The $79 report, end to end, through the real adapter and the real gate.
    // Only the one check with no producer is supplied.
    const snapshot = buildReportSnapshot(
      input({
        firstVideos: threeFormats(),
        profileFitByFormat: FIT_FOR_THREE,
        brandCheck: () => 'passed',
      }),
    )

    expect(snapshot.guarantee.guaranteePassed).toBe(true)
    expect(snapshot.guarantee.qualifyingFormatCount).toBe(3)
    expect(snapshot.guarantee.refundIntent).toBe(false)
    expect(snapshot.isPublishable).toBe(true)
    expect(unpublishableReasons(snapshot)).toEqual([])
  })

  it('still refuses three briefs that are one format renamed', () => {
    const snapshot = buildReportSnapshot(
      input({
        firstVideos: [
          writtenIdea({ formatName: 'The correction' }),
          writtenIdea({ formatName: 'The correction, on camera' }),
          writtenIdea({ formatName: 'The correction, outdoors' }),
        ],
        profileFitByFormat: {
          'The correction': 'Fits.',
          'The correction, on camera': 'Fits.',
          'The correction, outdoors': 'Fits.',
        },
        brandCheck: () => 'passed',
      }),
    )

    expect(snapshot.guarantee.guaranteePassed).toBe(false)
    expect(snapshot.guarantee.qualifyingFormatCount).toBe(1)
  })

  it('refuses a brief whose evidence did not survive grounding', () => {
    const snapshot = buildReportSnapshot(
      input({
        firstVideos: threeFormats().map((idea) => ({ ...idea, evidence: [] })),
        profileFitByFormat: FIT_FOR_THREE,
        brandCheck: () => 'passed',
      }),
    )

    expect(snapshot.guarantee.guaranteePassed).toBe(false)
    expect(snapshot.guarantee.briefs[0]?.failures).toContain('evidence-missing')
  })

  it('does not borrow report sources for a brief with none of its own', () => {
    // The adapter refuses this deliberately. Attaching report-level sources to
    // every brief would make each look evidence-backed while proving nothing
    // about that particular format.
    const snapshot = buildReportSnapshot(
      input({
        firstVideos: [writtenIdea({ evidence: [] })],
        findings: {
          ...FINDINGS,
          sourcesUsed: [
            {
              title: 'A real guide',
              url: 'https://realsite.test/guide',
              domain: 'realsite.test',
              kind: 'guide',
            },
          ],
        },
        brandCheck: () => 'passed',
      }),
    )

    expect(snapshot.guarantee.briefs[0]?.failures).toContain('evidence-missing')
  })
})

describe('nothing synthetic may be published', () => {
  it('blocks a report citing a reserved host, even with the guarantee satisfied', () => {
    const snapshot = buildReportSnapshot(
      input({
        firstVideos: threeFormats().map((idea) => ({
          ...idea,
          evidence: [evidence('https://example.com/post/1')],
        })),
        profileFitByFormat: FIT_FOR_THREE,
        brandCheck: () => 'passed',
      }),
    )

    expect(snapshot.guarantee.guaranteePassed).toBe(true)
    expect(snapshot.synthetic.length).toBeGreaterThan(0)
    expect(snapshot.isPublishable).toBe(false)
  })

  it('names the path, so a blocked report is a bug report rather than a mystery', () => {
    const snapshot = buildReportSnapshot(
      input({
        firstVideos: [{ ...writtenIdea(), evidence: [evidence('https://example.com/post/1')] }],
        brandCheck: () => 'passed',
      }),
    )

    expect(unpublishableReasons(snapshot).some((line) => line.includes('sourceRef'))).toBe(true)
  })

  it('blocks a report carrying a fixture provenance marker', () => {
    const withFixture: VideoIdea = {
      ...writtenIdea(),
      evidence: [{ ...evidence(), provenance: 'synthetic' } as BriefEvidenceRef],
    }

    const snapshot = buildReportSnapshot(input({ firstVideos: [withFixture] }))

    expect(snapshot.synthetic.some((finding) => finding.reason === 'synthetic-provenance')).toBe(
      true,
    )
    expect(snapshot.isPublishable).toBe(false)
  })

  it('blocks the sample report outright', () => {
    const snapshot = buildReportSnapshot(
      input({
        isSample: true,
        firstVideos: threeFormats(),
        profileFitByFormat: FIT_FOR_THREE,
        brandCheck: () => 'passed',
      }),
    )

    expect(snapshot.isPublishable).toBe(false)
    expect(unpublishableReasons(snapshot)[0]).toContain('sample report')
  })

  it('finds nothing synthetic in a clean report', () => {
    expect(buildReportSnapshot(input()).synthetic).toEqual([])
  })
})

describe('the snapshot is frozen all the way down', () => {
  it('refuses a write to a nested brief', () => {
    const snapshot = buildReportSnapshot(input())
    const brief = snapshot.briefs[0]

    // A shallow freeze would let this through, and then the screen and the PDF
    // would differ via an object both of them read.
    expect(() => {
      // @ts-expect-error -- deliberately writing to a readonly field
      brief.idea.title = 'rewritten'
    }).toThrow(TypeError)
  })

  it('refuses a write to a nested evidence row', () => {
    const snapshot = buildReportSnapshot(input())
    const first = snapshot.briefs[0]?.idea.evidence?.[0]

    expect(() => {
      // @ts-expect-error -- deliberately writing to a readonly field
      if (first) first.sourceRef = 'https://example.com/swapped'
    }).toThrow(TypeError)
  })

  it('survives a cycle when freezing', () => {
    const loop: Record<string, unknown> = { name: 'a' }
    loop.self = loop

    expect(() => deepFreeze(loop)).not.toThrow()
    expect(Object.isFrozen(loop)).toBe(true)
  })

  it('returns primitives unchanged', () => {
    expect(deepFreeze(7)).toBe(7)
    expect(deepFreeze(null)).toBeNull()
  })
})

describe('an empty report', () => {
  it('does not pass the guarantee and owes the refund intent', () => {
    const snapshot = buildReportSnapshot(input({ firstVideos: [] }))

    expect(snapshot.briefs).toEqual([])
    expect(snapshot.guarantee.guaranteePassed).toBe(false)
    expect(snapshot.guarantee.refundIntent).toBe(true)
    expect(snapshot.isPublishable).toBe(false)
  })
})
