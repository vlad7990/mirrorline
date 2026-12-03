/**
 * What the report shows, and what it refuses to make up.
 *
 * The block that matters most is `the five components we cannot build`. It
 * asserts that the sample report's quantitative sections are **omitted with a
 * reason** rather than rendered with an estimate — which is the whole substance
 * of master §8.1's "omitting deferred sections instead of showing invented
 * numbers or empty faux-analytics".
 *
 * `the guarantee is verbatim` guards the other legal-sensitive half: the
 * sample's build note says render the Chapter 9 wording from constants and do
 * not paraphrase it, so the test compares against the exported constant rather
 * than a copy typed into this file.
 */

import { describe, expect, it } from 'vitest'

import { GUARANTEE_POLICY_VERSION, GUARANTEE_TEXT } from '../guarantee/gate'
import type { NicheReportFindings, TrendExample } from '../niche-scan/report'
import type { OriginalityVerdict } from '../originality/gate'
import type { VideoIdea } from '../scripts/video-idea'

import { buildReportSnapshot, type ReportSnapshot } from './snapshot'
import {
  COMPLIANCE_NOTES,
  FORMAT_CARDS_WANTED,
  KEY_FINDINGS_WANTED,
  REPORT_COMPONENTS,
  coverEvidenceBasis,
  evidenceStanding,
  fitBand,
  formatCards,
  formatsHeading,
  keyFindings,
  reportTitle,
  materialOmissions,
  opportunitySummary,
  reportReference,
  omittedComponents,
  platformsObserved,
  renderedIds,
  reportView,
  type ReportViewInput,
} from './view-model'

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

function idea(formatName: string): VideoIdea {
  return {
    title: 'The recall correction',
    formatName,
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
    evidence: [
      {
        sourceRef: 'https://instagram.com/p/real-post',
        relevance: 'A comparable trainer runs this weekly.',
        classification: 'post_observation',
        limitations: null,
      },
    ],
    creativeDirection: {
      targetSeconds: 32,
      pacing: 'One idea per beat.',
      captionStyle: 'Burned in.',
      brandTone: 'Calm.',
      bRoll: null,
    },
    clientFacts: { factRefs: ['We train force-free in Austin'], cta: 'Ask.' },
    restrictions: { avoid: [], consent: 'Own footage.', aiDisclosure: 'None.' },
    validation: null,
    handoff: null,
  }
}

function example(platform: TrendExample['platform'], url: string): TrendExample {
  return {
    url,
    platform,
    formatName: 'The correction',
    hookType: 'contrarian claim',
    lengthSeconds: 19,
    views: null,
    viewsPerFollower: null,
    accountSizeBucket: null,
    postedAt: null,
    whyItWorks: 'The correction is on screen first.',
    sourceNote: 'Found via search',
  }
}

function findings(overrides: Partial<NicheReportFindings> = {}): NicheReportFindings {
  return {
    topFormats: [
      {
        name: 'The correction',
        whyItWorks: 'Names the mistake in the first second.',
        beats: ['Name it', 'Explain', 'Show the fix', 'CTA'],
        fit: 9,
        fitReason: 'Fit 9: she corrects this weekly.',
      },
    ],
    topHooks: [{ text: 'Stop doing X', basis: 'posts', brandRisk: null }],
    topics: [{ text: 'Reward timing', basis: 'guidance', brandRisk: null }],
    lengths: [{ secondsMin: 15, secondsMax: 22, note: 'Hook-led single point.', basis: 'posts' }],
    postingPatterns: [{ text: 'One to two a day, weekdays', basis: 'guidance', brandRisk: null }],
    examples: [example('tiktok', 'https://instagram.com/p/a')],
    sourcesUsed: [
      {
        title: 'A real guide',
        url: 'https://realsite.test/g',
        domain: 'realsite.test',
        kind: 'guide',
      },
    ],
    evidenceCaveat: null,
    firstVideos: [],
    ...overrides,
  }
}

function snapshotOf(overrides: Partial<NicheReportFindings> = {}, briefs = 3): ReportSnapshot {
  const names = ['The correction', 'The myth', 'The walkthrough'].slice(0, briefs)

  return buildReportSnapshot({
    reportId: 'report-1',
    niche: 'independent dog trainers',
    findings: findings(overrides),
    firstVideos: names.map(idea),
    approvedFacts: ['We train force-free in Austin'],
    isSample: false,
  })
}

function view(overrides: Partial<ReportViewInput> = {}) {
  return reportView({
    snapshot: snapshotOf(),
    brandName: 'Oakline Dog Training',
    serviceArea: 'Austin',
    scannedAt: '2026-11-30T20:00:00Z',
    guaranteeText: GUARANTEE_TEXT,
    guaranteePolicyVersion: GUARANTEE_POLICY_VERSION,
    ...overrides,
  })
}

