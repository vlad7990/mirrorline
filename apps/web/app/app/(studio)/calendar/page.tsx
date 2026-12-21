import type { Metadata } from 'next'

import {
  PlanCard,
  PlatformFilter,
  ViewTabs,
  type CalendarViewKey,
} from '@/components/calendar/calendar-planner'
import { CalendarView } from '@/components/calendar/calendar-view'
import { MonthView } from '@/components/calendar/month-view'
import { PipelineBoard } from '@/components/calendar/pipeline-board'
import { PathToFirstPost } from '@/components/calendar/path-to-first-post'
import { keyDatesBetween } from '@/lib/calendar/key-dates'
import { monthAt, monthGrid } from '@/lib/calendar/month'
import { pathToFirstPost } from '@/lib/calendar/pipeline'
import { plannedWeekdays } from '@/lib/calendar/plan'
import { readPipeline } from '@/lib/calendar/read-pipeline'
import { datedLines } from '@/lib/calendar/notes'
import { readCalendarNotes, readPostingPlan, readPostsBetween, weekLoads } from '@/lib/calendar/read-plan'
import { readReadyToFilmList } from '@/lib/review/read-review'
import { isVideoEnabled } from '@/lib/video/feature-flag'
import { readShellFacts } from '@/lib/workspace/read-shell'
import { clampWeekOffset, readWeekSchedule } from '@/lib/workspace/read-week-schedule'
import { addDays } from '@/lib/workspace/week-schedule'

export const metadata: Metadata = {
  title: 'Calendar',
  description:
    'The week ahead on each platform, and the posts still waiting for your approval.',
}

type Params = Record<string, string | string[] | undefined>

function one(params: Params, key: string): string | undefined {
  const value = params[key]
  return Array.isArray(value) ? value[0] : value
}

const VIEWS: readonly CalendarViewKey[] = ['week', 'month', 'pipeline']

/**
 * S6 · Calendar (D211).
 *
 * Three views over the same rows — Week, Month and Pipeline — under one plan:
 * the posting cadence from this account's own Niche Scan, four weeks of
 * planned against scheduled, and the key dates ahead. An account with
 * nothing scheduled, which is every real account until the Publisher posts,
 * sees the road to its first post and the ideas waiting to be filmed.
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const view = VIEWS.find((key) => key === one(params, 'view')) ?? 'week'
  const weekOffset = clampWeekOffset(one(params, 'week'))
  const monthOffset = clampWeekOffset(one(params, 'month'))
  const platform = one(params, 'platform') ?? null

  const [week, pipeline, toFilm, shell, plan] = await Promise.all([
    readWeekSchedule(new Date(), view === 'week' ? weekOffset : 0),
    readPipeline(),
    readReadyToFilmList().catch(() => []),
    readShellFacts(),
    readPostingPlan(),
  ])

  const today = week.today
  // Display only: which days count as "ahead" when the workspace has no zone
  // captured. Nothing is highlighted as *today* on this guess (D97).
  const aheadFrom = today ?? new Date().toISOString().slice(0, 10)
  const path = pathToFirstPost(pipeline.counts, shell.connections?.connected ?? null, {
    videoEnabled: isVideoEnabled(),
  })
  const nothingScheduled = pipeline.counts.scheduled + pipeline.counts.posted === 0

  // Four weeks from the week on screen, against the plan.
  const firstDate = week.schedule.days[0]?.date ?? (today ?? new Date().toISOString().slice(0, 10))
  const fourWeeksEnd = addDays(firstDate, 27)
  const datesFrom = today ?? firstDate
  const datesTo = addDays(datesFrom, 27)
  const [nearPosts, nearNotes] = await Promise.all([
    readPostsBetween(firstDate, fourWeeksEnd),
    readCalendarNotes(datesFrom, datesTo),
  ])
  const loads = weekLoads(firstDate, 4, plan?.perWeek ?? 0, nearPosts)
  const datesAhead = datedLines(nearNotes, keyDatesBetween(datesFrom, datesTo))

  const planner = (
    <div className="flex flex-col gap-4">
      <ViewTabs current={view} />
      <PlanCard addFrom={aheadFrom} dates={datesAhead} loads={loads} plan={plan} />
    </div>
  )

  if (view === 'pipeline') {
    return (
      <div className="flex min-w-0 flex-col gap-5" data-print-region>
        <PipelineBoard planner={planner} stages={pipeline.stages} />
      </div>
    )
  }

  if (view === 'month') {
    const { year, month } = monthAt(today ?? firstDate, monthOffset)
    const weeks = monthGrid(year, month)
    const start = weeks[0]?.[0]?.date ?? firstDate
    const end = weeks.at(-1)?.[6]?.date ?? firstDate
    const [posts, monthNotes] = await Promise.all([readPostsBetween(start, end), readCalendarNotes(start, end)])
    const filmDays = toFilm.flatMap((idea) =>
      idea.filmOn && idea.filmOn >= start && idea.filmOn <= end
        ? [{ id: idea.id, date: idea.filmOn, title: idea.title }]
        : [],
    )
    return (
      <div className="flex min-w-0 flex-col gap-5" data-print-region>
        <MonthView
          aheadFrom={aheadFrom}
          filmDays={filmDays}
          notes={monthNotes}
          planner={
            <>
              {planner}
              {nothingScheduled ? <PathToFirstPost steps={path} /> : null}
            </>
          }
          keyDates={keyDatesBetween(start, end)}
          month={month}
          offset={monthOffset}
          plannedWeekdays={plan ? plannedWeekdays(plan.perWeek) : []}
          posts={posts}
          today={today}
          weeks={weeks}
          year={year}
        />
      </div>
    )
  }

  // Week. The platform filter narrows the rows it draws, never the data read.
  const platforms = week.schedule.rows.map((row) => ({ key: row.platform, label: row.platformLabel }))
  const schedule =
    platform === null
      ? week.schedule
      : { ...week.schedule, rows: week.schedule.rows.filter((row) => row.platform === platform) }
  const posts = platform === null ? week.posts : week.posts.filter((post) => post.platform === platform)

  return (
    <div className="flex min-w-0 flex-col gap-5" data-print-region>
      <CalendarView
        path={nothingScheduled ? path : []}
        planner={
          <div className="flex flex-col gap-4">
            {planner}
            <PlatformFilter current={platform} platforms={platforms} />
          </div>
        }
        posts={posts}
        schedule={schedule}
        toFilm={toFilm}
        minFilmDate={aheadFrom}
        weekOffset={weekOffset}
      />
    </div>
  )
}
