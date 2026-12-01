/**
 * The four offers, transcribed from Master Architecture v1.2 §2.1, which is
 * now the one place a price is written down.
 *
 * One source for the landing-page teaser and the pricing page, so the two can
 * never drift. docs/design/STITCH_REVIEW.md item 5 rules out Stitch's figures
 * ($650 / $3,200) and its "Save 20%" annual toggle: there is no annual price.
 *
 * ============================================================================
 * What changed in v1.2, and why five plans became four rungs (D160)
 * ============================================================================
 *
 * This file used to hold five monthly plans drawn from `09_SERVICES.md` §11.
 * Master v1.2 §2.1 replaces them with a four-rung ladder, and the owner
 * directive of 30 November 2026 names most of the removals explicitly:
 *
 * - **Studio, $79/mo on a waitlist — gone.** The $79 is now a *one-off report*,
 *   not a subscription. Keeping both would put the same figure on two different
 *   products, which is the one thing a price list may never do.
 * - **Scale, $3,000/mo — gone.** Superseded by name. The retainer band tops out
 *   at $2,500.
 * - **Creator, $499/mo — gone.** *Not* named in the directive's superseded
 *   list, and removed anyway: §2.1's table is the complete ladder, and a
 *   $499 monthly plan sits below the $1,500–2,500 retainer band it would have
 *   to belong to. Judged a conflict under "§2.1 supersedes conflicting legacy
 *   commercial policies" rather than an omission — written up in D160 so the
 *   reasoning is reviewable and the decision is Vlad's to reverse.
 * - **The posting volumes — gone.** "90 posts a month (3 a day)", "3 platforms"
 *   and "scheduling" were promises to publish. §2.1 authorises *approved file
 *   delivery until publishing is authorised*, so the retainer now says what it
 *   actually is: volume and cadence agreed with the client. The Pilot keeps a
 *   count — 12 videos — because 12 videos is a deliverable, not a posting rate.
 *
 * The long-form YouTube add-on (09 §11) is untouched: it is an add-on rather
 * than a rung, it is already a waitlist, and it already says YouTube stays
 * private until Google approves our app.
 */

import { GUARANTEE_TEXT } from '@/lib/guarantee/gate'

/**
 * What kind of figure `price` is, stated rather than inferred.
 *
 * Every derived number on the pricing page branches on this. The alternative
 * was inferring it from `priceUsd === null`, which conflates three unrelated
 * situations — free, one-off and a range — and silently gave two of them the
 * behaviour of the third.
 *
 * - `free` — no figure. An email, not a payment.
 * - `one-off` — bought once. A per-day price would imply a subscription.
 * - `total` — a single figure covering a stated number of days.
 * - `range` — a band to be agreed. There is no one number to divide.
 */
export type PriceKind = 'free' | 'one-off' | 'total' | 'range'

export interface PricingTier {
  readonly id: string
  readonly name: string
  /** The price exactly as master §2.1 writes it. */
  readonly price: string
  /**
   * The same figure as a number, for the arithmetic. `null` where there is no
   * single figure — a range. A test asserts the two never disagree.
   */
  readonly priceUsd: number | null
  readonly priceKind: PriceKind
  /**
   * How many days `price` covers, and the denominator for the per-day line.
   * `0` where the price covers no period: free, or bought once.
   */
  readonly days: number
  /** What the price buys, e.g. "for 2 weeks" or "a month". */
  readonly period: string
  /** One line on what the rung does. */
  readonly summary: string
  /**
   * Who it suits, from 13 §1 — an **account type**, never an industry.
   * A test asserts no trade is named in one.
   */
  readonly bestFor: string
  readonly includes: readonly string[]
  /**
   * How many videos the rung delivers across its `days`, for the month
   * preview on /pricing (19 v2 ★3).
   *
   * A typed number beside the prose rather than a number parsed out of it; a
   * test asserts the two never disagree.
   *
   * `null` on every rung but the Pilot, and that is the point. A calendar of
   * posts drawn for the retainer would be a picture of a cadence nobody has
   * agreed yet, and §2.1 is explicit that the cadence is agreed per client.
   */
  readonly postsInPeriod: number | null
  /** The report is the rung we point a visitor at first. */
  readonly isSuggested: boolean
  /**
   * Set where a rung cannot be taken up today. Nothing on the approved ladder
   * is waitlisted, so this is `null` throughout — kept because the add-on
   * shape still needs it and a future rung may.
   */
  readonly comingLaterLabel: string | null
}