/** A view over findings with one thing changed, and nothing else supplied. */
function viewOf(overrides: Partial<NicheReportFindings>) {
  return reportView({
    snapshot: snapshotOf(overrides),
    brandName: null,
    serviceArea: null,
    scannedAt: null,
    guaranteeText: GUARANTEE_TEXT,
    guaranteePolicyVersion: GUARANTEE_POLICY_VERSION,
  })
}

describe('the sample report order is kept', () => {
  it('returns all eleven components', () => {
    expect(view().ordered).toHaveLength(REPORT_COMPONENTS.length)
  })

  it('returns them in the sample order', () => {
    expect(view().ordered.map((component) => component.id)).toEqual([...REPORT_COMPONENTS])
  })
})

describe('the five components we cannot build', () => {
  it('omits the winner list because we observe posts, not accounts', () => {
    // Not "nothing found" — we never look. A scan that ranked five accounts
    // would need follower counts and cadence per account, and it collects
    // neither.
    const winner = view().winnerList

    expect(winner.state).toBe('omitted')
    expect(winner.reason).toBe('account-aggregates-absent')
  })

  it('omits the gap analysis because the client side would be mock data', () => {
    const gap = view().gapAnalysis

    expect(gap.state).toBe('omitted')
    expect(gap.reason).toBe('client-baseline-unavailable')
  })

  it('holds the offer ladder by default', () => {
    const ladder = view().offerLadder

    expect(ladder.state).toBe('omitted')
    if (ladder.state === 'omitted') expect(ladder.reason).toBe('commercially-held')
  })

  it('renders the offer ladder only when explicitly released', () => {
    expect(view({ offerLadderReleased: true }).offerLadder.state).toBe('rendered')
  })

  it('gives every omission a sentence a client could read', () => {
    for (const omitted of omittedComponents(view())) {
      expect(omitted.note.length).toBeGreaterThan(0)
      // Not an apology for a bug, and not a promise about a date.
      expect(omitted.note.toLowerCase()).not.toContain('error')
      expect(omitted.note.toLowerCase()).not.toContain('coming soon')
    }
  })

  it('never invents a score, a quartile or a benchmark', () => {
    // The strongest available form of this assertion: the serialised view must
    // not contain the field names those sections would need. If somebody adds
    // an opportunity score later, this fails and makes them justify it.
    const serialised = JSON.stringify(view())

    for (const invented of [
      'opportunityScore',
      'topQuartile',
      'benchmarkValue',
      'postingGap',
      'accountsTracked',
      'followers',
      'avgViews',
    ]) {
      expect(serialised).not.toContain(invented)
    }
  })
})

describe('scan metrics are counts, not estimates', () => {
  it('counts the posts and sources it really used', () => {
    const metrics = view().scanMetrics

    expect(metrics.state).toBe('rendered')
    if (metrics.state === 'rendered') {
      expect(metrics.data.postsObserved).toBe(1)
      expect(metrics.data.sourcesConsulted).toBe(1)
    }
  })

  it('omits itself entirely when the scan looked at nothing', () => {
    const empty = viewOf({ examples: [], sourcesUsed: [] })

    expect(empty.scanMetrics.state).toBe('omitted')
    if (empty.scanMetrics.state === 'omitted') {
      expect(empty.scanMetrics.reason).toBe('nothing-found')
    }
  })

  it('carries the scan own thin-evidence caveat when it set one', () => {
    const thin = viewOf({ evidenceCaveat: 'Very little public short video in this niche.' })

    if (thin.scanMetrics.state === 'rendered') {
      expect(thin.scanMetrics.data.evidenceCaveat).toContain('Very little')
    }
  })
})

describe('the report reference a person can read aloud (RQ-02)', () => {
  it('shortens a UUID to a quotable reference', () => {
    expect(reportReference('3b803aa7-602c-4881-86fd-6e3786ba46e3')).toBe('MR-3B80-3AA7')
  })

  it('ignores the dashes rather than counting them as characters', () => {
    // A naive slice of the raw string would stop mid-group on some ids and
    // produce a reference whose length depended on where the dashes fell.
    expect(reportReference('3b-80-3a-a7-602c-4881-86fd-6e3786ba46e3')).toBe('MR-3B80-3AA7')
  })

  it('returns the id untouched when there is not enough to shorten', () => {
    // Better a long reference than a misleadingly short one built from
    // nothing. This is a label, and a label nobody can match is worse than none.
    expect(reportReference('abc')).toBe('abc')
  })

  it('is derived, so it never replaces the id it describes', () => {
    const id = '3b803aa7-602c-4881-86fd-6e3786ba46e3'
    expect(reportReference(id)).not.toBe(id)
    expect(id.toUpperCase()).toContain(reportReference(id).replace('MR-', '').replace('-', ''))
  })
})

