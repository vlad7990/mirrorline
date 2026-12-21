import { Card } from '@mirrorline/ui'
import { CalendarClock, Sparkles } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties } from 'react'

import { PrintButton } from '@/components/studio/print-button'

import { AddNoteForm, DeleteNoteButton } from './note-form'
import type { DatedLine } from '@/lib/calendar/notes'
import type { PostingPlan, WeekLoad } from '@/lib/calendar/plan'

/**
 * What sits above every calendar view (D211): the views, the plan, the
 * four weeks ahead against it, and this week's key dates. The patterns come
 * from the calendars reviewers rank highest — Week/Month/Board views
 * (Sprout, Buffer), gap bars across four weeks (Sprout), key dates (Sprout)
 * and suggested slots instead of a blank week (Buffer) — each limited to what
 * this account's own data can back.
 */

export type CalendarViewKey = 'week' | 'month' | 'pipeline'

const VIEWS: readonly { readonly key: CalendarViewKey; readonly label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'pipeline', label: 'Pipeline' },
]

export function ViewTabs({ current }: { readonly current: CalendarViewKey }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3" data-print-hide>
      <nav aria-label="Calendar views">
        <ul className="m-0 flex list-none gap-1 rounded-lg border border-border p-1">
          {VIEWS.map((view) => (
            <li key={view.key}>
              <Link
                aria-current={view.key === current ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center rounded-md px-3.5 text-label transition-colors ${
                  view.key === current
                    ? 'bg-ink text-on-ink dark:bg-accent dark:text-ink'
                    : 'text-text-muted hover:text-text'
                }`}
                href={view.key === 'week' ? '/app/calendar' : `/app/calendar?view=${view.key}`}
                scroll={false}
              >
                {view.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <PrintButton />
    </div>
  )
}

const SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

function short(isoDate: string): string {
  return SHORT.format(new Date(`${isoDate}T00:00:00Z`))
}

export function PlanCard({
  plan,
  loads,
  dates,
  addFrom,
}: {
  readonly plan: PostingPlan | null
  readonly loads: readonly WeekLoad[]
  /** D214: your own dates and the US ones, in order. */
  readonly dates: readonly DatedLine[]
  /** The day the add form opens on. */
  readonly addFrom: string
}) {
  const most = Math.max(1, ...loads.map((load) => Math.max(load.planned, load.scheduled)))
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card as="section" aria-labelledby="posting-plan-heading" className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden="true" className="size-4 text-primary dark:text-accent" />
            <h2 className="m-0 text-label font-semibold text-text" id="posting-plan-heading">
              Your posting plan
            </h2>
          </div>
          {plan ? (
            <span className="text-label text-text">
              <span className="machine font-semibold">{plan.perWeek}</span> posts a week on each platform
            </span>
          ) : null}
        </div>
        {plan ? (
          <p className="m-0 text-meta text-text-muted">
            From your Niche Scan: “{plan.source}”
            {plan.isGuidance ? (
              <span className="ms-2 whitespace-nowrap rounded-full bg-neutral-soft px-2 py-0.5 text-caption text-on-neutral-soft">
                industry guidance
              </span>
            ) : null}{' '}
            We plan to the low end ({plan.rangeLabel}). Best times come from your own results once you
            post.
          </p>
        ) : (
          <p className="m-0 text-meta text-text-muted">
            No plan yet. Your next Niche Scan usually finds how often your niche posts, and the plan
            starts from that. <Link className="font-medium text-primary dark:text-accent" href="/app/trends">Open Niche Scan</Link>
          </p>
        )}

        {plan ? (
          <div className="flex flex-col gap-2">
            <span className="text-caption text-text-muted">Next four weeks · planned against scheduled</span>
            <ol aria-label="Planned against scheduled, by week" className="m-0 grid list-none grid-cols-4 gap-3 p-0">
              {loads.map((load, index) => {
                const gap = Math.max(0, load.planned - load.scheduled)
                return (
                  <li className="flex min-w-0 flex-col gap-1.5" key={load.start}>
                    <div className="flex h-16 items-end gap-1" aria-hidden="true">
                      <span
                        className="bar-grow w-1/2 rounded-t-sm border border-dashed border-border"
                        style={{ height: `${(load.planned / most) * 100}%`, '--index': index } as CSSProperties}
                      />
                      {/* Zero scheduled draws nothing, not a sliver that reads as one. */}
                      {load.scheduled > 0 ? (
                        <span
                          className="bar-grow w-1/2 rounded-t-sm bg-primary dark:bg-accent"
                          style={{ height: `${(load.scheduled / most) * 100}%`, '--index': index } as CSSProperties}
                        />
                      ) : (
                        <span className="w-1/2 border-b border-border" />
                      )}
                    </div>
                    <span className="text-caption text-text">Week of {SHORT.format(new Date(`${load.start}T00:00:00Z`))}</span>
                    <span className="text-caption text-text-muted">
                      <span className="machine">{load.scheduled}</span> of <span className="machine">{load.planned}</span>
                      {gap > 0 ? ` · ${gap} to fill` : " · on plan"}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        ) : null}
      </Card>

      <Card as="section" aria-labelledby="key-dates-heading" className="flex flex-col gap-3 p-5">
        <div className="flex items-center gap-2">
          <CalendarClock aria-hidden="true" className="size-4 text-text-muted" />
          <h2 className="m-0 text-label font-semibold text-text" id="key-dates-heading">
            Key dates ahead
          </h2>
        </div>
        {dates.length === 0 ? (
          <p className="m-0 text-meta text-text-muted">Nothing in the next four weeks.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {dates.map((day, index) => (
              <li
                className="log-in stagger flex items-center justify-between gap-3 border-t border-border pt-2 first:border-t-0 first:pt-0"
                key={`${day.date}-${day.name}-${day.noteId ?? 'us'}`}
                style={{ '--index': index } as CSSProperties}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-label text-text">{day.name}</span>
                  <span className={`text-caption ${day.source === 'yours' ? 'text-primary dark:text-accent' : 'text-text-muted'}`}>
                    {day.source === 'yours' ? `Yours · ${day.kindLabel}` : day.kindLabel}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <span className="machine text-caption text-text-muted">{short(day.date)}</span>
                  {day.noteId ? <DeleteNoteButton noteId={day.noteId} title={day.name} /> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
        <AddNoteForm defaultDate={addFrom} />
        <p className="m-0 mt-auto text-caption text-text-muted">
          Your own dates, US holidays and shopping days, for the next four weeks. Month shows the rest.
        </p>
      </Card>
    </div>
  )
}

/** Platform filter (D211): shown only when there is more than one row to filter. */
export function PlatformFilter({
  platforms,
  current,
}: {
  readonly platforms: readonly { readonly key: string; readonly label: string }[]
  readonly current: string | null
}) {
  if (platforms.length < 2) return null
  const chip = (active: boolean) =>
    `inline-flex min-h-8 items-center rounded-full border px-3 text-caption ${
      active ? 'border-primary text-primary dark:border-accent dark:text-accent' : 'border-border text-text-muted hover:text-text'
    }`
  return (
    <nav aria-label="Filter by platform" data-print-hide>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        <li>
          <Link aria-current={current === null ? 'true' : undefined} className={chip(current === null)} href="/app/calendar" scroll={false}>
            All platforms
          </Link>
        </li>
        {platforms.map((platform) => (
          <li key={platform.key}>
            <Link
              aria-current={current === platform.key ? 'true' : undefined}
              className={chip(current === platform.key)}
              href={`/app/calendar?platform=${platform.key}`}
              scroll={false}
            >
              {platform.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
