/**
 * /legal/cancellation-refunds — plain billing, written out (09 §10).
 *
 * The direct answer to P3, which is the most common complaint about this
 * whole category: credits that expire, charges after cancelling, and files
 * that leave with the account. Every promise the marketing pages make about
 * billing has to be checkable here, or it should not be on those pages.
 */

import type { Metadata } from 'next'
import * as React from 'react'

import { DocPage, type DocPageContent } from '@/components/marketing/doc-page'
import { GUARANTEE_TEXT } from '@/lib/guarantee/gate'

export const metadata: Metadata = {
  title: 'Cancellation and refunds',
  description:
    'The report’s refund guarantee in full, no prepaid credits, cancel in one click, and every file exportable — including after you leave.',
}

const CONTENT: DocPageContent = {
  eyebrow: 'Cancellation and refunds',
  title: (
    <>
      Cancel in one click. <span className="gold-phrase">Keep every file.</span>
    </>
  ),
  lead: 'No prepaid credits, no notice period, no cancellation call, and nothing charged after you stop. The report’s guarantee is written out here in full. This page is the checkable version of what the rest of the site says about billing.',
  draftName: 'cancellation and refund terms',
  sections: [
    {
      id: 'how-billing-works',
      title: 'How billing works',
      paragraphs: [
        'There are four things here and they are billed differently. The free teaser costs nothing and takes no card. The Niche Scan report is a single charge, once. The Pilot is a single charge covering two weeks, and does not renew into anything unless you ask it to. The Retainer is a flat price for a calendar month, charged in advance.',
        'There is no setup fee, no onboarding fee, and no annual commitment. There is no prepaid credit balance anywhere in the product: nothing is metered by the minute, and nothing you have paid for expires at the end of a month.',
        'One price does come off another, and it is the only one. If you buy the report and then buy a Pilot, the report’s price is credited against the Pilot once. That is a reduction on a single purchase rather than a balance you have to spend down, which is why the sentence above still says there are no credits.',
      ],
    },
    {
      id: 'cancelling',
      title: 'Cancelling',
      paragraphs: [
        'You cancel from Settings, in one click, at any time. You do not need to email us, give notice, or speak to anyone first.',
        'The Retainer runs to the end of the period you have already paid for and then stops. Work continues until that date unless you ask us to stop sooner, which we will do immediately on request.',
        'Nothing is charged after that date. If a charge appears after you cancelled, it is a mistake and we refund it in full without arguing about it.',
      ],
    },
    {
      id: 'refunds',
      title: 'Refunds',
      paragraphs: [
        // The approved sentence, from the constant the gate enforces rather
        // than retyped. Master §8.3 and §9: the refund obligation attaches to
        // this exact wording, and a paraphrase here would be a different
        // promise from the one the code checks.
        `The report carries its own guarantee, and this is it, in full: “${GUARANTEE_TEXT}”`,
        'That one is mechanical rather than a judgement call. Every report passes a gate before it is sent, and a report that does not clear the gate is not delivered as a finished paid report at all — so the question is settled before you ever have to ask it.',
        'We do not refund a month of the Retainer that has already run, because the work was done and the videos were delivered.',
        'We do refund in full where we did not deliver: the videos did not arrive, the reporting did not arrive, or we stopped the engagement ourselves. We also refund the unused part of a period where we end an engagement for any reason of our own.',
        'The Pilot is deliberately small so that a decision about us costs two weeks rather than a quarter. If the Pilot does not convince you, that is the answer it was for, and we do not try to recover it with a retention offer.',
      ],
    },
    {
      id: 'your-files',
      title: 'Your files and your accounts',
      paragraphs: [
        'Every video, cut, script and caption we make for you is yours. You can export all of it at any time from Settings, at full resolution, and that export keeps working after you cancel.',
        'We do not hold your library hostage to a subscription, and we do not degrade or watermark anything if you leave.',
        'Your social accounts were connected by you and can be disconnected by you, without asking us. We never hold the only set of keys to anything you own.',
      ],
    },
    {
      id: 'price-changes',
      title: 'Price changes',
      paragraphs: [
        'These are introductory prices while we work with our first clients. If a price changes, it changes for new engagements; yours stays as agreed for as long as the plan runs uninterrupted.',
        'Any change to what a plan includes is told to you before the period it applies to, not after.',
      ],
    },
  ],
  updated: '30 November 2026',
}

export default function CancellationRefundsPage() {
  return <DocPage content={CONTENT} />
}