describe('a brief is only counted complete if the validator says so', () => {
  // The header read "3 complete briefs" from `snapshot.briefs.length` while
  // three of those briefs printed "Still to be filled in on this brief:
  // four-beats" underneath. A count is not a verdict, and `SnapshotBrief`
  // already carries the verdict.

  /** A brief with no `Hook` beat, so `beatArc` reports `four-beats` absent. */
  function hooklessIdea(formatName: string): VideoIdea {
    return {
      ...idea(formatName),
      beats: [
        { label: 'Setup', text: 'Most owners repeat the cue, louder.' },
        { label: 'Why it fails', text: 'The word already means ignore me.' },
        { label: 'Payoff', text: 'Reward the turn, not the arrival.' },
        { label: 'Call to action', text: 'Try it on one walk this week.' },
      ],
    }
  }

  function viewWith(ideas: readonly VideoIdea[]) {
    return reportView({
      snapshot: buildReportSnapshot({
        reportId: 'report-1',
        niche: 'independent dog trainers',
        findings: findings(),
        firstVideos: ideas,
        approvedFacts: ['We train force-free in Austin'],
        isSample: false,
      }),
      brandName: null,
      serviceArea: null,
      scannedAt: null,
      guaranteeText: GUARANTEE_TEXT,
      guaranteePolicyVersion: GUARANTEE_POLICY_VERSION,
    })
  }

  it('counts an incomplete brief in produced but not in complete', () => {
    // Arrange — four beats, canonical-looking, but no hook.
    const first = viewWith([hooklessIdea('The correction')]).firstVideos

    // Assert
    expect(first.state).toBe('rendered')
    if (first.state !== 'rendered') return
    expect(first.data.produced).toBe(1)
    expect(first.data.complete).toBe(0)
  })

  it('counts a brief carrying the full arc as complete', () => {
    const first = viewWith([idea('The correction')]).firstVideos

    expect(first.state).toBe('rendered')
    if (first.state !== 'rendered') return
    expect(first.data.complete).toBe(1)
  })

  it('never reports more complete than produced', () => {
    const mixed = viewWith([idea('The correction'), hooklessIdea('The myth')]).firstVideos

    expect(mixed.state).toBe('rendered')
    if (mixed.state !== 'rendered') return
    expect(mixed.data.produced).toBe(2)
    expect(mixed.data.complete).toBe(1)
    expect(mixed.data.complete).toBeLessThanOrEqual(mixed.data.produced)
  })

  it('agrees with the per-brief verdict it is summarising', () => {
    // The count must be the validator's, not a second opinion about it.
    const first = viewWith([idea('The correction'), hooklessIdea('The myth')]).firstVideos

    if (first.state !== 'rendered') return
    const fromBriefs = first.data.briefs.filter((brief) => brief.isComplete).length
    expect(first.data.complete).toBe(fromBriefs)
  })
})

