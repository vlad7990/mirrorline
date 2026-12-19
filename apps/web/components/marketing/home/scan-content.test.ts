/**
 * The free scan, as every page describes it (D177).
 *
 * Master v1.2 §2.1: a one-page PDF with up to three evidence-backed format
 * opportunities, one complete recipe and one recommendation. The site used to
 * promise "five to ten recipes ranked by views per follower", which the scan
 * neither produces nor measures.
 */

import { describe, expect, test } from 'vitest'

import { PAGE_CTAS, type PageCtaContent } from '../kit/page-cta-content'

import { FREE_SCAN_DELIVERABLE, FREE_SCAN_TURNAROUND, SCAN_STEPS } from './problem-content'

describe('the free scan', () => {
  test('promises the teaser master §2.1 defines, and no more', () => {
    expect(FREE_SCAN_DELIVERABLE).toContain('one-page PDF')
    expect(FREE_SCAN_DELIVERABLE).toContain('up to three')
    expect(FREE_SCAN_DELIVERABLE).toContain('one complete sample recipe')
  })

  test('states a turnaround in business days', () => {
    expect(FREE_SCAN_TURNAROUND).toMatch(/business days/)
  })

  test('never claims a ranking the scan does not measure', () => {
    const copy = SCAN_STEPS.map((step) => `${step.title} ${step.body}`).join(' ').toLowerCase()
    expect(copy).not.toContain('views per follower')
    expect(copy).not.toMatch(/five to ten/)
  })

  test('the scan page closes on the $79 report, every other page on the pilot', () => {
    for (const [key, cta] of Object.entries(PAGE_CTAS) as [string, PageCtaContent][]) {
      expect(cta.step ?? 'pilot', key).toBe(key === 'niche-scan' ? 'report' : 'pilot')
    }
  })
})
