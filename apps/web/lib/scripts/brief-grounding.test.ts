/**
 * Grounding: the point where a brief's claims stop being the model's word.
 *
 * The block that matters is `an invented citation can never become a passing
 * one`. It is the RD-10 assertion in executable form, and it is written as an
 * end-to-end chain rather than a unit check on `groundEvidence` alone —
 * because RD-10's failure mode is not "the grounder was wrong", it is "the
 * grounder was right and something downstream rendered the dropped row
 * anyway".
 *
 * So the chain asserted is: a model invents a source → grounding drops it →
 * `briefCompleteness` reports `evidence` absent → `checkGuarantee` refuses the
 * brief. Every link, in one test, so none of them can be removed quietly.
 */

import { describe, expect, it } from 'vitest'

import { checkGuaranteeForBriefs } from '../guarantee/from-briefs'
import type { OriginalityVerdict } from '../originality/gate'
import type { ClientProfile } from '../workspace/client-profile'

import { briefCompleteness } from './brief-contract'
import type { BriefEvidenceRef } from './brief-fields'
import {
  AI_DISCLOSURE_NOTE,
  CLIENT_FILMED_CONSENT,
  FIRST_BRIEF_VERSION,
  groundEvidence,
  groundFactRefs,
  handoffFor,
  normaliseSourceRef,
  restrictionsFor,
  validationFor,
  type HeldSource,
} from './brief-grounding'
import type { VideoIdea } from './video-idea'

function ref(sourceRef: string, overrides: Partial<BriefEvidenceRef> = {}): BriefEvidenceRef {
  return {
    sourceRef,
    relevance: 'A comparable account runs this format weekly.',
    classification: 'post_observation',
    limitations: null,
    ...overrides,
  }
}

describe('reducing a URL to what identifies it', () => {
  it.each([
    ['the protocol', 'https://example.com/p/abc', 'http://example.com/p/abc'],
    ['a leading www', 'https://www.example.com/p/abc', 'https://example.com/p/abc'],
    ['host case', 'https://EXAMPLE.com/p/abc', 'https://example.com/p/abc'],
    ['a trailing slash', 'https://example.com/p/abc/', 'https://example.com/p/abc'],
    ['a fragment', 'https://example.com/p/abc#t=3', 'https://example.com/p/abc'],
  ])('ignores %s', (_label, left, right) => {
    expect(normaliseSourceRef(left)).toBe(normaliseSourceRef(right))
  })

  it('keeps the path, so two posts on one host stay distinct', () => {
    expect(normaliseSourceRef('https://example.com/p/abc')).not.toBe(
      normaliseSourceRef('https://example.com/p/xyz'),
    )
  })

  it('keeps the query, so two sources that differ only there stay distinct', () => {
    // Collapsing the query would let one held source vouch for a reference
    // that points somewhere else.
    expect(normaliseSourceRef('https://example.com/watch?v=aaa')).not.toBe(
      normaliseSourceRef('https://example.com/watch?v=bbb'),
    )
  })

  it('reads whitespace as nothing', () => {
    expect(normaliseSourceRef('   ')).toBe('')
  })
})