describe('key findings', () => {
  it('puts observed claims before guidance', () => {
    const found = keyFindings(
      findings({
        topHooks: [{ text: 'From a guide', basis: 'guidance', brandRisk: null }],
        topics: [{ text: 'From posts', basis: 'posts', brandRisk: null }],
      }),
    )

    expect(found[0]?.headline).toBe('From posts')
  })

  it('keeps at most three', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      text: `finding ${index}`,
      basis: 'posts' as const,
      brandRisk: null,
    }))

    expect(keyFindings(findings({ topHooks: many, topics: [] }))).toHaveLength(KEY_FINDINGS_WANTED)
  })

  it('returns fewer than three rather than padding', () => {
    // Padding to three with topics the scan did not treat as findings would be
    // inventing a finding.
    const found = keyFindings(
      findings({ topHooks: [{ text: 'Only one', basis: 'posts', brandRisk: null }], topics: [] }),
    )

    expect(found).toHaveLength(1)
  })

  it('carries the basis, because it is a claim about evidence', () => {
    expect(keyFindings(findings())[0]?.basis).toBe('posts')
    expect(keyFindings(findings())[0]?.provenance).toBe('posts')
  })

  describe('a claim cannot rest on posts the scan never observed (RQ-03)', () => {
    // The two halves arrive from different legs: the counts come from the
    // research leg's `examples`, and `basis` is written by the write leg. So a
    // report can say "0 public posts observed" at the top and badge a finding
    // "From posts we observed" below it, and nothing reconciled the two.

    it('reports the provenance as unverifiable when no post was observed', () => {
      // Arrange
      const contradictory = findings({
        examples: [],
        topHooks: [{ text: 'Stop doing X', basis: 'posts', brandRisk: null }],
        topics: [],
      })

      // Act
      const found = keyFindings(contradictory)

      // Assert
      expect(found[0]?.basis).toBe('posts')
      expect(found[0]?.provenance).toBe('unverifiable')
    })

    it('keeps the finding rather than deleting it', () => {
      // The claim may well be true. What we cannot do is vouch for where it
      // came from, and dropping the row would hide a finding to tidy a badge.
      const found = keyFindings(
        findings({
          examples: [],
          topHooks: [{ text: 'Stop doing X', basis: 'posts', brandRisk: null }],
          topics: [],
        }),
      )

      expect(found).toHaveLength(1)
      expect(found[0]?.headline).toBe('Stop doing X')
    })

    it('leaves a guidance claim alone, because no post was ever claimed', () => {
      const found = keyFindings(
        findings({
          examples: [],
          topHooks: [{ text: 'From a guide', basis: 'guidance', brandRisk: null }],
          topics: [],
        }),
      )

      expect(found[0]?.provenance).toBe('guidance')
    })

    it('leaves a posts claim alone when posts really were observed', () => {
      expect(keyFindings(findings())[0]?.provenance).toBe('posts')
    })
  })

  it('carries a brand risk when the topic splits the niche', () => {
    const found = keyFindings(
      findings({
        topHooks: [{ text: 'Board and train', basis: 'posts', brandRisk: 'Takes a side.' }],
        topics: [],
      }),
    )

    expect(found[0]?.brandRisk).toBe('Takes a side.')
  })

  it('omits the section when the scan found no claims', () => {
    expect(viewOf({ topHooks: [], topics: [] }).keyFindings.state).toBe('omitted')
  })
})

describe('format cards', () => {
  it('carries the fit as a band and the reason behind it', () => {
    const cards = formatCards(findings())

    expect(cards[0]?.fitBand).toBe('strong')
    expect(cards[0]?.fitReason).toContain('Fit 9')
  })

  it('carries no number for fit at all', () => {
    // RQ-05, second pass. A caption beside a scored bar did not stop the number
    // being read as a measurement, so the number does not reach the card. The
    // field is absent rather than unused, and this is the test that keeps it
    // absent — a later change that re-adds `fit` fails here rather than in a
    // screenshot review.
    const cards = formatCards(findings())

    expect(cards[0]).not.toHaveProperty('fit')
    expect(JSON.stringify(cards)).not.toContain('"fit"')
  })

  it.each([
    [10, 'strong'],
    [8, 'strong'],
    [7, 'good'],
    [6, 'good'],
    [5, 'possible'],
    [4, 'possible'],
    [3, 'weak'],
    [0, 'weak'],
  ])('bands fit %i as %s', (fit, band) => {
    expect(fitBand(fit)).toBe(band)
  })

  it('bands a fit outside the scale rather than returning nothing', () => {
    // `normaliseFit` clamps to 0–10 upstream, so these should not arrive. If
    // one does, a band is still returned: a card with no label would render an
    // empty chip, which reads worse than an honest "weak".
    expect(fitBand(-1)).toBe('weak')
    expect(fitBand(99)).toBe('strong')
  })

  it('keeps at most four', () => {
    const many = Array.from({ length: 7 }, (_, index) => ({
      name: `format ${index}`,
      whyItWorks: 'Because.',
      beats: ['a', 'b'],
      fit: 5,
      fitReason: null,
    }))

    expect(formatCards(findings({ topFormats: many }))).toHaveLength(FORMAT_CARDS_WANTED)
  })

  it('does not invent beat timestamps', () => {
    // The sample shows a timestamped beat timeline. The scan stores beats as
    // plain strings with no timings, so the card carries strings.
    const cards = formatCards(findings())

    expect(cards[0]?.beats).toEqual(['Name it', 'Explain', 'Show the fix', 'CTA'])
    expect(JSON.stringify(cards)).not.toContain('"t"')
  })
})

/**
 * The guarantee's visibility, which is a separate question from its wording.
 *
 * Two properties, pulling in opposite directions on purpose:
 *
 * - **Held by default**, because printing "or we will refund your $79" before
 *   refunds exist is a commercial promise nothing downstream can keep.
 * - **Verbatim when released**, because the held version must not quietly be a
 *   softened version waiting to be un-softened.
 *
 * The third is the one a release flag could silently break: holding the
 * *promise* must never hold the *gate*. That is asserted through the snapshot
 * rather than through the view, so a view that stopped carrying the section
 * cannot also stop deciding.
 */
