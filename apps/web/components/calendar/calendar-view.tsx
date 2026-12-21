'use client'

/**
 * S6 · Calendar and approvals.
 *
 * ============================================================================
 * The week is a prop now, not a module constant (B2.2)
 * ============================================================================
 *
 * It used to be `weekSchedule` and `weekPosts` from `@mirrorline/mock`, read at
 * module scope — so everything derived from them (the first day, tomorrow, the
 * platform count, the day options) could be a module constant too. The week is
 * now `scheduled_posts` for the signed-in workspace, fetched by
 * `read-week-schedule.ts` in the route and handed down.
 *
 * Every one of those derived values therefore moved inside the component and
 * became a `useMemo`. That is not ceremony: a module constant computed from
 * props is computed once per *process*, so the second workspace to render on a
 * warm server would have been shown the first one's week.
 *
 * Statuses are still the one piece of state this screen owns, and still
 * session-only — approving a post is a later write, not this one. Every update
 * replaces the map rather than editing it.
 */

import type { PostStatus, ScheduledPost, WeekSchedule } from '@mirrorline/mock'
import {
  Card,
  Dialog,
  DialogDescription,
  DialogTitle,
  Drawer,
  Eyebrow,
  Toast,
} from '@mirrorline/ui'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useMemo, useState, type ReactNode } from 'react'

import type { PathStep } from '@/lib/calendar/pipeline'
import type { ReadyToFilm } from '@/lib/review/review-kinds'

import { useIsWide } from '@/lib/motion/use-is-wide'

import { PathToFirstPost } from './path-to-first-post'
import { ToFilmTray } from './to-film-tray'
import { useScheduleMoves } from '@/lib/studio/schedule-moves-context'
import {
  applyMoves,
  movedPost,
  movedWeekPosts,
  type PostMove,
  timeSlotsFor,
} from '@/lib/studio/schedule-moves'

import { PostPanel } from './post-panel'
import { type DropTarget, useChipDrag } from './use-chip-drag'
import { WeekGrid } from './week-grid'

/* -------------------------------------------------------------------------- */
/* Constants that do not depend on the week                                    */
/* -------------------------------------------------------------------------- */

/** The panel opens on the second chip of tomorrow's first platform row. */
const DEFAULT_SELECTION_INDEX = 1

/** How long a confirmation stays on screen. */
const TOAST_MS = 4000
/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

interface ToastState {
  readonly title: string
  readonly description: string
}

/* -------------------------------------------------------------------------- */
/* View                                                                        */
/* -------------------------------------------------------------------------- */

export interface CalendarViewProps {
  /** This workspace's week, built from `scheduled_posts` by the route. */
  readonly schedule: WeekSchedule
  /** The same posts, flat — the panel and the counters index by them. */
  readonly posts: readonly ScheduledPost[]
  /** D211: weeks from this one (0 is this week), for the week links. */
  readonly weekOffset?: number
  /** D211: what has to happen before the first post, ticked from real rows. */
  readonly path?: readonly PathStep[]
  /** D211: approved ideas nobody has filmed yet. */
  readonly toFilm?: readonly ReadyToFilm[]
  /** D211: the views and plan above the grid, rendered by the route. */
  readonly planner?: ReactNode
  /** D214: the earliest day a filming day may be set to. */
  readonly minFilmDate?: string
}

