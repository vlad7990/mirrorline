import { Button, Card } from '@mirrorline/ui'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { ArrowRight, Check, Scissors } from 'lucide-react'

import { GoalProgress } from '@/components/kpi/goal-progress'
import { SAMPLE_GOAL, SAMPLE_HEADLINE_KPIS } from '@/components/kpi/sample-dashboard'
import { SampleDataLabel } from '@/components/marketing/primitives'
import { KpiGrid } from '@/components/studio/kpi-grid'
import { doneCount, nextStep, type ChecklistStep } from '@/lib/home/checklist'
import { ONBOARDING } from '@/lib/routes'
import { PACE_LABELS, keyResultPace, type GoalCascade } from '@/lib/studio/cascade'

import { type BestVideo, type EpisodeSummary, type WeekStripDay, ORIGIN_TAG } from './home-today'
import { VideoStill } from './video-still'

/**
 * The four Home cards added by D186: getting started, the week at a glance,
 * episodes and their clips, and the week's best video. Each takes its data and
 * an `isSample` flag; the page decides which it gets.
 */

const CARD_LINK =
  'text-label font-medium text-primary underline-offset-4 hover:underline dark:text-accent'

function CardTitle({
  id,
  children,
  isSample = false,
}: {
  readonly id: string
  readonly children: React.ReactNode
  readonly isSample?: boolean
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h2 id={id} className="m-0 font-heading text-title text-text">
        {children}
      </h2>
      {isSample ? <SampleDataLabel /> : null}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Getting started                                                             */
/* -------------------------------------------------------------------------- */

export function SetupChecklistCard({ steps }: { readonly steps: readonly ChecklistStep[] }) {
  const done = doneCount(steps)
  const next = nextStep(steps)
  if (next === null) return null

  const percent = Math.round((done / steps.length) * 100)

  return (
    <Card as="section" aria-labelledby="setup-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle id="setup-heading">Get set up</CardTitle>
          <p className="m-0 text-caption text-text-muted">
            {done} of {steps.length} done. Each step unlocks the next part of the service.
          </p>
        </div>
        <Button asChild variant="primary">
          <Link href={next.href}>
            {next.actionLabel}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Button>
      </div>

      <div
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        className="h-1.5 overflow-hidden rounded-full bg-surface-subtle"
      >
        <span
          className="bar-grow block h-full rounded-full bg-gold-gradient"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((step, index) => {
          const isNext = step.key === next.key
          return (
            <li
              key={step.key}
              className="log-in stagger"
              style={{ '--index': index } as CSSProperties}
            >
              <Link
                href={step.href}
                className={[
                  'press flex h-full flex-col gap-1.5 rounded-lg border p-3 transition-colors',
                  isNext
                    ? 'border-gold-500/70 bg-accent-soft/40 hover:border-gold-500'
                    : 'border-border hover:border-border-strong',
                ].join(' ')}
              >
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={[
                      'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold',
                      step.done ? 'bg-success text-on-ink-900' : 'border border-border-strong text-text-muted',
                    ].join(' ')}
                  >
                    {step.done ? <Check size={12} strokeWidth={3} /> : index + 1}
                  </span>
                  <span
                    className={[
                      'text-label font-medium',
                      step.done ? 'text-text-muted line-through decoration-1' : 'text-text',
                    ].join(' ')}
                  >
                    {step.title}
                  </span>
                  <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
                </span>
                {/* A done step keeps its title and drops its explanation, so
                    the list gets shorter as the account moves along — on a
                    phone it stacks five deep (D187). */}
                {step.done ? null : (
                  <span className="text-caption text-text-muted">{step.detail}</span>
                )}
              </Link>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

/* -------------------------------------------------------------------------- */
/* The week at a glance                                                        */
/* -------------------------------------------------------------------------- */

export function WeekStripCard({
  days,
  isSample,
}: {
  readonly days: readonly WeekStripDay[]
  readonly isSample: boolean
}) {
  if (days.length === 0) return null
  const total = days.reduce((sum, day) => sum + day.count, 0)
  const peak = Math.max(1, ...days.map((day) => day.count))

  return (
    <Card as="section" aria-labelledby="week-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <CardTitle id="week-heading" isSample={isSample}>
            This week
          </CardTitle>
          <p className="m-0 text-caption text-text-muted">
            {total === 0 ? 'Nothing on the calendar yet.' : `${total} posts on the calendar`}
          </p>
        </div>
        <Link href="/app/calendar" className={CARD_LINK}>
          Open calendar
        </Link>
      </div>

      <ol className="m-0 grid list-none grid-cols-7 gap-1.5 p-0">
        {days.map((day, index) => (
          <li
            key={day.date}
            className="log-in stagger"
            style={{ '--index': Math.min(index, 6) } as CSSProperties}
          >
            <Link
              href="/app/calendar"
              aria-current={day.isToday ? 'date' : undefined}
              className={[
                'press flex flex-col items-center gap-1 rounded-lg border px-1 py-2 transition-colors',
                day.isToday
                  ? 'border-gold-500/70 bg-accent-soft/40'
                  : 'border-border hover:border-border-strong',
              ].join(' ')}
            >
              <span className="text-caption text-text-muted">{day.dayLabel}</span>
              <span className="machine text-label font-semibold text-text">{day.dayOfMonth}</span>
              {/* A bar per day, scaled to the busiest one: the shape of the
                  week before the numbers. */}
              <span aria-hidden="true" className="flex h-6 w-2 items-end overflow-hidden rounded-full bg-surface-subtle">
                <span
                  className="block w-full rounded-full bg-gold-gradient"
                  style={{ height: `${Math.round((day.count / peak) * 100)}%` }}
                />
              </span>
              <span className="text-caption text-text-muted">
                {day.count === 0 ? '—' : day.count}
                <span className="sr-only"> {day.count === 1 ? 'post' : 'posts'}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  )
}

/* -------------------------------------------------------------------------- */
/* Episodes and their clips                                                    */
/* -------------------------------------------------------------------------- */

export function EpisodesCard({
  episodes,
  isSample,
}: {
  readonly episodes: readonly EpisodeSummary[]
  readonly isSample: boolean
}) {
  return (
    <Card as="section" aria-labelledby="episodes-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <CardTitle id="episodes-heading" isSample={isSample}>
            From your long videos
          </CardTitle>
          <p className="m-0 text-caption text-text-muted">
            Every clip is marked with the episode it came from.
          </p>
        </div>
        <Link href="/app/upload" className={CARD_LINK}>
          Upload another
        </Link>
      </div>

      {episodes.length === 0 ? (
        <p className="m-0 border-t border-border pt-3 text-body text-text-muted">
          Upload a podcast, webinar or talk you own, and its clips show up here.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {episodes.map((episode) => (
            <li
              key={episode.id}
              className="group flex flex-wrap items-center gap-4 border-t border-border py-3"
            >
              <VideoStill
                posterSrc={episode.posterSrc}
                format="long"
                origin="episode"
                durationLabel={episode.durationLabel}
              />
              <div className="flex min-w-[180px] flex-1 flex-col gap-1.5">
                <span className="text-label font-medium text-text">{episode.title}</span>
                <span className="flex items-center gap-1.5 text-caption font-semibold text-primary dark:text-accent">
                  <Scissors aria-hidden="true" size={12} />
                  {episode.clips} {episode.clips === 1 ? ORIGIN_TAG.clip.toLowerCase() : 'clips'} made
                </span>
                <ClipFunnel episode={episode} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Made → passed the gate → on the calendar, as three small figures. */
function ClipFunnel({ episode }: { readonly episode: EpisodeSummary }) {
  const steps = [
    { label: 'passed', value: episode.passed },
    { label: 'need review', value: episode.needsReview },
    { label: 'blocked', value: episode.blocked },
    { label: 'on the calendar', value: episode.scheduled },
  ]
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-text-muted">
      {steps.map((step) => (
        <span key={step.label}>
          <span className="machine font-semibold text-text">{step.value}</span> {step.label}
        </span>
      ))}
    </span>
  )
}

/* -------------------------------------------------------------------------- */
/* Best video of the week                                                      */
/* -------------------------------------------------------------------------- */

const NUMBER = new Intl.NumberFormat('en-US')

export function BestVideoCard({
  video,
  isSample,
}: {
  readonly video: BestVideo | null
  readonly isSample: boolean
}) {
  return (
    <Card as="section" aria-labelledby="best-video-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle id="best-video-heading" isSample={isSample}>
          Best video this week
        </CardTitle>
        <Link href="/app/results" className={CARD_LINK}>
          Results
        </Link>
      </div>

      {video === null ? (
        <p className="m-0 border-t border-border pt-3 text-body text-text-muted">
          Once your posts have a week of views, the one that did best shows up here, with why.
        </p>
      ) : (
        <div className="group flex gap-4 border-t border-border pt-3">
          <VideoStill
            posterSrc={video.posterSrc}
            format="short"
            origin={video.origin}
            size="md"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-label font-medium text-text">{video.title}</span>
            <span className="text-caption text-text-muted">
              {ORIGIN_TAG[video.origin]}
              {video.originDetail ? ` · ${video.originDetail}` : ''} · {video.platformLabel}
            </span>
            <dl className="m-0 grid grid-cols-3 gap-2">
              {[
                ['Views', video.views],
                ['Clicks', video.clicks],
                ['Calls', video.calls],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col">
                  <dt className="text-caption text-text-muted">{label}</dt>
                  <dd className="machine m-0 text-label font-semibold text-text">
                    {NUMBER.format(value as number)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="m-0 text-caption text-text-muted">{video.why}</p>
          </div>
        </div>
      )}
    </Card>
  )
}

/* -------------------------------------------------------------------------- */
/* Your goal (D187)                                                            */
/* -------------------------------------------------------------------------- */

const GOAL_TILES = 3

/**
 * This account's own goal when it has one: the outcome in their words, the
 * first key result as the bar, and up to three key results as tiles. With no
 * goal, a live account is asked to set one rather than shown somebody else's
 * "52 of 120 leads". Only an account with nothing at all sees the sample.
 */
export function GoalCard({
  goal,
  isLive,
}: {
  readonly goal: GoalCascade | null
  readonly isLive: boolean
}) {
  if (goal === null && isLive) return <NoGoalCard />
  if (goal === null) return <SampleGoalCard />

  const keyResults = goal.objectives.flatMap((objective) => objective.keyResults)
  const headline = keyResults[0]

  return (
    <Card
      as="section"
      aria-labelledby="home-goal"
      className="log-in stagger flex flex-col gap-6"
      style={{ '--index': 0 } as CSSProperties}
    >
      <GoalHeading />
      {headline ? (
        <GoalProgress
          outcome={goal.outcome}
          current={headline.current}
          target={headline.target}
          unitLabel={headline.unitLabel}
          periodElapsed={goal.periodElapsed}
          periodLabel={goal.periodLabel}
          animateFill
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <p className="m-0 text-label font-medium text-text">{goal.outcome}</p>
          <p className="m-0 text-caption text-text-muted">
            Targets come next. The Performance Analyst proposes them from your first two weeks of
            numbers, and you can change any of them.
          </p>
        </div>
      )}
      {keyResults.length > 0 ? (
        <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {keyResults.slice(0, GOAL_TILES).map((keyResult, index) => {
            const pace = keyResultPace(keyResult, goal.periodElapsed)
            return (
              <li
                key={keyResult.id}
                className="log-in stagger flex min-w-0 flex-col gap-2 rounded-lg border border-border p-4"
                style={{ '--index': index + 1 } as CSSProperties}
              >
                <span className="text-caption text-text-muted">{keyResult.label}</span>
                <span className="machine text-[1.75rem] leading-none font-semibold text-text">
                  {keyResult.current === null ? '—' : NUMBER.format(keyResult.current)}
                </span>
                <span className="text-caption text-text-muted">
                  {keyResult.current === null ? 'Not measured yet · ' : ''}
                  Target {NUMBER.format(keyResult.target)} {keyResult.unitLabel}
                </span>
                <span className="border-t border-border pt-2 text-caption text-primary dark:text-accent">
                  {PACE_LABELS[pace]} · {keyResult.basis}
                </span>
              </li>
            )
          })}
        </ul>
      ) : null}
    </Card>
  )
}

function GoalHeading({ isSample = false }: { readonly isSample?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3">
      <CardTitle id="home-goal" isSample={isSample}>
        Your goal
      </CardTitle>
      <Link href="/app/goals" className={CARD_LINK}>
        Goals and KPIs
      </Link>
    </div>
  )
}

function NoGoalCard() {
  return (
    <Card as="section" aria-labelledby="home-goal" className="flex flex-col gap-3">
      <GoalHeading />
      <p className="m-0 text-body text-text-muted">
        Say what success looks like in your own words — more calls, more bookings, more followers —
        and the Performance Analyst proposes the targets this card tracks.
      </p>
      <div>
        <Button asChild variant="secondary">
          <Link href={ONBOARDING}>Set your goal</Link>
        </Button>
      </div>
    </Card>
  )
}

function SampleGoalCard() {
  return (
    <Card
      as="section"
      aria-labelledby="home-goal"
      className="log-in stagger flex flex-col gap-6"
      style={{ '--index': 0 } as CSSProperties}
    >
      <GoalHeading isSample />
      <GoalProgress {...SAMPLE_GOAL} animateFill />
      <KpiGrid kpis={SAMPLE_HEADLINE_KPIS} columns={3} animateSeries />
    </Card>
  )
}