describe('the guarantee is held until it is released', () => {
  it('omits the section by default, as commercially held', () => {
    const guarantee = view().guarantee

    expect(guarantee.state).toBe('omitted')
    if (guarantee.state === 'omitted') {
      expect(guarantee.reason).toBe('commercially-held')
    }
  })

  it('does not tell the client about our own release schedule', () => {
    // `commercially-held` is excluded from the material list, so the omission
    // is recorded for us and invisible to them. A client reading their own
    // report has no use for the fact that our price list is unpublished.
    const held = view()

    expect(materialOmissions(held).map((omission) => omission.id)).not.toContain('guarantee')
    expect(omittedComponents(held).map((omission) => omission.id)).toContain('guarantee')
  })

  it('still runs the gate while the promise is held', () => {
    // The property worth protecting most. Holding the sentence must not relax
    // the rule, so the verdict is read off the snapshot the held view is built
    // from.
    const snapshot = snapshotOf()

    expect(snapshot.guarantee.guaranteePassed).toBe(false)
    expect(view().guarantee.state).toBe('omitted')
  })

  it('keeps the section out of the rendered list while held', () => {
    expect(renderedIds(view())).not.toContain('guarantee')
  })

  it('keeps it in the ordered list, in the sample position', () => {
    // Omitted is not absent. The sample's order is load-bearing and a surface
    // mapping over `ordered` must still see eleven slots.
    expect(view().ordered.map((component) => component.id)).toEqual([...REPORT_COMPONENTS])
  })
})

describe('the guarantee is verbatim once released', () => {
  const released = () => view({ guaranteeReleased: true }).guarantee

  it('passes the approved sentence through untouched', () => {
    const guarantee = released()

    expect(guarantee.state).toBe('rendered')
    if (guarantee.state === 'rendered') {
      expect(guarantee.data.text).toBe(GUARANTEE_TEXT)
      expect(guarantee.data.policyVersion).toBe(GUARANTEE_POLICY_VERSION)
    }
  })

  it('is rendered even when it did not pass', () => {
    // A released report that hides its own guarantee when it failed is the
    // version we could not defend. Once the promise is published, the gate's
    // verdict changes the words around it, never whether it appears.
    const guarantee = released()

    expect(guarantee.state).toBe('rendered')
    if (guarantee.state === 'rendered') {
      expect(guarantee.data.passed).toBe(false)
      // Checked across the list rather than at a position. More than one rule
      // can refuse the same brief, and the order they come back in is the
      // gate's business, not this test's.
      expect(guarantee.data.failures.some((line) => line.includes('brand-check-not-run'))).toBe(
        true,
      )
      expect(guarantee.data.failures.every((line) => line.startsWith('report-1:'))).toBe(true)
    }
  })

  it('states the required count rather than leaving it implied', () => {
    const guarantee = released()

    if (guarantee.state === 'rendered') expect(guarantee.data.required).toBe(3)
  })

  it('is a separate switch from the offer ladder', () => {
    // One flag per held surface. Releasing the ladder must not release the
    // guarantee, and the reverse — a single "commercial" flag would make the
    // next release decision an all-or-nothing one.
    const ladderOnly = view({ offerLadderReleased: true })
    const guaranteeOnly = view({ guaranteeReleased: true })

    expect(ladderOnly.guarantee.state).toBe('omitted')
    expect(ladderOnly.offerLadder.state).toBe('rendered')
    expect(guaranteeOnly.guarantee.state).toBe('rendered')
    expect(guaranteeOnly.offerLadder.state).toBe('omitted')
  })
})

describe('the briefs', () => {
  it('reports what we produced rather than the sample ten', () => {
    const first = view().firstVideos

    expect(first.state).toBe('rendered')
    if (first.state === 'rendered') {
      expect(first.data.produced).toBe(3)
      expect(first.data.guaranteeRequires).toBe(3)
    }
  })

  it('omits the section when the scan kept nothing', () => {
    const none = reportView({
      snapshot: buildReportSnapshot({
        reportId: 'report-1',
        niche: 'dog trainers',
        findings: findings(),
        firstVideos: [],
        approvedFacts: [],
        isSample: false,
      }),
      brandName: null,
      serviceArea: null,
      scannedAt: null,
      guaranteeText: GUARANTEE_TEXT,
      guaranteePolicyVersion: GUARANTEE_POLICY_VERSION,
    })

    expect(none.firstVideos.state).toBe('omitted')
    if (none.firstVideos.state === 'omitted') {
      expect(none.firstVideos.reason).toBe('nothing-found')
    }
  })
})

