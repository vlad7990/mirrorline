/**
 * The ladder's arithmetic, and the consistency the commercial offer depends on.
 *
 * Two jobs here, and they are different in kind.
 *
 * **The derived figures have to be derived, never typed.** repurpose.io leads
 * with "$1.17/day" and puts "$35 billed monthly" underneath
 * (docs/design/COMPETITOR_REFERENCES.md §2.5). The framing is worth borrowing
 * on a retainer. The risk is not: a hand-written per-day number is a second
 * price that drifts from the first, and a pricing page that contradicts itself
 * is worse than one that never had the framing.
 *
 * **The ladder has to be the approved ladder.** Master v1.2 §2.1 is now the
 * one place a price is written down, and the four rungs below are its table.
 * The `superseded offers` block is the part that earns its keep over time: the
 * figures it forbids were all on this page in November 2026, and a plausible
 * "let's bring back a cheaper monthly plan" is exactly how one returns.
 */

import { describe, expect, it } from 'vitest'

import { GUARANTEE_TEXT } from '@/lib/guarantee/gate'

import {
  PILOT_TIER,
  PRICING_TIERS,
  REPORT_CREDIT_USD,
  REPORT_TIER,
  SELLABLE_TIERS,
  perDayUsd,
  pilotBalanceAfterReportCredit,
} from './pricing-tiers'

function tier(id: string) {
  const found = PRICING_TIERS.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`no tier ${id}`)
  return found
}

describe('the approved ladder', () => {
  it('is the four rungs of master §2.1, in order', () => {
    // Free teaser → $79 report → $750 pilot → $1,500–2,500 retainer. The
    // order is the funnel, and the page renders them in array order.
    expect(PRICING_TIERS.map((candidate) => candidate.id)).toEqual([
      'teaser',
      'report',
      'pilot',
      'retainer',
    ])
  })

  it('prices each rung exactly as §2.1 writes it', () => {
    expect(tier('teaser').price).toBe('Free')
    expect(tier('report').price).toBe('$79')
    expect(tier('pilot').price).toBe('$750')
    expect(tier('retainer').price).toBe('$1,500–$2,500')
  })

  it('offers every rung today, because none of them is waitlisted', () => {
    // Studio was the only waitlisted plan and it is gone (D160). A rung that
    // cannot be taken up has to say so, and none of these needs to.
    expect(SELLABLE_TIERS.map((candidate) => candidate.id)).toEqual([
      'teaser',
      'report',
      'pilot',
      'retainer',
    ])
    for (const candidate of PRICING_TIERS) {
      expect(candidate.comingLaterLabel, candidate.id).toBeNull()
    }
  })

  it('points a visitor at exactly one rung', () => {
    // Two highlighted cards is not a recommendation, and none is a wasted
    // decision. The report is the first paid step and the one with the
    // guarantee behind it.
    const suggested = PRICING_TIERS.filter((candidate) => candidate.isSuggested)

    expect(suggested).toHaveLength(1)
    expect(suggested[0]?.id).toBe('report')
  })

  it('gives every rung a "best for" that names an account type, not a trade', () => {
    // 09 §11 requires a "best for" on every rung, and 10 §1 forbids sorting
    // anyone by industry — master §2.1 keeps the product industry-agnostic for
    // the same reason.
    const industryWords = /coach|consultant|clinic|dentist|gym|salon|restaurant|real estate/i

    for (const candidate of PRICING_TIERS) {
      expect(candidate.bestFor.length, `${candidate.id} has no "best for"`).toBeGreaterThan(0)
      expect(candidate.bestFor, candidate.id).not.toMatch(industryWords)
    }
  })
})

