import type { Metadata } from 'next'

import { CalendarView } from '@/components/calendar/calendar-view'
import { pathToFirstPost } from '@/lib/calendar/pipeline'
import { readPipeline } from '@/lib/calendar/read-pipeline'
import { readReadyToFilmList } from '@/lib/review/read-review'
import { isVideoEnabled } from '@/lib/video/feature-flag'
import { readShellFacts } from '@/lib/workspace/read-shell'
import { clampWeekOffset, readWeekSchedule } from '@/lib/workspace/read-week-schedule'

export const metadata: Metadata = {
  title: 'Calendar',
  description:
    'The week ahead on each platform, and the posts still waiting for your approval.',
}

/**
 * S6 · Calendar.
 *
 * D211: the week can be walked (`?week=-1`, `?week=1`), and an account with
 * nothing scheduled — every real account until the Publisher posts — sees
 * the road to its first post and the ideas waiting to be filmed, not a blank
 * grid.
 */
export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const weekOffset = clampWeekOffset(Array.isArray(params.week) ? params.week[0] : params.week)

  const [{ schedule, posts }, pipeline, toFilm, shell] = await Promise.all([
    readWeekSchedule(new Date(), weekOffset),
    readPipeline(),
    readReadyToFilmList().catch(() => []),
    readShellFacts(),
  ])

  const path = pathToFirstPost(pipeline.counts, shell.connections?.connected ?? null, {
    videoEnabled: isVideoEnabled(),
  })

  return (
    <CalendarView
      path={path}
      posts={posts}
      schedule={schedule}
      toFilm={toFilm}
      weekOffset={weekOffset}
    />
  )
}