export function CalendarView({
  schedule: weekSchedule,
  posts: weekPosts,
  weekOffset = 0,
  path = [],
  toFilm = [],
  planner = null,
  minFilmDate = '',
}: CalendarViewProps) {
  /**
   * Reschedules made in this session, keyed by post.
   *
   * **Held in the studio layout rather than here**, since C3. They were local
   * state while the calendar was the only thing that could reschedule
   * anything; the co-pilot's Approve is the second, and it has to perform the
   * same move rather than a second copy of it (18 §2.3). The lifetime is
   * unchanged — a client-side navigation keeps them, a reload does not, which
   * is what "not saved" promises.
   */
  const { moves, movePost } = useScheduleMoves()

  /* ---------------------------------------------------------------------- */
  /* Read off the week, which is now a prop                                 */
  /* ---------------------------------------------------------------------- */

  const firstDay = weekSchedule.days[0] ?? null

  /**
   * Tomorrow, which the batch bar and the grid's highlight both need.
   *
   * Null when no day is today — which happens when the workspace has no time
   * zone captured (D97), because nothing is highlighted on a guess. The bar
   * then has nothing to approve, which is the honest degradation.
   */
  const tomorrow = useMemo(() => {
    const todayIndex = weekSchedule.days.findIndex((day) => day.isToday)
    return todayIndex >= 0 ? (weekSchedule.days[todayIndex + 1] ?? null) : null
  }, [weekSchedule])

  const defaultPostId = useMemo(() => {
    const firstRowTomorrow = tomorrow
      ? (weekSchedule.rows[0]?.cells.find((cell) => cell.date === tomorrow.date)?.posts ?? [])
      : []

    return (
      firstRowTomorrow[DEFAULT_SELECTION_INDEX]?.id ??
      firstRowTomorrow[0]?.id ??
      weekPosts[0]?.id ??
      null
    )
  }, [tomorrow, weekPosts, weekSchedule])

  const postById = useMemo<ReadonlyMap<string, ScheduledPost>>(
    () => new Map(weekPosts.map((post) => [post.id, post])),
    [weekPosts],
  )

  const dayLabelByDate = useMemo<Readonly<Record<string, string>>>(
    () =>
      Object.fromEntries(
        weekSchedule.days.map((day) => [day.date, `${day.dayLabel} ${day.dayOfMonth}`]),
      ),
    [weekSchedule],
  )

  /** The days, in grid order, for the "Move to…" menu. */
  const dayOptions = useMemo(
    () =>
      weekSchedule.days.map((day) => ({
        value: day.date,
        label: `${day.dayLabel} ${day.dayOfMonth}`,
      })),
    [weekSchedule],
  )

  const platformCount = weekSchedule.rows.length

  /** Measured off the grid rather than asserted, so the eyebrow cannot lie. */
  const { minPerDay, maxPerDay } = useMemo(() => {
    const counts = weekSchedule.rows.flatMap((row) => row.cells.map((cell) => cell.posts.length))
    return {
      minPerDay: counts.length > 0 ? Math.min(...counts) : 0,
      maxPerDay: counts.length > 0 ? Math.max(...counts) : 0,
    }
  }, [weekSchedule])

  const [selectedPostId, setSelectedPostId] = useState<string | null>(defaultPostId)
  const [isDrawerOpen, setDrawerOpen] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)

  const isWide = useIsWide()

  // D211: statuses are the stored ones. The screen used to hold approvals
  // in memory that a reload threw away; approving returns with the Publisher.
  const statusOf = useCallback((post: ScheduledPost): PostStatus => post.status, [])

  const handleSelect = useCallback(
    (postId: string) => {
      setSelectedPostId(postId)
      if (!isWide) setDrawerOpen(true)
    },
    [isWide],
  )

  /**
   * The week as the grid should draw it, with any in-flight move applied.
   *
   * `weekSchedule` is in the deps because it is a prop now. The route
   * revalidates after a move, so a list of `[moves]` alone would redraw from
   * the week this component first rendered with — the chip would appear to
   * move, then the server's answer would arrive and be ignored.
   */
  const schedule = useMemo(() => applyMoves(weekSchedule, moves), [moves, weekSchedule])
  const posts = useMemo(() => movedWeekPosts(weekPosts, moves), [moves, weekPosts])

  /**
   * One place both paths land, so the drag and the menu cannot drift apart —
   * same write, same confirmation, same wording.
   */
  const handleMove = useCallback(
    async (postId: string, move: PostMove) => {
      // Three outcomes, and each gets what it deserves. `unchanged` is a drop
      // onto the day a post is already in: not a move, and a toast for it
      // would be the screen claiming to have done something it did not.
      const outcome = await movePost(postId, move)

      if (outcome.status === 'unchanged') return

      if (outcome.status === 'failed') {
        // The chip has already snapped back by the time this renders — the
        // provider rolled the move back before resolving. So the toast says
        // what is true rather than apologising for something still on screen.
        setToast({ title: 'Not moved', description: outcome.message })
        return
      }

      setToast({
        title: `Moved to ${dayLabelByDate[move.date] ?? 'another day'}, ${move.timeLabel}`,
        description: 'Saved to your schedule. Nothing has been published.',
      })
    },
    [dayLabelByDate, movePost],
  )

  /**
   * A drop changes the day and keeps the time, because a day column has no
   * finer target inside it. Inventing a time from the drop's y position would
   * be a number the reader did not choose.
   */
  const handleDrop = useCallback(
    (postId: string, target: DropTarget) => {
      const post = posts.find((candidate) => candidate.id === postId)
      if (!post) return
      handleMove(postId, { date: target.date, time24: post.time24, timeLabel: post.timeLabel })
    },
    [handleMove, posts],
  )

  const { drag, onChipPointerDown } = useChipDrag(handleDrop)

  /** Tomorrow's set changes when a post is moved on or off that day. */
  const tomorrowPosts = useMemo(
    () => (tomorrow ? posts.filter((post) => post.date === tomorrow.date) : []),
    [posts, tomorrow],
  )

  const pendingTomorrow = useMemo(
    () => tomorrowPosts.filter((post) => post.status === 'needs-review'),
    [tomorrowPosts],
  )

  // Read through the moves, or the panel would keep describing the day the
  // post was on before it was dragged.
  const selectedBase = selectedPostId ? (postById.get(selectedPostId) ?? null) : null
  const selectedPost = selectedBase ? movedPost(selectedBase, moves) : null

  const panel = selectedPost ? (
    <PostPanel
      key={selectedPost.id}
      post={selectedPost}
      status={statusOf(selectedPost)}
      dayLabel={dayLabelByDate[selectedPost.date] ?? ''}
      days={dayOptions}
      slots={timeSlotsFor(weekSchedule, selectedPost.platform)}
      onMove={handleMove}
    />
  ) : (
    <p className="m-0 text-body text-text-muted">Choose a post on the calendar to review it.</p>
  )

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Eyebrow>
            {platformCount === 0 ? (
              // D211: "0 platforms · 0 to 0 posts a day each" described a
              // Publisher that is not connected as one that posts nothing.
              <>Publisher agent · not connected yet</>
            ) : (
              <>
                {/* Counts read off the grid itself, so they are measured. */}
                Publisher agent · <span className="machine">{platformCount}</span>{' '}
                {platformCount === 1 ? 'platform' : 'platforms'} ·{' '}
                <span className="machine">
                  {minPerDay === maxPerDay ? maxPerDay : `${minPerDay} to ${maxPerDay}`}
                </span>{' '}
                posts a day each
              </>
            )}
          </Eyebrow>
          <h1 className="m-0 font-heading text-headline text-text">
            {firstDay ? `Week of ${firstDay.dayOfMonth} ${firstDay.monthLabel}` : 'This week'}
          </h1>
        </div>
        <WeekNav weekOffset={weekOffset} />
      </header>

      {planner}

      {path.length > 0 ? <PathToFirstPost steps={path} /> : null}

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <Card as="section" aria-labelledby="week-grid-heading" padding="sm" className="min-w-0">
          <h2 id="week-grid-heading" className="sr-only">
            Posts this week, by platform
          </h2>
          {/* "Sample data, not saved" was here until B2.2, and it has been
              removed because it stopped being true: these are this workspace's
              own posts, and a move is written to `scheduled_posts`. Leaving it
              would be the mirror of the dishonesty it was added to prevent —
              telling somebody their change was not saved when it was.

              Non-negotiable 7 is unaffected: it requires demo data to be
              labelled, and there is none left on this screen. The sentence
              still says what a move does *not* do, because the Publisher does
              not exist yet and "rescheduled" could be read as "reposted". */}
          <p className="m-0 mb-2.5 text-caption text-text-muted">
            Drag a post to another day, or use <strong className="font-semibold">Move to…</strong>{' '}
            on the right. Changing a time here changes the schedule, not anything already
            published.
          </p>
          <WeekGrid
            schedule={schedule}
            highlightDate={tomorrow?.date ?? null}
            statusOf={statusOf}
            selectedPostId={selectedPostId}
            onSelect={handleSelect}
            drag={drag}
            onChipPointerDown={onChipPointerDown}
          />
        </Card>

        <div className="flex min-w-0 flex-col gap-5">
          <ToFilmTray ideas={toFilm} minDate={minFilmDate} />
          <Card as="aside" aria-labelledby="selected-post-heading" className="hidden min-w-0 xl:block">
            <h2 id="selected-post-heading" className="sr-only">
              Selected post
            </h2>
            {panel}
          </Card>
        </div>
      </div>

      {/* The ghost. `fixed` and `pointer-events-none`, so it never becomes
          the element under the pointer and steals its own drop target. */}
      {drag ? (
        <div
          aria-hidden="true"
          data-drag-ghost="true"
          className="pointer-events-none fixed z-50 w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-md border border-ink bg-surface p-1 opacity-90 shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
          style={{ left: drag.x, top: drag.y }}
        >
          <span className="machine block text-[11px] font-bold leading-tight text-text">
            {drag.timeLabel}
          </span>
          <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-[11px] leading-tight text-text">
            {drag.title}
          </span>
          <span className="mt-0.5 block text-[9px] leading-tight text-text-muted">
            {drag.over ? 'Drop to move' : 'Drop on a day in this row'}
          </span>
        </div>
      ) : null}

      <BatchBar
        readyCount={tomorrowPosts.length}
        pendingCount={pendingTomorrow.length}
        dayLabel={tomorrow ? (dayLabelByDate[tomorrow.date] ?? '') : ''}
      />

      {/* Below xl the same panel arrives as a focus-trapped, Escape-closable
          drawer. The aside above is `hidden xl:block` — CSS — so this `open`
          expression is the whole of this route's exposure to viewport width,
          and `isDrawerOpen` starts `false`, so the first render is the same
          tree at 390 as at 1440. That is the short form of why React #418
          cannot be width-specific here; the long form is in
          `lib/motion/use-is-wide.ts`, and the history is D55 and D63. */}
      <Dialog open={!isWide && isDrawerOpen} onOpenChange={setDrawerOpen}>
        <Drawer>
          <DialogTitle>Selected post</DialogTitle>
          <DialogDescription className="sr-only">
            Review this post, edit its caption, then approve it or send it back.
          </DialogDescription>
          {panel}
        </Drawer>
      </Dialog>

      <Toast
        open={toast !== null}
        title={toast?.title ?? ''}
        description={toast?.description}
        durationMs={TOAST_MS}
        onDismiss={() => setToast(null)}
        // A fixed element wider than the viewport would scroll the page.
        className="max-w-[calc(100vw-32px)]"
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Batch bar                                                                   */
/* -------------------------------------------------------------------------- */