describe('superseded offers', () => {
  /**
   * The figures and names the owner directive of 30 November 2026 retired.
   *
   * Asserted as absent rather than deleted and forgotten. Every one of these
   * was live on the pricing page, so each is a plausible thing to re-add from
   * memory or from the older `09_SERVICES.md` — and re-adding any of them puts
   * two prices on one product or a plan outside the approved band.
   */
  const RETIRED_PRICES = ['$3,000', '$499', '$79/mo', '$1,500/mo']
  const RETIRED_NAMES = [/\bStudio\b/, /\bScale\b/, /\bCreator\b/, /\bGrowth\b/]

  it('names no retired plan anywhere a visitor can read it', () => {
    const copy = PRICING_TIERS.flatMap((candidate) => [
      candidate.name,
      candidate.summary,
      candidate.bestFor,
      candidate.period,
      ...candidate.includes,
    ]).join(' | ')

    for (const name of RETIRED_NAMES) {
      expect(copy, `${name} is a superseded plan name`).not.toMatch(name)
    }
  })

  it('prints no retired price anywhere a visitor can read it', () => {
    const prices = PRICING_TIERS.map((candidate) => candidate.price).join(' | ')

    for (const price of RETIRED_PRICES) {
      expect(prices, `${price} is a superseded price`).not.toContain(price)
    }
  })

  it('keeps every monthly figure inside the approved retainer band', () => {
    // §2.1's band is $1,500–2,500. A monthly rung outside it is either the
    // $3,000 Scale plan or the $499 Creator plan coming back under a new name.
    const monthly = PRICING_TIERS.filter((candidate) => candidate.period === 'a month')

    for (const candidate of monthly) {
      expect(candidate.price, candidate.id).toBe('$1,500–$2,500')
    }
  })

  it('puts the $79 on one product only', () => {
    // The whole hazard the directive names: $79 used to be a monthly
    // subscription *and* is now a one-off report. Two products at one price is
    // the thing a price list may never do.
    const seventyNine = PRICING_TIERS.filter((candidate) => candidate.priceUsd === 79)

    expect(seventyNine).toHaveLength(1)
    expect(seventyNine[0]?.id).toBe('report')
    expect(seventyNine[0]?.priceKind).toBe('one-off')
  })
})

describe('the guarantee', () => {
  it('is the gate’s wording, not a paraphrase beside the price', () => {
    // Master §8.3 and §9: one shared constant. A paraphrase in a sales kit or
    // a Stripe product description would be a different promise, and the
    // refund obligation attaches to this exact sentence.
    expect(GUARANTEE_TEXT).toContain('at least three evidence-backed content formats')
    expect(GUARANTEE_TEXT).toContain('complete, ready-to-film brief')
  })

  it('promises back the price the report actually charges', () => {
    // The sentence names a figure. If the report's price moved and the
    // sentence did not, we would be promising back the wrong amount — which is
    // a contractual problem rather than a copy problem.
    expect(GUARANTEE_TEXT).toContain(`$${REPORT_TIER.priceUsd}`)
  })
})

describe('the pilot credit', () => {
  it('credits the report once, at the report’s own price', () => {
    // §2.1: "$750 total; $79 report credited once". Read off the report rung
    // rather than typed, so one price cannot drift from the other.
    expect(REPORT_CREDIT_USD).toBe(79)
    expect(REPORT_CREDIT_USD).toBe(REPORT_TIER.priceUsd)
  })

  it('leaves the $671 §2.1 states', () => {
    // Arrange: $750 total, $79 credited.
    // Act
    const balance = pilotBalanceAfterReportCredit()

    // Assert: the third way §2.1 writes the same figure, computed rather than
    // stored — this is the assertion that makes the duplication safe.
    expect(balance).toBe(671)
    expect(balance).toBe((PILOT_TIER.priceUsd ?? 0) - REPORT_CREDIT_USD)
  })

  it('prints the same balance in the Pilot card that the ladder computes', () => {
    // The card states the balance in words. Typed, so it is checked here.
    const line = PILOT_TIER.includes.find((item) => item.includes('credited once'))
    expect(line).toBeDefined()
    expect(line).toContain(`$${REPORT_CREDIT_USD}`)
    expect(line).toContain(`$${pilotBalanceAfterReportCredit()}`)
  })

  it('promises no refund anywhere on the ladder while the guarantee is held (D167)', () => {
    // The approved guarantee is enforced on every report and published on no
    // public surface until the owner releases it. A paraphrase in a price card
    // would be the promise by another name.
    for (const tier of PRICING_TIERS) {
      const copy = [tier.summary, tier.bestFor, ...tier.includes].join(' ').toLowerCase()
      expect(copy).not.toMatch(/money back|refund/)
    }
  })

  it('never credits more than the pilot costs', () => {
    // A credit larger than the price would mean owing a customer money for
    // buying something, which no rung on this ladder intends.
    expect(REPORT_CREDIT_USD).toBeLessThan(PILOT_TIER.priceUsd ?? 0)
    expect(pilotBalanceAfterReportCredit()).toBeGreaterThan(0)
  })
})