describe('grounding evidence against the sources we hold', () => {
  const held: readonly HeldSource[] = [
    { url: 'https://www.example.com/p/abc/', kind: 'post' },
    { url: 'https://example.com/agency-guide', kind: 'guide' },
  ]

  it('keeps a reference to a post we really found', () => {
    const grounded = groundEvidence([ref('http://example.com/p/abc')], held)

    expect(grounded.kept).toHaveLength(1)
    expect(grounded.dropped).toEqual([])
  })

  it('drops a reference to a source we do not hold', () => {
    const invented = ref('https://instagram.com/p/never-seen-this')
    const grounded = groundEvidence([invented], held)

    expect(grounded.kept).toEqual([])
    expect(grounded.dropped).toEqual([invented])
  })

  it('counts what it dropped, so the fabrication is reportable', () => {
    // Dropped rather than flagged (RD-10), but *counted* — a report can say
    // two references were discarded rather than silently showing fewer.
    const grounded = groundEvidence(
      [
        ref('https://example.com/p/abc'),
        ref('https://nope.example/1'),
        ref('https://nope.example/2'),
      ],
      held,
    )

    expect(grounded.kept).toHaveLength(1)
    expect(grounded.dropped).toHaveLength(2)
  })

  it('demotes a guide the model called a post observation', () => {
    // The gate counts `post_observation`. If the model's label were trusted, a
    // blog post would manufacture a qualifying observation.
    const grounded = groundEvidence(
      [ref('https://example.com/agency-guide', { classification: 'post_observation' })],
      held,
    )

    expect(grounded.kept[0]?.classification).toBe('industry_guidance')
  })

  it('promotes a post the model called guidance', () => {
    // The correction runs from our record in both directions, because the
    // record is the authority — not because demotion is always safer.
    const grounded = groundEvidence(
      [ref('https://example.com/p/abc', { classification: 'industry_guidance' })],
      held,
    )

    expect(grounded.kept[0]?.classification).toBe('post_observation')
  })

  it('keeps the relevance argument and limitations verbatim', () => {
    const grounded = groundEvidence(
      [ref('https://example.com/p/abc', { limitations: 'One account, four weeks.' })],
      held,
    )

    expect(grounded.kept[0]?.relevance).toBe('A comparable account runs this format weekly.')
    expect(grounded.kept[0]?.limitations).toBe('One account, four weeks.')
  })

  it('drops everything when we hold nothing', () => {
    const grounded = groundEvidence([ref('https://example.com/p/abc')], [])

    expect(grounded.kept).toEqual([])
    expect(grounded.dropped).toHaveLength(1)
  })
})

describe('grounding fact references against the approved profile', () => {
  const approved = [
    'Private reactive-dog sessions, $150 per session',
    'We train force-free in Austin',
  ]

  it('keeps a reference to a fact the client gave us', () => {
    const grounded = groundFactRefs(
      { factRefs: ['Private reactive-dog sessions are $150 per session'], cta: 'Ask.' },
      approved,
    )

    expect(grounded.clientFacts.factRefs).toHaveLength(1)
    expect(grounded.dropped).toEqual([])
  })

  it('drops an invented price', () => {
    const grounded = groundFactRefs(
      { factRefs: ['Private sessions are $90 per session'], cta: 'Ask.' },
      approved,
    )

    expect(grounded.clientFacts.factRefs).toEqual([])
    expect(grounded.dropped).toHaveLength(1)
  })

  it('keeps the CTA while emptying the references', () => {
    const grounded = groundFactRefs(
      { factRefs: ['Private sessions are $90 per session'], cta: 'Ask about a session.' },
      approved,
    )

    expect(grounded.clientFacts.cta).toBe('Ask about a session.')
  })

  it('does not mutate the input', () => {
    const input = { factRefs: ['Private sessions are $90 per session'], cta: 'Ask.' }
    groundFactRefs(input, approved)

    expect(input.factRefs).toEqual(['Private sessions are $90 per session'])
  })
})

describe('the three derived components', () => {
  const profile: ClientProfile = {
    brandName: 'Oakline Dog Training',
    serviceArea: 'Austin',
    method: 'force-free',
    avoid: ['prong collars', 'dominance framing'],
    services: [],
    handles: {},
  }

  it('carries the client own avoid-list onto the brief, unparaphrased', () => {
    expect(restrictionsFor(profile).avoid).toEqual(['prong collars', 'dominance framing'])
  })

  it('states the standing consent and AI-disclosure positions', () => {
    const restrictions = restrictionsFor(profile)

    expect(restrictions.consent).toBe(CLIENT_FILMED_CONSENT)
    expect(restrictions.aiDisclosure).toBe(AI_DISCLOSURE_NOTE)
  })

  it('passes the four verdicts through without deciding any of them', () => {
    expect(
      validationFor({
        completeness: 'passed',
        originality: 'passed',
        fact: 'not-checked',
        brand: 'failed',
      }),
    ).toEqual({
      completeness: 'passed',
      originality: 'passed',
      fact: 'not-checked',
      brand: 'failed',
      withheldReasons: [],
    })
  })

  it('mints a brief id that is stable for the same report and index', () => {
    expect(handoffFor('report-1', 0)).toEqual(handoffFor('report-1', 0))
  })

  it('mints distinct ids within one report', () => {
    expect(handoffFor('report-1', 0).briefId).not.toBe(handoffFor('report-1', 1).briefId)
  })

  it('starts unapproved, so VIDEO cannot build a manifest off a fresh brief', () => {
    const handoff = handoffFor('report-1', 0)

    expect(handoff.approvalRef).toBeNull()
    expect(handoff.version).toBe(FIRST_BRIEF_VERSION)
  })
})

