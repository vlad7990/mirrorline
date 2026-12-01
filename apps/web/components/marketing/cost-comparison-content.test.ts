/**
 * The cost comparison, held to the two things that make it publishable.
 *
 * **Every market range still says what the source says.** The figures live in
 * `docs/specs/11 §2a` with a URL and a date beside each one, and this file
 * asserts the page's copy of them is the same string. A range that drifts
 * from its source is an invented figure with a citation attached, which is
 * worse than no citation at all.
 *
 * **Our own figure is arithmetic, not copy.** It is `price ÷ posts` off
 * `pricing-tiers.ts`, so the comparison cannot disagree with the price list
 * two sections above it on the same page.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

import { BANNED_PATTERNS, stripComments } from '../../lib/copy/banned-phrases'
import {
  COST_ROUTES,
  ourRangeLabel,
  ourRowNote,
  perPostLadder,
  perPostUsd,
} from './cost-comparison-content'
import { PRICING_TIERS } from './pricing-tiers'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const RESEARCH = readFileSync(path.join(REPO_ROOT, 'docs/specs/11_MARKET_RESEARCH.md'), 'utf8')

/** Just §2a, so a figure elsewhere in the file cannot satisfy the check. */
const BENCHMARKS = RESEARCH.slice(
  RESEARCH.indexOf('## 2a.'),
  RESEARCH.indexOf('## 3. How the platforms rank'),
)

describe('the market ranges', () => {
  test('the section they come from exists, so this test is reading something', () => {
    expect(BENCHMARKS.length).toBeGreaterThan(500)
    expect(BENCHMARKS).toContain('Cost benchmarks')
  })

  test('every route quotes its range exactly as the source records it', () => {
    for (const route of COST_ROUTES) {
      expect(BENCHMARKS, `${route.id}: ${route.range} is not in 11 §2a`).toContain(route.range)
    }
  })

  test('every route says what it buys and what it leaves undone', () => {
    // A price with no "and then what" is the comparison this page exists to
    // avoid: five numbers, no argument, and the smallest one wins.
    for (const route of COST_ROUTES) {
      expect(route.buys.length).toBeGreaterThan(30)
      expect(route.leavesUndone.length).toBeGreaterThan(30)
    }
  })

  test('names categories and never a company', () => {
    const brands = BANNED_PATTERNS.find((pattern) => pattern.id === 'competitor-brand')
    expect(brands, 'the competitor-brand pattern has been renamed').toBeDefined()

    const copy = stripComments(
      COST_ROUTES.map((route) => `${route.label} ${route.buys} ${route.leavesUndone}`).join('\n'),
    )
    expect(brands?.pattern.test(copy)).toBe(false)
  })

  test('shows the whole band, including the end that beats us', () => {
    // $20 a clip is cheaper than any plan of ours per post, and the row says
    // so rather than quoting the top of the range.
    const freelancer = COST_ROUTES.find((route) => route.id === 'freelancer')
    expect(freelancer?.range).toContain('$20')
  })
})

describe('our own figure', () => {
  test('is the plan price divided by the posts it delivers', () => {
    for (const tier of PRICING_TIERS) {
      const expected =
        tier.priceUsd === null || tier.postsInPeriod === null
          ? null
          : Math.round(tier.priceUsd / tier.postsInPeriod)
      expect(perPostUsd(tier), tier.name).toBe(expected)
    }
  })

  test('skips every rung with no volume to divide', () => {
    // Under the v1.2 ladder (D160) the pilot is the only rung with a video
    // count: the teaser is free, the report is research rather than video, and
    // the retainer's cadence is agreed per client. A per-video price for any of
    // those would be a number about something nobody has agreed.
    for (const tier of PRICING_TIERS) {
      if (tier.id === 'pilot') continue
      expect(perPostUsd(tier), tier.name).toBeNull()
      expect(perPostLadder().some((entry) => entry.name === tier.name), tier.name).toBe(false)
    }
  })

  test('the ladder runs cheapest first and the label matches its ends', () => {
    const ladder = perPostLadder()

    // One rung has a figure today, so the label is the singular form rather
    // than a range. The sort is still asserted, because adding a second priced
    // rung must not need this test rewritten to stay honest.
    expect(ladder.length).toBeGreaterThanOrEqual(1)

    const sorted = [...ladder].sort((a, b) => a.usd - b.usd)
    expect(ladder).toEqual(sorted)

    const cheapest = sorted[0]
    const dearest = sorted[sorted.length - 1]
    expect(ourRangeLabel()).toBe(
      cheapest?.usd === dearest?.usd
        ? `$${cheapest?.usd} a post`
        : `$${cheapest?.usd} to $${dearest?.usd} a post`,
    )
  })

  test('the note names the rung its figure belongs to', () => {
    // It reads the rung off the arithmetic rather than off `isSuggested`
    // (D160): the suggested rung is the report, which has no videos to divide.
    const priced = PRICING_TIERS.find((tier) => perPostUsd(tier) !== null)
    expect(priced, 'no rung has a per-video figure').toBeDefined()
    if (!priced) return

    const note = ourRowNote()
    expect(note).toContain(priced.name)
    expect(note).toContain(`$${perPostUsd(priced)}`)
  })

  test('admits the pilot is the dearest per video rather than hiding it', () => {
    // There is no second priced rung left to undercut it, so the honest
    // version of the old claim is that the pilot is the dearest *and why* —
    // twelve videos is a small number to divide by.
    const pilot = PRICING_TIERS.find((tier) => tier.id === 'pilot')
    expect(pilot, 'the pilot has gone').toBeDefined()
    if (!pilot) return

    const pilotPost = perPostUsd(pilot)
    expect(pilotPost).not.toBeNull()

    const ladder = perPostLadder()
    expect(Math.max(...ladder.map((entry) => entry.usd))).toBe(pilotPost)

    const note = ourRowNote().toLowerCase()
    expect(note).toContain('pilot')
    expect(note).toContain('dearest')
  })
})
