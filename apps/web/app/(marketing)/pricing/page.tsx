/**
 * /pricing — the four rungs of the offer ladder, what the pilot's fortnight
 * looks like, and the questions a price list usually leaves out.
 *
 * Rebuilt for 19_INNER_PAGES v2 (D51). The figures come from
 * `pricing-tiers.ts`, which now transcribes Master Architecture v1.2 §2.1
 * rather than 09 §11 (D160), and nothing on this page types a price of its
 * own. docs/design/STITCH_REVIEW.md item 5 still rules out Stitch's
 * $650 / $3,200 and its "Save 20%" annual toggle.
 *
 * **The row list became a card grid, and that overturns a comment the old
 * page made.** It argued a price list reads down, because the mono figures
 * line up against each other. True of four rows; it stopped being true at
 * five, where the list ran most of a screen and the comparison it was
 * protecting had scrolled apart anyway. 19 v2 ★2 asks for cards, and three
 * columns put all four rungs where they can actually be compared.
 *
 * **The long-form YouTube add-on card is here now (PR D).** This comment used
 * to say the opposite, and the argument it made was right at the time: 19 v2
 * removed the card because "a card for an add-on whose API audit has not
 * started would be an invented product". The audit still has not started.
 * What changed is that the card carries the limit — "YouTube posts stay
 * private until our app is approved", the calendar legend's own sentence —
 * beside the price rather than beneath it, which is the difference between
 * describing a thing and pretending to sell it. See D64.
 */

import { Check } from 'lucide-react'
import type { Metadata } from 'next'

import { FaqSection } from '@/components/marketing/kit/faq-section'
import { HeroInset, InsetCycle } from '@/components/marketing/kit/hero-inset'
import { PAGE_CTAS, PageCta } from '@/components/marketing/kit/page-cta'
import { PageHeroImage } from '@/components/marketing/kit/page-hero-image'
import { PAGE_HERO_IMAGES, allocateFrames } from '@/components/marketing/kit/page-media'
import { LongFormAddon } from '@/components/marketing/long-form-addon-card'
import { PlanPicker, type PlanAction } from '@/components/marketing/plan-picker'
import { BillingPromises, CostComparison } from '@/components/marketing/pricing-sections'
import { PRICING_FAQ } from '@/components/marketing/pricing-faq-content'
import { PRICING_NOTE, PRICING_TIERS } from '@/components/marketing/pricing-tiers'
import { Section, SectionHeading } from '@/components/marketing/primitives'
import { actionCopy, checkoutMode } from '@/lib/billing/checkout'

/**
 * Resolved once, on the server. Never `test` unless a `sk_test_` key is in
 * the environment, which nothing in this repo sets — so the buttons say what
 * will happen rather than implying a charge.
 */
const CHECKOUT_MODE = checkoutMode()

/**
 * The per-plan button copy, resolved here and handed to the client component.
 *
 * `checkoutMode()` reads the environment and a client component may not, so
 * the decision is made where the secret lives and only its answer crosses the
 * boundary.
 */
const PLAN_ACTIONS: Record<string, PlanAction> = Object.fromEntries(
  PRICING_TIERS.map((tier) => {
    const copy = actionCopy(tier.id, CHECKOUT_MODE)
    return [tier.id, { label: copy.label, note: copy.note }]
  }),
)

/** Offset 8 so this page does not open on a frame /product or /how-it-works used. */
const [INSET_FRAMES = []] = allocateFrames([3], 8)

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'A free one-page teaser, the $79 Niche Scan report, a $750 two-week pilot, then a $1,500–$2,500 monthly retainer. Introductory prices, set per engagement.',
}

/** True of every tier, so it is said once rather than repeated in each card. */
const ALWAYS_INCLUDED: readonly string[] = [
  'Your own footage, and nothing else',
  'Every video through the compliance gate before it can be scheduled',
  'AI scenes labelled, in the studio and on the platform',
  'Posting through the official platform APIs, to accounts you connect and can disconnect',
  'You can approve every post, or turn auto-approve on yourself',
  'Your numbers reported as they are, including the bad weeks',
]

export default function PricingPage() {
  return (
    <>
      <PageHeroImage
        eyebrow="Pricing"
        title={
          <>
            Four steps, <span className="gold-phrase">and you can stop at any of them.</span>
          </>
        }
        lead="A free page, then a $79 report, then a two-week pilot, then a month at a time. Each one is useful on its own, and nothing here needs the next thing to have been worth it. No setup fee, no annual contract and no discount for paying a year ahead."
        image={PAGE_HERO_IMAGES.pricing}
        index={PRICING_TIERS.map((tier, position) => ({
          number: String(position + 1).padStart(2, '0'),
          title: tier.name,
        }))}
        inset={
          <HeroInset caption="A week of posts, on three unlike accounts.">
            <InsetCycle frames={INSET_FRAMES} />
          </HeroInset>
        }
      />

      {/* The plans -------------------------------------------------------- */}
      <Section className="band-snow" aria-labelledby="tiers-heading">
        <SectionHeading
          id="tiers-heading"
          eyebrow="The plans"
          rail
          title={
            <>
              Four steps, <span className="gold-phrase">and what each one buys.</span>
            </>
          }
          headingClassName="text-site-h2"
          lead="Pick one to see the month it buys. The calendar is drawn from the plan's own post count, not from an example we chose."
        />
        <div className="mt-10">
          <PlanPicker tiers={PRICING_TIERS} actions={PLAN_ACTIONS} />
        </div>

        <p className="mb-0 mt-8 max-w-[68ch] text-meta text-text-muted">{PRICING_NOTE}</p>
      </Section>

      {/* What the same job costs elsewhere, and what billing will not do --- */}
      <CostComparison />
      <BillingPromises />

      {/* What never changes ----------------------------------------------- */}
      <Section className="band-ink-alt" aria-labelledby="included-heading">
        <SectionHeading
          id="included-heading"
          eyebrow="Every tier"
          rail
          title={
            <>
              The limits do not change <span className="gold-phrase">with the price.</span>
            </>
          }
          headingClassName="text-site-h2"
          lead={
            <>
              These are not add-ons, and they are not a premium plan. They are how the studio is
              built, so they are in the <span className="machine">$79</span> report on the same
              terms as the dearest month of the retainer.
            </>
          }
        />
        <ul className="mt-8 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2">
          {ALWAYS_INCLUDED.map((line) => (
            <li key={line} className="flex items-start gap-2.5 text-body text-text-muted">
              <span className="mt-1 text-on-success-soft">
                <Check aria-hidden="true" className="size-[18px]" strokeWidth={2.2} />
              </span>
              {line}
            </li>
          ))}
        </ul>
      </Section>

      {/* The one thing that is an add-on, straight after the section saying
          the rest are not. 19's page table puts it between the plans and the
          FAQ, and that order is also the argument: the limits above do not
          change with the price, and this is the single thing you can add. */}
      <LongFormAddon />

      <FaqSection
        id="pricing-faq"
        eyebrow="Before you ask"
        title="The questions"
        accent="a price list usually skips."
        lead="Including the one about whether you should be buying this at all."
        items={PRICING_FAQ}
        band="white"
      />

      <PageCta cta={PAGE_CTAS.pricing} />
    </>
  )
}