describe('an invented citation can never become a passing one', () => {
  function passingVerdict(): OriginalityVerdict {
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

  /** A brief complete in every respect except the evidence handed to it. */
  function ideaWith(evidence: readonly BriefEvidenceRef[]): VideoIdea {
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
      originality: passingVerdict(),
      objective: { goal: 'Book first sessions', audience: 'Owners off-lead' },
      evidence,
      creativeDirection: {
        targetSeconds: 32,
        pacing: 'One idea per beat.',
        captionStyle: 'Burned in.',
        brandTone: 'Calm.',
        bRoll: null,
      },
      clientFacts: { factRefs: ['We train force-free in Austin'], cta: 'Ask.' },
      restrictions: { avoid: [], consent: 'Own footage.', aiDisclosure: 'None.' },
      validation: {
        completeness: 'passed',
        originality: 'passed',
        fact: 'passed',
        brand: 'passed',
        withheldReasons: [],
      },
      handoff: handoffFor('report-1', 0),
    }
  }

  const held: readonly HeldSource[] = [{ url: 'https://example.com/p/abc', kind: 'post' }]

  it('passes the whole chain when the citation is real', () => {
    // The control. Without it, the refusal below would not distinguish
    // "grounding worked" from "this brief could never pass anyway".
    const grounded = groundEvidence([ref('https://example.com/p/abc')], held)
    const idea = ideaWith(grounded.kept)

    expect(briefCompleteness(idea).isComplete).toBe(true)

    const outcome = checkGuaranteeForBriefs([
      {
        briefId: 'a',
        idea,
        evidence: grounded.kept.map((entry, index) => ({ ...entry, evidenceId: `ev-${index}` })),
        profileFit: 'Force-free, matches her method.',
        verdicts: { fact: 'passed', brand: 'passed' },
      },
    ])

    expect(outcome.briefs[0]?.failures).not.toContain('evidence-missing')
  })

  it('refuses the whole chain when every citation was invented', () => {
    // A model that produced a perfectly-formatted citation to a post nobody
    // found. Grounding empties the evidence, completeness reports the
    // component absent, and the gate refuses. Three independent links.
    const grounded = groundEvidence([ref('https://instagram.com/p/never-seen-this')], held)

    expect(grounded.kept).toEqual([])

    const idea = ideaWith(grounded.kept)
    const completeness = briefCompleteness(idea)

    expect(completeness.isComplete).toBe(false)
    expect(completeness.absent).toContain('evidence')

    const outcome = checkGuaranteeForBriefs([
      {
        briefId: 'a',
        idea,
        evidence: [],
        profileFit: 'Force-free, matches her method.',
        verdicts: { fact: 'passed', brand: 'passed' },
      },
    ])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.briefs[0]?.failures).toContain('brief-incomplete')
    expect(outcome.briefs[0]?.failures).toContain('evidence-missing')
    expect(outcome.refundIntent).toBe(true)
  })

  it('refuses a brief whose only surviving citation is guidance', () => {
    // Grounding kept the reference, because the guide is real — and then
    // demoted it to what it is. Master §6.3: an opinion is not evidence that a
    // format is working.
    const grounded = groundEvidence(
      [ref('https://example.com/a-guide', { classification: 'post_observation' })],
      [{ url: 'https://example.com/a-guide', kind: 'guide' }],
    )

    expect(grounded.kept[0]?.classification).toBe('industry_guidance')

    const outcome = checkGuaranteeForBriefs([
      {
        briefId: 'a',
        idea: ideaWith(grounded.kept),
        evidence: grounded.kept.map((entry) => ({ ...entry, evidenceId: 'ev-0' })),
        profileFit: 'Force-free, matches her method.',
        verdicts: { fact: 'passed', brand: 'passed' },
      },
    ])

    expect(outcome.guaranteePassed).toBe(false)
    expect(outcome.briefs[0]?.failures).toContain('evidence-guidance-only')
  })
})
