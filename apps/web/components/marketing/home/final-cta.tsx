'use client'

/**
 * The closing call to action (16 §3 row 19), which changes with the choice
 * made in the picker near the top of the page.
 *
 * 14 §3 fixes the shape: **one main button for everyone** — the free Niche
 * Scan — and a second button. That second button used to vary by account
 * type (pilot, Creator, Studio waitlist). Creator and Studio were retired by
 * the master v1.2 ladder (D160), and the Pilot is the closing band's job
 * directly below this card, so since D176 the second button is the next rung
 * for everyone: the $79 report. This card is the research step; the band
 * under it is the production step.
 *
 * Only the note varies, and only in wording. Swapping the headline too
 * was tempting and wrong: a visitor who toggles the picker to compare would
 * watch the page rewrite itself, which reads as a trick rather than as
 * tailoring.
 */

import { Button, Card } from '@mirrorline/ui'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import * as React from 'react'

import { track } from '@/lib/analytics/events'
import { type AccountChoice, withChoiceParams } from '@/lib/audience/account-type'
import { useAccountChoice } from '@/lib/audience/account-type-context'
import { NICHE_SCAN } from '@/lib/site-map'

interface SecondAction {
  readonly label: string
  readonly href: string
  readonly note: string
}

/** The second button: the next rung on the ladder, the same for everyone. */
function secondAction(choice: AccountChoice): SecondAction {
  return {
    label: 'See the $79 report',
    href: '/pricing',
    note:
      choice.audience === 'business'
        ? 'If the scan is useful, the $79 report turns it into three evidence-backed formats, each with a brief your team can film.'
        : 'If the scan is useful, the $79 report turns it into three evidence-backed formats, each with a brief you can film yourself.',
  }
}

export function FinalCta() {
  const { choice } = useAccountChoice()
  const second = secondAction(choice)

  return (
    <Card className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 max-w-[52ch] flex-col gap-2">
        {/* The id the Final CTA section's `aria-labelledby` points at. It
            used to point at an sr-only "Get started" above this card, so the
            section was named by a heading nobody could see while this
            visible one sat under it, referenced by nothing. */}
        <h2 id="final-cta-heading" className="m-0 font-serif text-site-h2 text-text">
          Start with the scan. <span className="gold-phrase">It costs nothing.</span>
        </h2>
        <p className="m-0 text-meta text-text-muted">
          We look at what is actually growing in your niche and show you the format recipes before
          you decide anything. {second.note}
        </p>
      </div>

      <div className="flex shrink-0 flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
        <Button asChild data-primary-cta size="lg" variant="gold" className="press arrow-cta">
          <Link
            href={NICHE_SCAN.isLive ? withChoiceParams(NICHE_SCAN.href, choice) : '#choose'}
            onClick={() => track('niche_scan_started', { from: 'home-final-cta' })}
          >
            {NICHE_SCAN.label}
            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary" className="press">
          <Link href={withChoiceParams(second.href, choice)}>{second.label}</Link>
        </Button>
      </div>
    </Card>
  )
}
