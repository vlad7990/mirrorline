'use client'

import { Card, Eyebrow } from '@mirrorline/ui'
import Link from 'next/link'
import { useState } from 'react'

/**
 * The posting plan: the cadence the scan found, and a week to arrange it in.
 *
 * ============================================================================
 * What is measured and what is yours
 * ============================================================================
 *
 * **The cadence lines are findings** — the scan's own posting-pattern claims,
 * rendered verbatim. The grid underneath is not a finding and does not pretend
 * to be: it is a week with your briefs in it, and you move them.
 *
 * The sample report calls this "Your 30-day posting plan" and draws a filled
 * calendar. This draws a week of weekday names and **no dates at all**,
 * because a month of dates we chose would be the same mistake as an
 * opportunity score: something with no measurement behind it, rendered with
 * enough confidence to be believed.
 *
 * ============================================================================
 * Why this is not the Calendar, which is real
 * ============================================================================
 *
 * The studio has a working scheduler — `components/calendar/`, backed by
 * `readWeekSchedule()` — and it schedules **posts**: things that exist and can
 * be published. A brief is not a post yet. There is nothing to schedule until
 * a video has been filmed and approved, so placing a brief in that calendar
 * would create a row promising a post that nothing can fulfil.
 *
 * So this arrangement is a suggestion on the page, it says so, and it points
 * at the Calendar for the part that is real. The alternative — a planner that
 * looked like scheduling and silently was not — is the kind of thing a client
 * discovers on the day nothing posts.
 */

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

type Day = (typeof DAYS)[number]

export interface WeekPlanProps {
  /** The scan's posting-pattern findings, verbatim. */
  readonly cadence: readonly string[]
  /** Brief titles, in report order. */
  readonly briefs: readonly { readonly briefId: string; readonly title: string }[]
  /**
   * How many public posts this scan actually observed.
   *
   * Needed because the sentence under the cadence used to say "read from the
   * posts this scan observed and the guidance it consulted" on every report,
   * including the ones that observed none. The counts are in the metrics
   * section a few inches above, so the contradiction was visible on one page.
   */
  readonly postsObserved: number
}

export function WeekPlan({ cadence, briefs, postsObserved }: WeekPlanProps) {
  const cadenceSource =
    postsObserved === 0
      ? 'the published guidance this scan consulted'
      : 'the posts this scan observed and the guidance it consulted'

  // Spread across the week to start — Monday, Wednesday, Friday for three —
  // because an empty grid asks the reader to do the first piece of work, and a
  // pile on Monday is a suggestion nobody wants.
  const [placement, setPlacement] = useState<Readonly<Record<string, Day>>>(() =>
    Object.fromEntries(
      briefs.map((brief, index) => [brief.briefId, DAYS[(index * 2) % DAYS.length] as Day]),
    ),
  )

  return (
    <section aria-labelledby="plan-heading" className="space-y-4">
      <header className="space-y-1">
        <Eyebrow>Cadence</Eyebrow>
        <h2 className="text-title text-text" id="plan-heading">
          When to post
        </h2>
      </header>

      <Card className="space-y-3">
        <ul className="m-0 list-disc space-y-1 ps-5 text-body text-text">
          {cadence.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="m-0 text-meta text-text-muted">
          {/* Was "Read from the posts this scan observed and the guidance it
              consulted" on every report, including ones that observed no
              posts. The source is now stated from what the cadence claims
              actually rest on. */}
          Read from {cadenceSource}. Every line above is a finding rather than a target we set
          for you.
        </p>
      </Card>

      {briefs.length === 0 ? null : (
        <Card className="space-y-3">
          <Eyebrow>Your week</Eyebrow>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
            {briefs.map((brief) => (
              <li className="space-y-1" key={brief.briefId}>
                <p className="m-0 text-body text-text">{brief.title}</p>
                <label className="flex flex-wrap items-center gap-2 text-meta text-text-muted">
                  <span>Film and post on</span>
                  <select
                    className="rounded-sm border border-border bg-surface px-2 py-1 text-meta text-text"
                    onChange={(event) =>
                      setPlacement((current) => ({
                        ...current,
                        [brief.briefId]: event.target.value as Day,
                      }))
                    }
                    value={placement[brief.briefId] ?? DAYS[0]}
                  >
                    {DAYS.map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                  {/* RQ-14. The `<select>` is hidden in print, so the chosen
                      day has to exist as text or the printed plan reads "Film
                      and post on" and stops. `hidden` keeps it off the screen,
                      where the control already says it. */}
                  <span className="hidden font-medium text-text" data-print-only>
                    {placement[brief.briefId] ?? DAYS[0]}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="m-0 text-meta text-text-muted">
            Arrange these however suits your week — it is a suggestion on this page, not a
            schedule. Posting is scheduled in the{' '}
            <Link href="/app/calendar">Calendar</Link>, once a video has been filmed and approved.
          </p>
        </Card>
      )}
    </section>
  )
}