interface BatchBarProps {
  /** Everything scheduled for tomorrow. */
  readyCount: number
  /** How many of those still wait for a person. */
  pendingCount: number
  dayLabel: string
}

/**
 * DESIGN.md "Ink": tomorrow, in one sentence.
 *
 * D211 removed "Approve all" and the "See results" link. The button approved
 * in memory only — a reload undid it — and then promised the Publisher would
 * post, which no Publisher could. Approving returns with the Publisher.
 */
function BatchBar({ readyCount, pendingCount, dayLabel }: BatchBarProps) {
  const ready = <span className="machine">{readyCount}</span>
  const pending = <span className="machine">{pendingCount}</span>

  // Nothing scheduled is not an approval, and "0" is not a measurement: the
  // empty sentence `demo-path.spec.ts` guards (V1).
  let message: ReactNode = <>Nothing is scheduled for tomorrow yet.</>
  if (readyCount > 0 && pendingCount > 0) {
    message = (
      <>
        Tomorrow{dayLabel ? `, ${dayLabel}` : ''}: {ready} {readyCount === 1 ? 'post' : 'posts'}{' '}
        scheduled, {pending} waiting for your approval.
      </>
    )
  } else if (readyCount > 0) {
    message = (
      <>
        Tomorrow{dayLabel ? `, ${dayLabel}` : ''}: {ready} {readyCount === 1 ? 'post' : 'posts'}{' '}
        scheduled.
      </>
    )
  }

  return (
    <Card
      as="section"
      aria-label="Tomorrow's approvals"
      tone="ink"
      padding="none"
      className="flex flex-wrap items-center justify-between gap-3 px-[18px] py-3.5"
    >
      <p className="m-0 text-body">{message}</p>
      <span className="text-meta text-on-ink/70">Nothing posts until you approve it.</span>
    </Card>
  )
}