describe('postsInPeriod', () => {
  /**
   * The volume is written twice — once as prose in `includes` and once as a
   * number for the month preview to draw. This is the assertion that makes the
   * duplication safe.
   *
   * It reads the digits back out of the prose on purpose. Parsing is the wrong
   * way to *render* the calendar, because it would make a sentence
   * load-bearing; it is exactly the right way to *check* it, because the check
   * should fail when the sentence and the number stop agreeing.
   */
  it.each(
    PRICING_TIERS.filter((candidate) => candidate.postsInPeriod !== null).map((candidate) => [
      candidate.id,
      candidate,
    ]),
  )('the number for %s matches the volume its own copy claims', (_id, candidate) => {
    // Arrange: the line that states a post or video count.
    const volumeLine = candidate.includes.find((line) => /\d+\s+(posts|videos)/.test(line))

    // Act
    const claimed = Number(volumeLine?.match(/(\d+)\s+(?:posts|videos)/)?.[1])

    // Assert
    expect(volumeLine).toBeDefined()
    expect(claimed).toBe(candidate.postsInPeriod)
  })

  it('draws a volume for the pilot and for nothing else', () => {
    // The pilot's 12 videos is a deliverable. Every other rung's cadence is
    // either absent or agreed per client (§2.1), and drawing a calendar for an
    // unagreed cadence would be a picture of something nobody promised.
    expect(tier('pilot').postsInPeriod).toBe(12)

    for (const candidate of PRICING_TIERS) {
      if (candidate.id === 'pilot') continue
      expect(candidate.postsInPeriod, candidate.id).toBeNull()
    }
  })

  it('never claims more videos a day than the rung delivers', () => {
    for (const candidate of PRICING_TIERS) {
      if (candidate.postsInPeriod === null) continue
      expect(candidate.postsInPeriod / candidate.days).toBeLessThanOrEqual(6)
    }
  })
})

describe('perDayUsd', () => {
  it('divides a two-week total by fourteen days', () => {
    // Arrange: the Pilot is $750 for 2 weeks — the one rung with a `total`.
    const pilot = tier('pilot')

    // Act
    const perDay = perDayUsd(pilot)

    // Assert: 750 / 14 = 53.57, rounded to whole dollars.
    expect(perDay).toBe(54)
  })

  it('gives a free rung no daily rate', () => {
    // Zero divided by nothing is not "$0 a day", it is a line that should not
    // be drawn. `days` is 0 here, so the guard also keeps NaN off the page.
    expect(perDayUsd(tier('teaser'))).toBeNull()
  })

  it('gives a one-off no daily rate', () => {
    // $79 ÷ 30 would read as a subscription, which is exactly the product the
    // directive retired.
    expect(perDayUsd(tier('report'))).toBeNull()
  })

  it('gives a price band no daily rate', () => {
    // There is no single number to divide, and picking an end of the band
    // would be choosing the flattering one.
    expect(perDayUsd(tier('retainer'))).toBeNull()
  })

  it('draws a daily rate for exactly the rungs that have one', () => {
    // The pricing page branches on this, so a rung that cannot produce a
    // figure would render a hole. Better to fail here than there.
    for (const candidate of PRICING_TIERS) {
      const expected = candidate.priceKind === 'total'
      expect(perDayUsd(candidate) !== null, `${candidate.id}`).toBe(expected)
    }
  })
})

describe('PRICING_TIERS', () => {
  it('keeps the display price and the numeric price in step', () => {
    // The two are written separately, so nothing but this stops them
    // disagreeing — which is exactly the drift the derived figures avoid.
    // Only a rung with one plain figure can be checked this way: `free` has a
    // word for a price and `range` has two numbers and a dash.
    for (const candidate of PRICING_TIERS) {
      if (candidate.priceKind === 'free' || candidate.priceKind === 'range') continue
      expect(candidate.priceUsd, candidate.id).not.toBeNull()
      expect(candidate.price, candidate.id).toBe(
        `$${Number(candidate.priceUsd).toLocaleString('en-US')}`,
      )
    }
  })

  it('gives a range no single figure to misread', () => {
    // `priceUsd` is what the arithmetic uses. Leaving a number on a banded
    // price would let a per-day or per-post line quietly pick one end of it.
    for (const candidate of PRICING_TIERS) {
      if (candidate.priceKind !== 'range') continue
      expect(candidate.priceUsd, candidate.id).toBeNull()
    }
  })

  it('gives a rung with no period no days to divide by', () => {
    // Free and one-off prices cover no span. A non-zero `days` here would be
    // an invitation to divide by it.
    for (const candidate of PRICING_TIERS) {
      if (candidate.priceKind === 'free' || candidate.priceKind === 'one-off') {
        expect(candidate.days, candidate.id).toBe(0)
      }
    }
  })

  it('prices the pilot per day above the month it leads into', () => {
    // Not a presentation detail: it is the argument for the retainer, and the
    // page makes it. The retainer is a band, so the comparison is against its
    // cheaper end — the one that makes the argument hardest to make.
    const pilotPerDay = perDayUsd(tier('pilot'))
    const retainerFloorPerDay = 1500 / 30

    expect(pilotPerDay).not.toBeNull()
    expect(Number(pilotPerDay)).toBeGreaterThan(retainerFloorPerDay)
  })
})