export const PRICING_TIERS: readonly PricingTier[] = [
  {
    id: 'teaser',
    name: 'Free teaser',
    price: 'Free',
    priceUsd: 0,
    priceKind: 'free',
    days: 0,
    period: 'one page',
    summary:
      'A one-page look at what we found in your niche. We ask for an email, and nothing else.',
    bestFor: 'Anyone deciding whether the research is worth paying for.',
    includes: [
      'A one-page branded PDF — no watermark, no expiry',
      'Three evidence-backed format opportunities, where the evidence supports three',
      'One complete sample recipe',
      'One recommendation written for your account',
    ],
    postsInPeriod: null,
    isSuggested: false,
    comingLaterLabel: null,
  },
  {
    id: 'report',
    name: 'Niche Scan report',
    price: '$79',
    priceUsd: 79,
    priceKind: 'one-off',
    days: 0,
    period: 'one-off',
    summary:
      'The full research, as a PDF and a walkthrough. Three formats you can film, or your money back.',
    bestFor: 'A business that wants the plan before it buys the production.',
    includes: [
      'Three evidence-backed formats, each with a complete ready-to-film brief',
      'A 15-minute walkthrough',
      'The PDF, in 24–48 hours',
      'Observed posts and industry guidance kept apart, and gaps named',
    ],
    postsInPeriod: null,
    isSuggested: true,
    comingLaterLabel: null,
  },
  {
    id: 'pilot',
    name: 'Pilot',
    price: '$750',
    priceUsd: 750,
    priceKind: 'total',
    days: 14,
    period: 'for 2 weeks',
    summary: 'A short, paid trial. You see real videos before you commit to a month.',
    bestFor: 'A business trying us out, on a new or an existing account.',
    includes: [
      '12 videos',
      'The Niche Scan report',
      'A posting schedule to work to',
      'Two weeks of production, from the day your footage is usable',
      'Delivered as approved files while publishing is still being authorised',
    ],
    postsInPeriod: 12,
    isSuggested: false,
    comingLaterLabel: null,
  },
  {
    id: 'retainer',
    name: 'Retainer',
    price: '$1,500–$2,500',
    // A band, not a figure. Nothing is divided by a range, so no per-day or
    // per-post line is drawn for this rung at all.
    priceUsd: null,
    priceKind: 'range',
    days: 30,
    period: 'a month',
    summary: 'Done-for-you content, month to month, at a volume we agree with you.',
    bestFor: 'A business that has seen the pilot and wants it to keep going.',
    includes: [
      'Volume and cadence agreed with you, in writing',
      'The seven agents, the Originality Gate and the approvals queue',
      'The weekly Results Ledger against your own goal',
      'No credits, and no growth guarantee',
    ],
    postsInPeriod: null,
    isSuggested: false,
    comingLaterLabel: null,
  },
]

function tierById(id: string): PricingTier {
  const found = PRICING_TIERS.find((tier) => tier.id === id)
  if (!found) throw new Error(`no pricing tier "${id}"`)
  return found
}

/** The report, as the rung the guarantee and the Pilot credit both refer to. */
export const REPORT_TIER = tierById('report')

/** The pilot, as the rung the credit is applied against. */
export const PILOT_TIER = tierById('pilot')

/**
 * The approved guarantee, re-exported from the gate that enforces it.
 *
 * Master §8.3 and §9 require the sentence rendered from one shared constant,
 * and the gate is the right home for it: the module that decides whether we
 * kept the promise is the module that owns its wording. Re-exported here so a
 * marketing page never has to reach past the price list for the sentence that
 * sits beside the price.
 */
export { GUARANTEE_TEXT }

/**
 * What the $79 report is worth against a Pilot, once.
 *
 * Read off the report rung rather than typed. The whole hazard here is two
 * numbers for one price: §2.1 writes "$750 total; $79 report credited once"
 * and "$671 remaining if eligible report purchased", which is the same figure
 * written three ways. Only the first two are stored; the third is computed.
 */
export const REPORT_CREDIT_USD: number = REPORT_TIER.priceUsd ?? 0

/**
 * What is left of the Pilot after the report credit — $671.
 *
 * Derived, so the page cannot print a balance that disagrees with the two
 * prices above it. §2.1: the credit applies **once**, and only where an
 * eligible report was actually bought. This function answers "how much is
 * left"; whether a given customer is eligible is not a question a price list
 * can answer, and it is deliberately not asked here.
 */
export function pilotBalanceAfterReportCredit(): number {
  const pilotPrice = PILOT_TIER.priceUsd
  if (pilotPrice === null) return 0
  return pilotPrice - REPORT_CREDIT_USD
}

/**
 * What a rung costs per day, to the nearest dollar, or `null` where a per-day
 * figure would say something untrue.
 *
 * repurpose.io leads with the daily figure and puts the billed amount
 * underneath (docs/design/COMPETITOR_REFERENCES.md §2.5), which suits a
 * retainer: $1,500 a month is a decision, $50 a day is a comparison with the
 * hour of editing it replaces.
 *
 * Derived rather than written down. A second price typed by hand is a second
 * price that drifts, and a pricing page disagreeing with itself is worse than
 * one that never had the framing.
 *
 * Only a `total` price gets one. A one-off divided by days would read as a
 * subscription, a range has no single number to divide, and free has nothing
 * to say per day.
 *
 * Whole dollars, not cents: at $54 a day the cents are noise, where
 * repurpose.io's $1.17 genuinely needs them.
 */
export function perDayUsd(tier: PricingTier): number | null {
  if (tier.priceKind !== 'total') return null
  if (tier.priceUsd === null || tier.days <= 0) return null
  return Math.round(tier.priceUsd / tier.days)
}

/** The rungs a visitor can act on today. Nothing on this ladder is waitlisted. */
export const SELLABLE_TIERS: readonly PricingTier[] = PRICING_TIERS.filter(
  (tier) => tier.comingLaterLabel === null,
)

/**
 * 30_DAY_PLAN.md calls these "test prices" and its figures "planning
 * estimates, not results", so the page says so rather than implying a rate card.
 */
export const PRICING_NOTE =
  'These are introductory prices while we work with our first clients. We set the final price per engagement, in writing, before any work starts.'