describe('the cover', () => {
  it('names the client business rather than the workspace', () => {
    const cover = view().cover

    if (cover.state === 'rendered') expect(cover.data.brandName).toBe('Oakline Dog Training')
  })

  it('passes the scan date through without formatting it', () => {
    const cover = view().cover

    if (cover.state === 'rendered') expect(cover.data.scannedAt).toBe('2026-11-30T20:00:00Z')
  })

  it('lists only platforms the examples were actually found on', () => {
    expect(
      platformsObserved(
        findings({
          examples: [
            example('tiktok', 'https://a.test/1'),
            example('instagram', 'https://a.test/2'),
            example('tiktok', 'https://a.test/3'),
          ],
        }),
      ),
    ).toEqual(['tiktok', 'instagram'])
  })

  it('lists no platforms when there were no examples', () => {
    expect(platformsObserved(findings({ examples: [] }))).toEqual([])
  })
})

describe('the compliance note', () => {
  it('comes from constants, not from the scan', () => {
    const compliance = view().compliance

    expect(compliance.state).toBe('rendered')
    if (compliance.state === 'rendered') expect(compliance.data).toBe(COMPLIANCE_NOTES)
  })

  it('states the structure-only remake policy and the AI label', () => {
    const joined = COMPLIANCE_NOTES.join(' ').toLowerCase()

    expect(joined).toContain('structure only')
    expect(joined).toContain('labelled')
    expect(joined).toContain('approval')
  })
})

describe('what a surface is told to draw', () => {
  it('lists the rendered components', () => {
    expect(renderedIds(view())).toEqual([
      'cover',
      'scan-metrics',
      'key-findings',
      'format-cards',
      'first-videos',
      'plan-30',
      'compliance',
    ])
  })

  it('lists the rendered components with the guarantee released', () => {
    // The same list with the one released section in the sample's position,
    // asserted so a release cannot quietly reorder the page.
    expect(renderedIds(view({ guaranteeReleased: true }))).toEqual([
      'cover',
      'scan-metrics',
      'key-findings',
      'format-cards',
      'guarantee',
      'first-videos',
      'plan-30',
      'compliance',
    ])
  })

  it('lists the omitted ones separately, so neither can be rendered as empty', () => {
    expect(omittedComponents(view()).map((component) => component.id)).toEqual([
      'winner-list',
      'guarantee',
      'gap-analysis',
      'offer-ladder',
    ])
  })
})

describe('what the client is told about an absence', () => {
  it('discloses the two that change how the page should be read', () => {
    // A reader who expected "who is winning" and "you versus the top quartile"
    // needs to know why neither is here. Both are material.
    expect(materialOmissions(view()).map((component) => component.id)).toEqual([
      'winner-list',
      'gap-analysis',
    ])
  })

  it('does not tell a client about our own price list', () => {
    // `commercially-held` is a fact about what we have published rather than
    // about this research. A client reading their report has no use for it,
    // and listing it would turn the disclosure into a roadmap.
    expect(materialOmissions(view()).map((component) => component.id)).not.toContain('offer-ladder')
  })

  it('keeps every omission internally, including the one it does not disclose', () => {
    // The typed reasons are the audit record. Disclosure is a narrower question
    // than recording, and this is the line between them.
    // Four recorded, two disclosed. The two undisclosed ones are both
    // `commercially-held` — the ladder and the guarantee.
    expect(omittedComponents(view())).toHaveLength(4)
    expect(materialOmissions(view())).toHaveLength(2)
  })

  it('each disclosed omission reads as a sentence, not as a code', () => {
    for (const omission of materialOmissions(view())) {
      expect(omission.note.length).toBeGreaterThan(0)
      // The reason code is for us. Leaking it onto the page is the
      // "developer-oriented omission diagnostic" this is written to avoid.
      expect(omission.note).not.toContain(omission.reason)
    }
  })
})