/* -------------------------------------------------------------------------- */
/* Week links (D211)                                                           */
/* -------------------------------------------------------------------------- */

const NAV_LINK =
  'press inline-flex min-h-10 items-center gap-1 rounded-md border border-border px-3 text-label text-text hover:border-primary hover:text-primary dark:hover:border-accent dark:hover:text-accent'

function weekHref(offset: number): string {
  return offset === 0 ? '/app/calendar' : `/app/calendar?week=${offset}`
}

function WeekNav({ weekOffset }: { readonly weekOffset: number }) {
  return (
    <nav aria-label="Weeks" className="flex items-center gap-2">
      <Link aria-label="Previous week" className={NAV_LINK} href={weekHref(weekOffset - 1)} scroll={false}>
        <ChevronLeft aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">Previous</span>
      </Link>
      <Link
        aria-current={weekOffset === 0 ? 'page' : undefined}
        className={`${NAV_LINK} ${weekOffset === 0 ? 'border-primary text-primary dark:border-accent dark:text-accent' : ''}`}
        href={weekHref(0)}
        scroll={false}
      >
        This week
      </Link>
      <Link aria-label="Next week" className={NAV_LINK} href={weekHref(weekOffset + 1)} scroll={false}>
        <span className="hidden sm:inline">Next</span>
        <ChevronRight aria-hidden="true" className="size-4" />
      </Link>
    </nav>
  )
}
