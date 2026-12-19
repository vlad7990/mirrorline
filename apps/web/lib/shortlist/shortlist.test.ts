import { describe, expect, test } from 'vitest'

import { SAMPLE_REPORT } from '../niche-scan/canned'
import type { NicheReportFindings } from '../niche-scan/report'

import {
  SAMPLE_RECIPE,
  SHORTLIST_FORMATS_MAX,
  shortfallNote,
  shortlistFromFindings,
} from './shortlist'

const sample = shortlistFromFindings({
  findings: SAMPLE_REPORT,
  preparedFor: 'a fictional two-person bookkeeping practice',
  isSample: true,
})

describe('the Niche Shortlist', () => {
  test('names at most three formats, each with a linked public post', () => {
    expect(sample.formats.length).toBeGreaterThan(0)
    expect(sample.formats.length).toBeLessThanOrEqual(SHORTLIST_FORMATS_MAX)
    for (const format of sample.formats) {
      expect(format.evidence.url).toMatch(/^https:\/\//)
    }
  })

  test('gives the what, never the how: no beats for the client’s own formats', () => {
    // The beats are the brief, and the brief is the $79 report.
    for (const format of sample.formats) {
      expect(Object.keys(format)).not.toContain('beats')
      expect(format.whyRising).not.toMatch(/\n/)
    }
  })

  test('its sample recipe is never one of the client’s formats', () => {
    const names = SAMPLE_REPORT.topFormats.map((format) => format.name)
    expect(names).not.toContain(sample.sampleRecipe.name)
    expect(sample.sampleRecipe).toBe(SAMPLE_RECIPE)
  })

  test('claims no figure the report cannot substantiate (D164)', () => {
    const text = JSON.stringify(sample)
    expect(text).not.toMatch(/viewsPerFollower|"views"|\bfit\b/)
  })

  test('picks the best-fitting format it kept, with the scan’s own reason', () => {
    expect(sample.pick?.formatName).toBe('Myth vs fact')
    expect(sample.pick?.why).toBeTruthy()
  })

  test('is dated by the posts it holds, not by the page view', () => {
    expect(sample.observedThrough).toBe('2026-11-09')
  })

  test('leaves out a format it cannot show proof for, and says so', () => {
    const withoutProof: NicheReportFindings = {
      ...SAMPLE_REPORT,
      examples: SAMPLE_REPORT.examples.filter((example) => example.formatName === 'Myth vs fact'),
    }
    const thin = shortlistFromFindings({
      findings: withoutProof,
      preparedFor: 'anyone',
      isSample: true,
    })
    expect(thin.formats.map((format) => format.name)).toEqual(['Myth vs fact'])
    expect(shortfallNote(thin)).toMatch(/one format/)
    expect(shortfallNote(sample)).toBeNull()
  })

  test('with no proof at all, it names nothing and picks nothing', () => {
    const empty = shortlistFromFindings({
      findings: { ...SAMPLE_REPORT, examples: [] },
      preparedFor: 'anyone',
      isSample: true,
    })
    expect(empty.formats).toEqual([])
    expect(empty.pick).toBeNull()
    expect(empty.observedThrough).toBeNull()
    expect(shortfallNote(empty)).toMatch(/names none/)
  })
})
