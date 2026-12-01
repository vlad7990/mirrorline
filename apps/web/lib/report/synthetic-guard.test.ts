/**
 * RD-10's detector.
 *
 * Two tests here matter more than the rest.
 *
 * `the real sample report is caught` runs the guard over `canned.ts`'s actual
 * exported sample rather than a hand-made imitation. A detector tested only
 * against fixtures written to be detected proves nothing about the artefact it
 * exists to catch.
 *
 * `a plausible invented URL is not caught` asserts the **limitation**, on
 * purpose. This gate cannot tell a real Instagram post from an imagined one,
 * and a reader who assumed otherwise would skip grounding. Writing the gap
 * down as a passing test is the only way it stays known.
 */

import { describe, expect, it } from 'vitest'

import { SAMPLE_REPORT } from '../niche-scan/canned'

import { findSyntheticContent, isFreeOfSyntheticContent, isReservedHost } from './synthetic-guard'

describe('reserved hosts', () => {
  it.each([
    'example.com',
    'EXAMPLE.COM',
    'example.net',
    'example.org',
    'localhost',
    'cdn.example.com',
    'deep.sub.example.com',
    'anything.example',
    'example.com.',
  ])('refuses %s', (host) => {
    expect(isReservedHost(host)).toBe(true)
  })

  it.each([
    'notexample.com',
    'example.community',
    'myexample.net',
    'instagram.com',
    'tiktok.com',
    '',
    '   ',
  ])('allows %s', (host) => {
    expect(isReservedHost(host)).toBe(false)
  })
})

describe('finding synthetic content', () => {
  it('finds nothing in a report built from real sources', () => {
    const clean = {
      findings: {
        examples: [
          { url: 'https://www.instagram.com/p/abc123/', whyItWorks: 'Opens on the correction.' },
        ],
      },
      briefs: [{ hook: 'Your dog is not being stubborn.' }],
    }

    expect(findSyntheticContent(clean)).toEqual([])
    expect(isFreeOfSyntheticContent(clean)).toBe(true)
  })

  it('catches an example.com citation and says where it was', () => {
    const findings = findSyntheticContent({
      briefs: [{ evidence: [{ sourceRef: 'https://example.com/post/1' }] }],
    })

    expect(findings).toHaveLength(1)
    expect(findings[0]?.reason).toBe('reserved-host')
    expect(findings[0]?.path).toBe('briefs[0].evidence[0].sourceRef')
  })

  it('catches a synthetic provenance marker and names the record, not the field', () => {
    // The whole row is the fixture, so reporting `...provenance` would send a
    // reader to the marker rather than to the evidence carrying it.
    const findings = findSyntheticContent({
      briefs: [{ evidence: [{ provenance: 'synthetic', observedAt: '2026-09-14' }] }],
    })

    expect(findings).toHaveLength(1)
    expect(findings[0]?.reason).toBe('synthetic-provenance')
    expect(findings[0]?.path).toBe('briefs[0].evidence[0]')
  })

  it('does not flag an observation date on its own', () => {
    // A date is not evidence of anything by itself — that is the whole hazard
    // this gate exists for. `observedAt` is only ever read with `provenance`.
    expect(findSyntheticContent({ evidence: [{ observedAt: '2026-09-14' }] })).toEqual([])
  })

  it('treats an observed provenance as fine', () => {
    expect(
      findSyntheticContent({ evidence: [{ provenance: 'observed', observedAt: '2026-11-04' }] }),
    ).toEqual([])
  })

  it('catches sample prose', () => {
    const findings = findSyntheticContent({
      findings: { sourcesUsed: [{ title: 'Sample data — no sources were consulted' }] },
    })

    expect(findings[0]?.reason).toBe('sample-phrase')
  })

  it('reports every offender rather than stopping at the first', () => {
    const findings = findSyntheticContent({
      briefs: [
        { evidence: [{ sourceRef: 'https://example.com/a' }] },
        { evidence: [{ sourceRef: 'https://example.org/b' }] },
      ],
    })

    expect(findings).toHaveLength(2)
    expect(findings.map((finding) => finding.path)).toEqual([
      'briefs[0].evidence[0].sourceRef',
      'briefs[1].evidence[0].sourceRef',
    ])
  })

  it('ignores credentials and ports when reading the host', () => {
    const findings = findSyntheticContent({ url: 'https://user:pw@example.com:8443/p/1' })

    expect(findings[0]?.reason).toBe('reserved-host')
  })

  it('survives a cycle rather than hanging', () => {
    // A guard that infinite-loops on malformed input is a guard that fails
    // open, because whoever hits it will reach for a way around it.
    const loop: Record<string, unknown> = { url: 'https://example.com/a' }
    loop.self = loop

    expect(findSyntheticContent(loop)).toHaveLength(1)
  })

  it('reads a bare string at the root', () => {
    expect(findSyntheticContent('https://example.com/a')[0]?.reason).toBe('reserved-host')
  })

  it('ignores numbers, booleans and nulls', () => {
    expect(findSyntheticContent({ views: 41_000, ok: true, missing: null })).toEqual([])
  })
})

describe('the real sample report is caught', () => {
  it('finds synthetic content in canned.ts own export', () => {
    // Not an imitation of the sample — the sample. If `canned.ts` is ever
    // rewritten with real-looking URLs, this fails, which is the notification
    // we want.
    const findings = findSyntheticContent(SAMPLE_REPORT)

    expect(findings.length).toBeGreaterThan(0)
    expect(isFreeOfSyntheticContent(SAMPLE_REPORT)).toBe(false)
  })

  it('catches both its hosts and its prose', () => {
    const reasons = new Set(findSyntheticContent(SAMPLE_REPORT).map((finding) => finding.reason))

    expect(reasons.has('reserved-host')).toBe(true)
    expect(reasons.has('sample-phrase')).toBe(true)
  })
})

describe('what this gate cannot do', () => {
  it('does not catch a plausible invented URL', () => {
    // Asserted deliberately. Nothing about this string is wrong, so no
    // structural check can refuse it — `brief-grounding.ts` is what refuses a
    // reference we cannot match to a source we hold. A reader who believed
    // this gate covered fabricated citations would skip the one that does.
    expect(findSyntheticContent({ sourceRef: 'https://instagram.com/p/never-existed' })).toEqual([])
  })
})