describe('the executive opportunity summary (RQ-16)', () => {
  const snap = snapshotOf()

  function summaryOf(overrides: Partial<Parameters<typeof opportunitySummary>[0]> = {}) {
    return opportunitySummary({
      brandName: 'Oakline Dog Training',
      formats: findings().topFormats,
      briefs: snap.briefs,
      postsObserved: 1,
      sourcesConsulted: 1,
      ...overrides,
    })
  }

  it('returns null rather than an empty block when there is nothing to summarise', () => {
    expect(summaryOf({ formats: [], briefs: [] })).toBeNull()
  })

  it('names the client rather than the niche', () => {
    expect(summaryOf()?.supported.join(' ')).toContain('Oakline Dog Training')
  })

  it('falls back to a neutral subject when there is no trading name', () => {
    const text = summaryOf({ brandName: null })?.supported.join(' ') ?? ''

    expect(text).toContain('this account')
    expect(text).not.toContain('null')
  })

  it('says the evidence is direction rather than performance when no post was observed', () => {
    const summary = summaryOf({ postsObserved: 0 })

    expect(summary?.evidenceCharacter).toContain('no observed posts')
    expect(summary?.evidenceCharacter).toContain('rather than as measured performance')
  })

  it('promises no outcome anywhere in it', () => {
    // The one assertion that matters commercially. Non-negotiable 7 forbids
    // guarantees of views, followers or growth, and a summary is exactly where
    // that language arrives.
    const summary = summaryOf()
    const all = [
      ...(summary?.supported ?? []),
      ...(summary?.nextSteps ?? []),
      summary?.evidenceCharacter ?? '',
    ]
      .join(' ')
      .toLowerCase()

    for (const banned of ['will grow', 'guarantee', 'more followers', 'more views', 'increase']) {
      expect(all).not.toContain(banned)
    }
  })

  it('only quotes fit reasons the scan actually wrote', () => {
    const withoutReasons = summaryOf({
      formats: [{ name: 'The correction', whyItWorks: 'x', beats: [], fit: 9, fitReason: null }],
    })

    expect(withoutReasons?.supported.join(' ')).toContain('did not record why')
  })

  it('counts only briefs the validator calls complete', () => {
    const none = summaryOf({ briefs: [] })

    expect(none?.supported.join(' ')).not.toContain('ready-to-film')
  })

  it('says formats are "working" only when a post was actually observed', () => {
    const observed = summaryOf({ postsObserved: 3 })?.supported.join(' ') ?? ''

    expect(observed).toContain('working in this niche')
  })

  it('says "recommended", not "working", when no post was observed', () => {
    // The defect the owner found on the artefact: the summary asserted that
    // three formats *are working* in a report whose own metrics section printed
    // zero observed posts. The verb follows the evidence.
    const text = summaryOf({ postsObserved: 0 })?.supported.join(' ') ?? ''

    expect(text).toContain('recommended for this niche')
    expect(text).toContain('rather than from posts this scan observed')
    expect(text).not.toContain('working in this niche')
  })
})

describe("the cover's evidence disclosure", () => {
  it('says what was observed and what was consulted', () => {
    expect(coverEvidenceBasis({ postsObserved: 12, sourcesConsulted: 4 })).toBe(
      'Based on 12 observed posts and 4 published sources.',
    )
  })

  it('singularises one of each', () => {
    const text = coverEvidenceBasis({ postsObserved: 1, sourcesConsulted: 1 })

    expect(text).toBe('Based on 1 observed post and 1 published source.')
  })

  it('states the absence of observed posts rather than omitting the fact', () => {
    // The cover used to disclose this by *not rendering a row*, and an absent
    // row tells a reader nothing. With zero posts the sentence has to say so,
    // because a cover is where a forwarded PDF is read.
    const text = coverEvidenceBasis({ postsObserved: 0, sourcesConsulted: 4 })

    expect(text).toContain('no observed posts')
    expect(text).toContain('informed direction, not as measured performance')
  })

  it('says nothing is a measurement when neither was found', () => {
    const text = coverEvidenceBasis({ postsObserved: 0, sourcesConsulted: 0 })

    expect(text).toContain('nothing in it is a measurement')
  })

  it('never states a post count when none were observed', () => {
    for (const sources of [0, 1, 9]) {
      const text = coverEvidenceBasis({
        postsObserved: 0,
        sourcesConsulted: sources,
      })

      // No "N observed posts" for any non-zero N, and none of the old
      // unconditional wording that asserted posts had been read.
      expect(text).not.toMatch(/\b[1-9]\d* observed post/)
      expect(text).not.toContain('read from public posts')
    }
  })
})

/**
 * V31-2. The two largest claims on the report, and the rule that they may not
 * outrun the evidence underneath them.
 */
