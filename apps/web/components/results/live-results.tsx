import { Button, Card, Eyebrow } from '@mirrorline/ui'
import { ArrowRight, Info, Lock } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import { KpiFigure } from '@/components/kpi/kpi-figure'
import { RANGES, type LockedTier, type MetricCard, type RangeDays } from '@/lib/results/metrics'

/**
 * A real account's Results (D215): its own numbers where our system is the
 * source, and "Not connected" — with what connecting unlocks — everywhere
 * else. Nothing here is sample data.
 */

export function RangeTabs({ current, tab }: { readonly current: RangeDays; readonly tab: string }) {
  const href = (days: RangeDays) => {
    const params = new URLSearchParams()
    if (tab !== 'overview') params.set('tab', tab)
    if (days !== 7) params.set('range', String(days))
    const query = params.toString()
    return query ? `/app/results?${query}` : '/app/results'
  }
  return (
    <nav aria-label="Date range" data-print-hide>
      <ul className="m-0 flex list-none gap-1 rounded-lg border border-border p-1">
        {RANGES.map((days) => (
          <li key={days}>
            <Link
              // "true", not "page": a range is a filter on this page, and the
              // studio's page-level navs keep the sliding marker as their fill.
              aria-current={days === current ? 'true' : undefined}
              className={`inline-flex min-h-9 items-center rounded-md px-3 text-label transition-colors ${
                days === current ? 'bg-ink text-on-ink dark:bg-accent dark:text-ink' : 'text-text-muted hover:text-text'
              }`}
              href={href(days)}
              scroll={false}
            >
              Last {days} days
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Metric({ card, index }: { readonly card: MetricCard; readonly index: number }) {
  const tone =
    card.direction === 'up' ? 'text-success' : card.direction === 'down' ? 'text-text-muted' : 'text-text-muted'
  return (
    <li
      className="log-in stagger flex min-w-0 flex-col gap-1.5 rounded-lg border border-border p-4"
      style={{ '--index': index } as CSSProperties}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-caption text-text-muted">{card.label}</span>
        <span className="group relative">
          <Info aria-hidden="true" className="size-3.5 text-text-muted" />
          <span className="sr-only">
            {card.definition} Source: {card.source}.
          </span>
        </span>
      </span>
      <span className="machine text-[1.75rem] leading-none font-semibold text-text">
        {/* 17 §2: measured figures count up on arrival, as on the sample tabs. */}
        {card.figure ? <KpiFigure unit={card.figure.unit} value={card.figure.value} /> : card.value}
      </span>
      {card.change ? <span className={`text-caption ${tone}`}>{card.change}</span> : null}
      <span className="mt-auto pt-1 text-[11px] text-text-muted" title={card.definition}>
        {card.definition}
      </span>
    </li>
  )
}

export function MetricGroup({
  id,
  title,
  note,
  cards,
}: {
  readonly id: string
  readonly title: string
  readonly note: string
  readonly cards: readonly MetricCard[]
}) {
  return (
    <Card as="section" aria-labelledby={`${id}-heading`} className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-heading text-title text-text" id={`${id}-heading`}>
          {title}
        </h2>
        <span className="text-caption text-text-muted">{note}</span>
      </div>
      <ul className={`m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 ${cards.length > 3 ? 'xl:grid-cols-5' : 'lg:grid-cols-3'}`}>
        {cards.map((card, index) => (
          <Metric card={card} index={index} key={card.key} />
        ))}
      </ul>
    </Card>
  )
}

export function LockedTiers({
  tiers,
  connected = 0,
  heading = 'Unlocks when you connect',
  intro = 'These come from your accounts, booking tool and store. Until they are connected we show nothing, never a zero.',
}: {
  readonly tiers: readonly LockedTier[]
  /** Connected accounts: with one, a tier has no data yet rather than no connection. */
  readonly connected?: number
  readonly heading?: string
  readonly intro?: string
}) {
  return (
    <section aria-labelledby="locked-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-heading text-title text-text" id="locked-heading">
          {heading}
        </h2>
        <p className="m-0 text-meta text-text-muted">{intro}</p>
      </div>
      <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
        {tiers.map((tier, index) => (
          <li className="log-in stagger" key={tier.key} style={{ '--index': index } as CSSProperties}>
            <Card className="flex h-full flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label font-semibold text-text">{tier.title}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-neutral-soft px-2.5 py-1 text-caption text-on-neutral-soft">
                  <Lock aria-hidden="true" className="size-3" />
                  {connected > 0 ? 'No data yet' : 'Not connected'}
                </span>
              </div>
              <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-meta text-text">
                {tier.metrics.map((metric) => (
                  <li key={metric}>{metric}</li>
                ))}
              </ul>
              <p className="m-0 text-caption text-text-muted">{tier.needs}</p>
              <div className="mt-auto" data-print-hide>
                <Button asChild size="md" variant="secondary">
                  <Link href={tier.href}>{tier.action}</Link>
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A whole tab that needs a connection, said once with what it will show. */
export function LockedTab({
  title,
  body,
  shows,
  extra = null,
  connected = 0,
}: {
  readonly connected?: number
  readonly title: string
  readonly body: string
  readonly shows: readonly string[]
  readonly extra?: ReactNode
}) {
  return (
    <Card as="section" aria-labelledby="locked-tab-heading" className="flex flex-col gap-4 p-6">
      <div className="flex items-center gap-2">
        <Lock aria-hidden="true" className="size-4 text-text-muted" />
        <Eyebrow>{connected > 0 ? 'No measurements yet' : 'Not connected'}</Eyebrow>
      </div>
      <h2 className="m-0 font-heading text-title text-text" id="locked-tab-heading">
        {title}
      </h2>
      <p className="m-0 max-w-[60ch] text-body text-text-muted">{body}</p>
      <div className="flex flex-col gap-2">
        <span className="text-caption font-medium text-text">What this tab will show</span>
        <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-meta text-text">
          {shows.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      {extra}
      <div data-print-hide>
        <Link
          className="inline-flex items-center gap-1 text-label font-medium text-primary dark:text-accent"
          href="/app/settings#connected-accounts"
        >
          Connect your accounts
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </Card>
  )
}
