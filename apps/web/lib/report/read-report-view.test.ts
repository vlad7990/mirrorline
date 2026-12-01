/**
 * The reader's wiring, and the property that matters most about it: **reading a
 * report cannot spend money** (D168).
 *
 * ============================================================================
 * Two kinds of assertion, and the first one is structural
 * ============================================================================
 *
 * This file used to mock a provider and a database, because `readReportView`
 * reached for both. It no longer reaches for either, so there is nothing to
 * mock — and the strongest available assertion is that the module *cannot*
 * reach them. `the read path cannot spend money` walks the real import graph,
 * the way `copilot/server-only.test.ts` does, and fails if anything this module
 * imports at any depth can reach the SDK chokepoint.
 *
 * A behavioural test — "it did not call the provider in this scenario" — is
 * weaker: it proves one path on one day. The graph assertion proves there is no
 * path at all, including the one somebody adds next month.
 *
 * The second kind is ordinary: given stored assessments the verdicts come out
 * right, and given stale ones they do not come out at all.
 */

import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

import {
  APPROVED_FACTS,
  EMPTY_PROFILE,
  FORCE_FREE_TRAINER,
  assessmentWith,
  briefWith,
} from '../compliance/brand-fixtures'
import { brandRequirementsFor } from '../compliance/brand-requirements'
import type { StoredBrandAssessment } from '../compliance/brand-validation'
import { revisionFor } from '../compliance/brand-validation'
import type { NicheReportFindings } from '../niche-scan/report'
import type { VideoIdea } from '../scripts/video-idea'
import { buildImportGraph } from '../testing/import-graph'
import type { ClientProfile } from '../workspace/client-profile'
import type { StoredNicheReport } from '../workspace/read-niche-report'

import { readReportView } from './read-report-view'

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

function findings(ideas: readonly VideoIdea[]): NicheReportFindings {
  return {
    topFormats: [
      {
        name: 'The correction',
        whyItWorks: 'It answers the question owners actually ask.',
        beats: ['Hook', 'Setup', 'Payoff', 'Call to action'],
        fit: 9,
        fitReason: 'Force-free, matches her stated method.',
      },
    ],
    topHooks: [],
    topics: [],
    lengths: [],
    postingPatterns: [],
    examples: [],
    sourcesUsed: [],
    evidenceCaveat: null,
    firstVideos: ideas,
  }
}

function storedReport(ideas: readonly VideoIdea[]): StoredNicheReport {
  return {
    id: 'report-1',
    niche: 'independent dog trainers',
    status: 'complete',
    createdAt: '2026-11-30T09:00:00.000Z',
    completedAt: '2026-11-30T09:12:00.000Z',
    error: null,
    findings: findings(ideas),
  }
}

function request(ideas: readonly VideoIdea[], profile: ClientProfile = FORCE_FREE_TRAINER) {
  return { report: storedReport(ideas), profile, isSample: false }
}

/**
 * A stored assessment for one brief, at its current revision.
 *
 * Derived rather than hand-written: the whole mechanism turns on the digest
 * matching, so a test that typed a digest literal would be asserting against
 * its own typo.
 */
function storedFor(
  idea: VideoIdea,
  profile: ClientProfile = FORCE_FREE_TRAINER,
  overrides: Partial<StoredBrandAssessment> = {},
): StoredBrandAssessment {
  const requirements = brandRequirementsFor(profile, APPROVED_FACTS)

  return {
    ...revisionFor(idea, requirements),
    assessment: assessmentWith(),
    ...overrides,
  }
}

describe('the read path cannot spend money', () => {
  const GRAPH = buildImportGraph(WEB_ROOT)
  const MODULE = path.join(WEB_ROOT, 'lib/report/read-report-view.ts')
  const CHOKEPOINT = path.join(WEB_ROOT, 'lib/agents/anthropic-client.ts')
  const RUNNER = path.join(WEB_ROOT, 'lib/compliance/brand-validation-run.ts')

  test('the graph resolved, so a clean result means something', () => {
    // The guard against passing vacuously, in the shape `server-only.test.ts`
    // established: a walk that resolved nothing reports no violations and looks
    // identical to a clean result.
    expect(GRAPH.allFiles.length).toBeGreaterThan(200)
    expect(GRAPH.byFile.has(MODULE), 'the reader itself was not found').toBe(true)
    expect(GRAPH.byFile.has(CHOKEPOINT), 'the chokepoint was not found').toBe(true)
  })

  test('the reader cannot reach the SDK chokepoint, at any depth', () => {
    const reachable = [...GRAPH.reachableFrom(MODULE)].map(GRAPH.relative)

    expect(reachable).not.toContain(GRAPH.relative(CHOKEPOINT))
  })

  test('the validation runner can, which is what makes the absence meaningful', () => {
    // Somebody has to reach it, or the assertion above would hold just as well
    // for a typo in the path. The runner is the one module that should.
    const reachable = [...GRAPH.reachableFrom(RUNNER)].map(GRAPH.relative)

    expect(reachable).toContain(GRAPH.relative(CHOKEPOINT))
  })
})