describe('evidence standing and the headings it decides', () => {
  const measuredExample = { ...example('tiktok', 'https://instagram.com/p/m'), views: 41_000 }
  const ratioOnly = {
    ...example('tiktok', 'https://instagram.com/p/r'),
    viewsPerFollower: 2.4,
  }

  it('is guidance when no post was observed', () => {
    expect(evidenceStanding(findings({ examples: [] }))).toBe('guidance')
  })

  it('is observed when posts were seen but none carries a view figure', () => {
    // The common case, and the one the old headings got wrong. Seeing a post
    // tells you it exists. It does not tell you it worked.
    expect(evidenceStanding(findings())).toBe('observed')
  })

  it('is measured only when an observed post carries a view figure', () => {
    expect(evidenceStanding(findings({ examples: [measuredExample] }))).toBe('measured')
  })

  it('counts views-per-follower as a measurement too', () => {
    expect(evidenceStanding(findings({ examples: [ratioOnly] }))).toBe('measured')
  })

  it('is measured when any one of several examples carries a figure', () => {
    const mixed = [example('tiktok', 'https://instagram.com/p/a'), measuredExample]

    expect(evidenceStanding(findings({ examples: mixed }))).toBe('measured')
  })

  it('names views in the title only when a view figure was counted', () => {
    expect(reportTitle('dog trainers', 'measured')).toBe('What is getting views in dog trainers')
    expect(reportTitle('dog trainers', 'observed')).toBe('What is being posted in dog trainers')
    expect(reportTitle('dog trainers', 'guidance')).toBe('What we recommend for dog trainers')
  })

  it('names views in the formats heading only when a view figure was counted', () => {
    expect(formatsHeading('measured')).toBe('What is getting views, decoded')
    expect(formatsHeading('observed')).toBe('What is being posted, decoded')
    expect(formatsHeading('guidance')).toBe('What we recommend, decoded')
  })

  it('never claims anything is working, in any state', () => {
    // The owner's correction: a view count measures distribution, not success.
    // A post can take 40,000 views and sell nothing. So "working" is not a
    // claim any of the three states earns — not even `measured`, which was the
    // one state the first version of this rule let through.
    for (const standing of ['measured', 'observed', 'guidance'] as const) {
      expect(reportTitle('dog trainers', standing)).not.toContain('working')
      expect(formatsHeading(standing)).not.toContain('working')
    }
  })

  it('claims no outcome in any state', () => {
    // Broader than the "working" check, and the one that would catch a future
    // heading that reached for a different success word.
    for (const standing of ['measured', 'observed', 'guidance'] as const) {
      const both = `${reportTitle('dog trainers', standing)} ${formatsHeading(standing)}`.toLowerCase()

      for (const claim of ['working', 'succeed', 'success', 'wins', 'winning', 'best', 'proven', 'converts']) {
        expect(both).not.toContain(claim)
      }
    }
  })

  it('puts one standing on the view, and titles the cover from it', () => {
    // The point of holding it on the view rather than deriving it twice: the
    // cover and the section inside it cannot disagree about the same evidence.
    const guidance = viewOf({ examples: [] })

    expect(guidance.standing).toBe('guidance')
    expect(guidance.cover.state === 'rendered' ? guidance.cover.data.title : '').toBe(
      reportTitle(guidance.cover.state === 'rendered' ? guidance.cover.data.niche : '', 'guidance'),
    )
  })

  it('titles a measured report by what was counted, not by an outcome', () => {
    const measured = viewOf({ examples: [measuredExample] })

    expect(measured.standing).toBe('measured')
    expect(measured.cover.state === 'rendered' ? measured.cover.data.title : '').toContain(
      'What is getting views in',
    )
  })
})

/** V31-3. A count nobody can check is not a count. */
describe('the sources behind the count', () => {
  it('carries the sources the count counted', () => {
    const view = viewOf({})
    const metrics = view.scanMetrics

    expect(metrics.state).toBe('rendered')
    if (metrics.state !== 'rendered') return

    expect(metrics.data.sources).toHaveLength(metrics.data.sourcesConsulted)
    expect(metrics.data.sources[0]?.url).toBe('https://realsite.test/g')
  })

  it('keeps the list and the number in step for any number of sources', () => {
    const three = [
      { title: 'One', url: 'https://a.test/1', domain: 'a.test', kind: 'guide' as const },
      { title: 'Two', url: 'https://b.test/2', domain: 'b.test', kind: 'post' as const },
      { title: 'Three', url: 'https://c.test/3', domain: 'c.test', kind: 'guide' as const },
    ]
    const metrics = viewOf({ sourcesUsed: three }).scanMetrics

    expect(metrics.state).toBe('rendered')
    if (metrics.state !== 'rendered') return

    // Not just the same length — the same entries. A filtered or re-ordered
    // copy would make the printed number unverifiable again, which is the
    // whole defect.
    expect(metrics.data.sourcesConsulted).toBe(3)
    expect(metrics.data.sources).toEqual(three)
  })
})
