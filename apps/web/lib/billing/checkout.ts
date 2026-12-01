/**
 * What each plan's button does (14 §3's "Convert" row).
 *
 * **Stripe is behind an adapter and is not configured here.** CLAUDE.md
 * non-negotiable 11 allows test mode only, and no key exists in this repo, so
 * `checkoutMode` resolves to `unavailable` and the button says what it is
 * rather than pretending to take money. The shape is what a real integration
 * drops into: swap `unavailable` for a session URL and nothing else changes.
 *
 * Three actions, from master §2.1 and 14 §3:
 * - **email** — the free teaser. No card, and nothing to charge; the only
 *   thing asked for is an address to send the page to.
 * - **checkout** — the report and the Pilot, the two with a single price a
 *   person could pay outright.
 * - **book** — the retainer. §2.1 leaves its volume, cadence and commercial
 *   terms "to be agreed", so a call is the honest action and a checkout button
 *   would be selling something we have not yet specified.
 *
 * **Changed with the v1.2 ladder (D160).** `waitlist` is gone with the Studio
 * plan that was the only thing using it: nothing on the approved ladder is
 * waitlisted, and leaving a branch that said "Studio is not open yet" would
 * keep superseded copy one argument away from a page.
 */

export type PlanAction = 'email' | 'checkout' | 'book'

/** The rungs with one price a person could pay. Master §2.1. */
const CHECKOUT_PLANS = new Set(['report', 'pilot'])
/** The free rung. An email address, not a payment. */
const EMAIL_PLANS = new Set(['teaser'])

export function planAction(planId: string): PlanAction {
  if (EMAIL_PLANS.has(planId)) return 'email'
  if (CHECKOUT_PLANS.has(planId)) return 'checkout'
  return 'book'
}

export type CheckoutMode = 'test' | 'unavailable'

/**
 * Whether a checkout could actually start.
 *
 * Only ever `test`: a live key would breach non-negotiable 11, so the only
 * key this reads is the test one, and its absence is the normal case. The
 * prefix check guards the rule in code rather than in a comment — a live key
 * here would be a configuration mistake, and silently using it would be the
 * worst possible outcome.
 */
export function checkoutMode(): CheckoutMode {
  const key = process.env.STRIPE_TEST_SECRET_KEY
  if (!key) return 'unavailable'
  return key.startsWith('sk_test_') ? 'test' : 'unavailable'
}

export interface ActionCopy {
  readonly label: string
  /** The line under the button. Says plainly what will happen. */
  readonly note: string
}

export function actionCopy(planId: string, mode: CheckoutMode): ActionCopy {
  switch (planAction(planId)) {
    case 'email':
      return {
        label: 'Get the free page',
        note: 'We send it to your email. There is nothing to pay and no card to enter.',
      }
    case 'book':
      return {
        label: 'Book a call',
        note: 'The retainer is set up on a call, so we can agree the volume, the cadence and the terms in writing first.',
      }
    case 'checkout':
    default:
      return mode === 'test'
        ? {
            label: 'Start checkout',
            note: 'Stripe test mode. No real card is charged and no money moves.',
          }
        : {
            label: 'Start checkout',
            note: 'Checkout is not connected in this preview. Nothing will be charged — we will set it up with you.',
          }
  }
}
