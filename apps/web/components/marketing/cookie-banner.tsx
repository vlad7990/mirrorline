'use client'

/**
 * The cookie consent banner (16 §4): **non-essential declined by default**.
 *
 * Which is easy for us, because there is nothing to decline yet. No analytics
 * vendor is connected, no advertising pixel exists, and the funnel adapter
 * writes to the console in development and does nothing in production. So the
 * banner is currently a true statement rather than a consent gate, and it
 * says that plainly instead of performing a choice that has no effect.
 *
 * It is built now on purpose. A banner added later, once there *is* something
 * to consent to, is a banner that arrives after the tracking — and
 * decline-by-default is much harder to add to a product that has got used to
 * assuming yes.
 *
 * **Nothing is set before a choice is made.** The only thing ever written is
 * the choice itself, under `mirrorline.cookie-consent`, which is a strictly
 * necessary record of a preference and the one category needing no consent.
 *
 * The storage moved to `lib/consent/cookie-consent.ts` when the co-pilot
 * launcher became a second reader of the same answer (18 §3.3). **The
 * launcher no longer waits on it** (D74) — Milo is on every page from the
 * first paint — so what the two share now is screen rather than state: this
 * banner publishes its own height, and Milo adds it to his offset so he rides
 * above the banner rather than under it.
 */

import { Button, cn } from '@mirrorline/ui'
import Link from 'next/link'
import * as React from 'react'

import { useCookieConsent } from '@/lib/consent/cookie-consent-context'

/** What Milo reads to stay clear of this banner. Removed when it goes. */
const BANNER_HEIGHT_PROPERTY = '--cookie-banner-height'

export function CookieBanner() {
  // Hidden on the server and on the first client render, so the markup
  // matches and hydration cannot mismatch. The provider's effect decides.
  const { isResolved, hasChosen, choose } = useCookieConsent()
  const bannerRef = React.useRef<HTMLDivElement>(null)

  /**
   * Publish the height while this is up, and take it back when it goes.
   *
   * A `ResizeObserver` rather than a single measurement, because the banner
   * is two rows on a phone and one on a desktop and it reflows as the text
   * does. A stale number here would park Milo in mid-air.
   *
   * The effect runs on every change of the two flags, so the property is
   * written when the banner mounts and removed the moment a choice is made —
   * the same answer, from the same state, as the banner's own disappearance.
   */
  React.useEffect(() => {
    const element = bannerRef.current
    const root = document.documentElement
    if (!element) {
      root.style.removeProperty(BANNER_HEIGHT_PROPERTY)
      return undefined
    }

    const publish = () => {
      root.style.setProperty(BANNER_HEIGHT_PROPERTY, `${Math.round(element.offsetHeight)}px`)
    }

    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(element)

    return () => {
      observer.disconnect()
      root.style.removeProperty(BANNER_HEIGHT_PROPERTY)
    }
  }, [isResolved, hasChosen])

  if (!isResolved || hasChosen) return null

  // One line and one button (D176). The site sets no analytics or advertising
  // cookies and nothing reads the stored choice, so asking visitors to choose
  // between two buttons that do the same thing was friction with no purpose.
  // The notice stays because the statement is worth making; it is dismissed
  // as "essential", which is the only true answer.
  return (
    <div
      ref={bannerRef}
      role="dialog"
      aria-modal="false"
      aria-label="We are not tracking you"
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 border-t border-ink-line bg-ink-900/95 backdrop-blur-xl',
        'px-5 py-2.5 sm:px-8',
      )}
    >
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4">
        <p className="m-0 min-w-0 text-meta text-on-ink-muted">
          <span className="font-semibold text-on-ink-900">We are not tracking you.</span> No
          analytics or advertising cookies, and no vendor collecting anything about this visit.{' '}
          <Link href="/legal/cookies" className="underline underline-offset-4 hover:text-on-ink-900">
            Read the detail
          </Link>
          .
        </p>
        <Button variant="secondary" className="shrink-0" onClick={() => choose('essential')}>
          OK
        </Button>
      </div>
    </div>
  )
}
