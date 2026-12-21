import { Card, Eyebrow } from '@mirrorline/ui'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import type { KeyDate } from '@/lib/calendar/key-dates'
import type { CalendarNote } from '@/lib/calendar/notes'
import { MONTH_NAMES, type MonthDay } from '@/lib/calendar/month'
import type { CalendarPostRow } from '@/lib/calendar/read-plan'

const PLATFORM_DOT: Record<string, string> = {
  instagram: 'bg-[#C13584]',
  tiktok: 'bg-ink dark:bg-on-ink',
  youtube: 'bg-[#E1302A]',
  linkedin: 'bg-[#0A66C2]',
}
const PLATFORM_NAME: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn' }
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
const NAV =
  'press inline-flex min-h-10 items-center gap-1 rounded-md border border-border px-3 text-label text-text hover:border-primary hover:text-primary dark:hover:border-accent dark:hover:text-accent'

function monthHref(offset: number): string {
  return offset === 0 ? '/app/calendar?view=month' : `/app/calendar?view=month&month=${offset}`
}

/**
 * Month view (D211): the shape of the month — posts as platform dots, the
 * plan's slots as outlines on days still ahead, and key dates by name.
 * Sprout and Buffer both pair a month view with the week; this one reads the
 * same `scheduled_posts` rows and never invents a post.
 */
export function MonthView({
  year,
  month,
  offset,
  weeks,
  posts,
  keyDates,
  plannedWeekdays,
  today,
  aheadFrom,
  planner = null,
  notes = [],
  filmDays = [],
}: {
  readonly year: number
  readonly month: number
  readonly offset: number
  readonly weeks: readonly (readonly MonthDay[])[]
  readonly posts: readonly CalendarPostRow[]
  readonly keyDates: readonly KeyDate[]
  readonly plannedWeekdays: readonly number[]
  readonly today: string | null
  /** The first day counted as ahead, for the plan's open slots. */
  readonly aheadFrom: string
  readonly planner?: ReactNode
  /** D214: the client's own dates. */
  readonly notes?: readonly CalendarNote[]
  /** D214: approved ideas with a filming day. */
  readonly filmDays?: readonly { readonly id: string; readonly date: string; readonly title: string }[]
}) {
  const byDate = new Map<string, CalendarPostRow[]>()
  for (const post of posts) byDate.set(post.scheduled_date, [...(byDate.get(post.scheduled_date) ?? []), post])
  const datesByKey = new Map(keyDates.map((day) => [day.date, day]))
  const planned = new Set(plannedWeekdays)
  const notesByDate = new Map<string, CalendarNote[]>()
  for (const note of notes) notesByDate.set(note.date, [...(notesByDate.get(note.date) ?? []), note])
  const filmByDate = new Map<string, { id: string; title: string }[]>()
  for (const film of filmDays) filmByDate.set(film.date, [...(filmByDate.get(film.date) ?? []), film])

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <Eyebrow>Publisher agent · {posts.length === 0 ? 'not connected yet' : `${posts.length} posts this month`}</Eyebrow>
          <h1 className="m-0 font-heading text-headline text-text">
            {MONTH_NAMES[month - 1]} {year}
          </h1>
        </div>
        <nav aria-label="Months" className="flex items-center gap-2" data-print-hide>
          <Link aria-label="Previous month" className={NAV} href={monthHref(offset - 1)} scroll={false}>
            <ChevronLeft aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Previous</span>
          </Link>
          <Link aria-current={offset === 0 ? 'page' : undefined} className={NAV} href={monthHref(0)} scroll={false}>
            This month
          </Link>
          <Link aria-label="Next month" className={NAV} href={monthHref(offset + 1)} scroll={false}>
            <span className="hidden sm:inline">Next</span>
            <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        </nav>
      </header>

      {planner}

      <Card as="section" aria-label={`${MONTH_NAMES[month - 1]} ${year}`} padding="sm" className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed border-collapse">
          <thead>
            <tr>
              {WEEKDAYS.map((day) => (
                <th className="pb-2 text-left text-caption font-medium text-text-muted" key={day} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]?.date}>
                {week.map((day) => {
                  const dayPosts = byDate.get(day.date) ?? []
                  const keyDate = datesByKey.get(day.date)
                  const isToday = day.date === today
                  const isAhead = day.date >= aheadFrom
                  const showSlot = day.inMonth && isAhead && planned.has(day.weekday) && dayPosts.length === 0
                  return (
                    <td className="h-24 border border-border p-1.5 align-top" key={day.date}>
                      <div className={`flex h-full flex-col gap-1 ${day.inMonth ? '' : 'opacity-40'}`}>
                        <span
                          className={`machine inline-grid size-6 place-items-center rounded-full text-caption ${
                            isToday ? 'bg-primary text-on-primary dark:bg-accent dark:text-ink' : 'text-text'
                          }`}
                        >
                          {day.dayOfMonth}
                        </span>
                        {keyDate ? (
                          <span className="truncate rounded bg-neutral-soft px-1.5 py-0.5 text-[11px] text-on-neutral-soft" title={keyDate.name}>
                            {keyDate.name}
                          </span>
                        ) : null}
                        {(notesByDate.get(day.date) ?? []).map((note) => (
                          <span
                            className="truncate rounded border border-primary/50 px-1.5 py-0.5 text-[11px] text-text dark:border-accent/60"
                            key={note.id}
                            title={note.title}
                          >
                            {note.title}
                          </span>
                        ))}
                        {(filmByDate.get(day.date) ?? []).map((film) => (
                          <span
                            className="truncate rounded bg-primary/10 px-1.5 py-0.5 text-[11px] text-text dark:bg-accent/15"
                            key={film.id}
                            title={`Film: ${film.title}`}
                          >
                            Film: {film.title}
                          </span>
                        ))}
                        {dayPosts.slice(0, 3).map((post) => (
                          <span className="flex items-center gap-1 truncate text-[11px] text-text" key={post.id} title={post.title}>
                            <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${PLATFORM_DOT[post.platform] ?? 'bg-text-muted'}`} />
                            <span className="sr-only">{PLATFORM_NAME[post.platform] ?? post.platform}: </span>
                            <span className="truncate">{post.title}</span>
                          </span>
                        ))}
                        {dayPosts.length > 3 ? (
                          <span className="text-[11px] text-text-muted">+{dayPosts.length - 3} more</span>
                        ) : null}
                        {showSlot ? (
                          <span className="mt-auto rounded border border-dashed border-border px-1.5 py-0.5 text-[11px] text-text-muted">
                            Planned slot
                          </span>
                        ) : null}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="m-0 text-caption text-text-muted">
        Dashed boxes are your plan’s open slots on days ahead. Outlined lines are your own dates; “Film:” is a filming day you planned. Posts appear as they are scheduled.
      </p>
    </div>
  )
}
