'use client'

import { Card, StatusChip } from '@mirrorline/ui'
import Link from 'next/link'
import { type CSSProperties, useState } from 'react'

import { SampleDataLabel } from '@/components/marketing/primitives'

import {
  FORMAT_LABEL,
  ORIGIN_TAG,
  countByFormat,
  nextUpId,
  type TodayVideo,
  type VideoFormat,
} from './home-today'
import { VideoStill } from './video-still'

/**
 * Today, as the videos themselves (D184).
 *
 * The rows used to carry a coloured swatch where the video should be. They now
 * carry the still, at the size the swatch was, in the shape the platform will
 * show it: a tall 9:16 frame for a short, a wide 16:9 frame for the long-form
 * upload. A filter splits the day by format, because a client buying the
 * Long-form add-on will want to find "the episode" without reading every row.
 *
 * Motion, all of it small and all of it off under reduced motion: rows arrive
 * in a short stagger, the next post out carries a slow pulse, and a still
 * lifts a little and shows a play mark when its row is pointed at.
 */

type Filter = 'all' | VideoFormat

const FILTERS: readonly { readonly key: Filter; readonly label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'short', label: 'Shorts' },
  { key: 'long', label: 'Long-form' },
]

const CARD_LINK_CLASSES =
  'text-label font-medium text-primary underline-offset-4 hover:underline dark:text-accent'

export function TodayCard({
  videos,
  isSample,
}: {
  readonly videos: readonly TodayVideo[]
  /** Labels the card when it is the sample account's day (D186). */
  readonly isSample: boolean
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const counts = countByFormat(videos)
  const nextId = nextUpId(videos)
  const shown = filter === 'all' ? videos : videos.filter((v) => v.format === filter)

  const countFor = (key: Filter) => (key === 'all' ? videos.length : counts[key])

  return (
    <Card as="section" aria-labelledby="today-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="today-heading" className="m-0 font-heading text-title text-text">
              Today
            </h2>
            {isSample ? <SampleDataLabel /> : null}
          </div>
          <p className="m-0 text-caption text-text-muted">
            {videos.length === 0
              ? 'Nothing goes out today.'
              : `${counts.short} shorts · ${counts.long} long-form`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Show"
            className="inline-flex rounded-full border border-border bg-surface-subtle p-0.5"
          >
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={[
                  'press min-h-8 rounded-full px-3 text-caption font-medium transition-colors',
                  filter === key
                    ? 'bg-surface text-text shadow-sm'
                    : 'text-text-muted hover:text-text',
                ].join(' ')}
              >
                {label} <span className="machine text-text-muted">{countFor(key)}</span>
              </button>
            ))}
          </div>
          <Link href="/app/calendar" className={CARD_LINK_CLASSES}>
            Open calendar
          </Link>
        </div>
      </div>

      {/* `key` on the filter, so a new filter replays the arrival rather
          than leaving the survivors where they were. */}
      {videos.length === 0 ? (
        <p className="m-0 border-t border-border pt-3 text-body text-text-muted">
          Approved posts land here on the day they go out.{' '}
          <Link href="/app/review" className={CARD_LINK_CLASSES}>
            See what is waiting for review
          </Link>
        </p>
      ) : (
        <ol key={filter} className="m-0 flex list-none flex-col p-0">
          {shown.map((video, index) => (
            <TodayRow key={video.id} video={video} index={index} isNext={video.id === nextId} />
          ))}
        </ol>
      )}
    </Card>
  )
}

function TodayRow({
  video,
  index,
  isNext,
}: {
  readonly video: TodayVideo
  readonly index: number
  readonly isNext: boolean
}) {
  return (
    <li
      className="group log-in stagger relative flex flex-wrap items-center gap-3 border-t border-border py-2.5"
      style={{ '--index': Math.min(index, 6) } as CSSProperties}
    >
      <span className="flex w-[70px] shrink-0 flex-col gap-1">
        {/* The slot the Publisher will post in, so it is measured. */}
        <span className="machine text-label text-text">{video.timeLabel}</span>
        {isNext ? (
          <span className="inline-flex items-center gap-1.5 text-caption font-medium text-primary dark:text-accent">
            <span aria-hidden="true" className="relative inline-flex size-2">
              <span className="absolute inline-flex size-full rounded-full bg-gold-bright opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2 rounded-full bg-gold-bright" />
            </span>
            Next
          </span>
        ) : null}
      </span>

      <VideoStill
        posterSrc={video.posterSrc}
        format={video.format}
        origin={video.origin}
        durationLabel={video.durationLabel}
        hasAiScenes={video.hasAiScenes}
      />

      <span className="flex min-w-[160px] flex-1 flex-col gap-0.5">
        {/* A stretched link: the whole row opens the day in the calendar,
            and the row's hover is the still's hover. */}
        <Link
          href="/app/calendar"
          className="text-label font-medium text-text after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:underline"
        >
          {video.title}
        </Link>
        <span className="flex flex-wrap items-center gap-x-1.5 text-caption font-normal text-text-muted">
          {/* The origin, in words beside the mark on the frame (D186). */}
          <span
            className={
              video.origin === 'clip'
                ? 'font-semibold text-primary dark:text-accent'
                : 'font-semibold text-text'
            }
          >
            {ORIGIN_TAG[video.origin]}
          </span>
          {video.originDetail ? <span>· {video.originDetail}</span> : null}
          <span>
            · {FORMAT_LABEL[video.format]} · {video.platformLine}
          </span>
        </span>
      </span>

      <StatusChip status={video.status} className="relative shrink-0" />
    </li>
  )
}