describe('a stored assessment becomes a verdict', () => {
  test('brand-check-not-run is gone from the gate', () => {
    // Arrange
    const ideas = [
      briefWith({ formatName: 'The correction' }),
      briefWith({ formatName: 'The myth' }),
      briefWith({ formatName: 'The walkthrough' }),
    ]
    const stored = ideas.map((idea) => storedFor(idea))

    // Act
    const { snapshot } = readReportView({ ...request(ideas), stored })

    // Assert
    const failures = snapshot.guarantee.briefs.flatMap((brief) => brief.failures)
    expect(failures).not.toContain('brand-check-not-run')
  })

  test('a brief with no stored assessment is not-checked, never passed', () => {
    const ideas = [briefWith()]

    const { snapshot, reviewStates } = readReportView(request(ideas))

    const failures = snapshot.guarantee.briefs.flatMap((brief) => brief.failures)
    expect(failures).toContain('brand-check-not-run')
    expect(reviewStates[0]?.state).toBe('unvalidated')
    expect(snapshot.isPublishable).toBe(false)
  })

  test('an assessment stored under a different policy version is not used', () => {
    // The revision binding, in the direction that matters: a stored answer to a
    // question we no longer ask must not be reused.
    const idea = briefWith()
    const stale = storedFor(idea, FORCE_FREE_TRAINER, { policyVersion: '1999-01-01' })

    const { snapshot, reviewStates } = readReportView({ ...request([idea]), stored: [stale] })

    expect(snapshot.guarantee.briefs.flatMap((brief) => brief.failures)).toContain(
      'brand-check-not-run',
    )
    expect(reviewStates[0]?.state).toBe('stale')
    expect(reviewStates[0]?.staleness).toEqual(['policy-changed'])
  })

  test('an assessment stored for a different brief is not used for this one', () => {
    const mine = briefWith({ hook: 'Your dog ignores you at the park.' })
    const theirs = briefWith({ hook: 'A completely different opening line.' })

    const { reviewStates } = readReportView({ ...request([mine]), stored: [storedFor(theirs)] })

    // Not `stale`: nothing was ever stored for *this* text, so there is nothing
    // to say changed. Conflating the two would invent a history.
    expect(reviewStates[0]?.state).toBe('unvalidated')
    expect(reviewStates[0]?.staleness).toEqual([])
  })

  test('a profile with no brand data is reported as missing, not as a pass', () => {
    const idea = briefWith()

    const { snapshot } = readReportView({
      ...request([idea], EMPTY_PROFILE),
      stored: [storedFor(idea, EMPTY_PROFILE)],
    })

    const failures = snapshot.guarantee.briefs.flatMap((brief) => brief.failures)
    expect(failures).toContain('brand-check-not-run')
  })

  test('repeated reads of one report produce the same snapshot', () => {
    // The point of persisting. Two renders of one report id must not differ,
    // and before this they could: each ran its own model call.
    const ideas = [briefWith()]
    const stored = ideas.map((idea) => storedFor(idea))

    const first = readReportView({ ...request(ideas), stored })
    const second = readReportView({ ...request(ideas), stored })

    expect(JSON.stringify(second.snapshot)).toBe(JSON.stringify(first.snapshot))
  })
})

describe('the view it returns', () => {
  test('carries the client’s name and the stored scan date, unformatted', () => {
    const { view } = readReportView(request([briefWith()]))

    expect(view.cover.state).toBe('rendered')
    if (view.cover.state !== 'rendered') return

    expect(view.cover.data.brandName).toBe('Maya Torres Coaching')
    // As stored. Formatting is the renderer's job, and a date invented here
    // would date the research to the page view.
    expect(view.cover.data.scannedAt).toBe('2026-11-30T09:12:00.000Z')
  })

  test('the fit sentence on a format card is the scan’s own', () => {
    const { view } = readReportView(request([briefWith()]))

    expect(view.formatCards.state).toBe('rendered')
    if (view.formatCards.state !== 'rendered') return

    expect(view.formatCards.data[0]?.fitReason).toBe('Force-free, matches her stated method.')
  })

  test('the offer ladder stays held', () => {
    const { view } = readReportView(request([briefWith()]))

    expect(view.offerLadder.state).toBe('omitted')
  })

  test('the guarantee stays held unless the caller asks for it', () => {
    const { view } = readReportView(request([briefWith()]))

    expect(view.guarantee.state).toBe('omitted')
    if (view.guarantee.state === 'omitted') {
      expect(view.guarantee.reason).toBe('commercially-held')
    }
  })

  test('the guarantee renders for a caller authorised to show it', () => {
    const { view } = readReportView({ ...request([briefWith()]), guaranteeReleased: true })

    expect(view.guarantee.state).toBe('rendered')
  })

  test('holding the guarantee does not hold the gate', () => {
    const { view, snapshot } = readReportView(request([briefWith()]))

    expect(view.guarantee.state).toBe('omitted')
    expect(snapshot.isPublishable).toBe(false)
  })

  test('a report with no briefs still renders, with the section omitted', () => {
    const { view, reviewStates } = readReportView(request([]))

    expect(view.firstVideos.state).toBe('omitted')
    expect(reviewStates).toEqual([])
  })
})
