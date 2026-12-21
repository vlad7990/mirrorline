import { Card } from '@mirrorline/ui'
import type { CSSProperties } from 'react'

import { KpiFigure } from '@/components/kpi/kpi-figure'
import type { DayRuns } from '@/lib/agents-page/glance'

/**
 * This month at a glance (D218): four measured figures that count up, and a
 * day-by-day strip of the team's runs. Every number is from the run log or
 * the drafts table; a failed read says so rather than showing zero.
 */
export function MonthGlance({
  runs,
  ideas,
  days,
  monthName,
}: {
  readonly runs: number | null
  readonly ideas: { readonly written: number; readonly checked: number; readonly passed: number } | null
  readonly days: readonly DayRuns[]
  readonly monthName: string
}) {
  const tiles: { label: string; value: number | null; note: string }[] = [
    { label: 'Agent runs', value: runs, note: 'every run, finished or not' },
    { label: 'Ideas written', value: ideas?.written ?? null, note: 'by the Remake Producer' },
    { label: 'Ideas checked', value: ideas?.checked ?? null, note: 'by the Originality Gate' },
    { label: 'Passed the gate', value: ideas?.passed ?? null, note: 'reached you for review' },
  ]
  const peak = Math.max(1, ...days.map((day) => day.ok + day.failed))
  const active = days.filter((day) => day.ok + day.failed > 0).length

  return (
    <Card as="section" aria-labelledby="glance-heading" className="flex flex-col gap-5 p-5" data-testid="month-glance">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-label font-semibold text-text" id="glance-heading">
          {monthName} at a glance
        </h2>
        <span className="text-caption text-text-muted">
          Your team worked on {active} {active === 1 ? 'day' : 'days'} this month
        </span>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((tile, index) => (
          <div
            className="log-in stagger flex flex-col gap-0.5 rounded-lg bg-surface-subtle px-4 py-3"
            key={tile.label}
            style={{ '--index': index } as CSSProperties}
          >
            <dt className="text-caption text-text-muted">{tile.label}</dt>
            <dd className="m-0 flex flex-col">
              <span className="font-heading text-title text-text">
                {tile.value === null ? <span className="text-meta">Could not read</span> : <KpiFigure unit="count" value={tile.value} />}
              </span>
              <span className="text-caption text-text-muted">{tile.note}</span>
            </dd>
          </div>
        ))}
      </dl>

      <figure className="m-0 flex flex-col gap-2">
        <div aria-hidden="true" className="flex h-20 items-end gap-[3px]">
          {days.map((day, index) => {
            const total = day.ok + day.failed
            return (
              <div
                className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
                key={day.date}
                title={`${monthName} ${day.day}: ${total} ${total === 1 ? 'run' : 'runs'}${day.failed ? `, ${day.failed} did not finish` : ''}`}
              >
                {total === 0 ? (
                  <div className="h-1 rounded-sm bg-neutral-soft" />
                ) : (
                  <div
                    className="col-grow flex flex-col justify-end overflow-hidden rounded-sm"
                    style={{ height: `${Math.max(8, (total / peak) * 100)}%`, '--index': index } as CSSProperties}
                  >
                    {day.failed > 0 ? <div className="bg-danger" style={{ flex: day.failed }} /> : null}
                    <div className="bg-primary dark:bg-accent" style={{ flex: day.ok }} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <figcaption className="flex justify-between text-caption text-text-muted">
          <span>
            {monthName} 1
          </span>
          <span>Runs per day · hover a day for its count</span>
          <span>Today</span>
        </figcaption>
      </figure>
    </Card>
  )
}
