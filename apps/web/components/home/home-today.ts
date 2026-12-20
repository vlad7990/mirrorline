/**
 * Home's "Today" list as videos rather than colour swatches (D184).
 *
 * Each row now carries the still it will post with: the vertical frames from
 * the sample episode for shorts, and the wide frame of the same recording for
 * the long-form upload. Both kinds sit on one timeline, because the client
 * thinks about their day as "what goes out when", not as two products.
 *
 * Sample data, like everything else on Home until the Publisher posts; the
 * screen labels it. The stills are the marketing site's own generated frames
 * of one fictional presenter (`REEL_MANIFEST`), so no other creator's footage
 * appears anywhere — non-negotiable 1.
 */

import type { ScheduledPost } from '@mirrorline/mock'
import { cutById, todaySchedule } from '@mirrorline/mock'

import { REEL_MANIFEST } from '@/components/marketing/reel-assets'
import { YOUTUBE_PRIVATE_UNTIL_APPROVED } from '@/lib/copy/platform-limits'

/** 9:16 for Reels, TikTok and Shorts; 16:9 for a full YouTube upload. */
export type VideoFormat = 'short' | 'long'

export const FORMAT_LABEL: Record<VideoFormat, string> = {
  short: 'Short · 9:16',
  long: 'Long-form · 16:9',
}

export interface TodayVideo {
  readonly id: string
  readonly time24: string
  readonly timeLabel: string
  readonly title: string
  /** "Instagram · AI scenes labelled". */
  readonly platformLine: string
  readonly status: ScheduledPost['status']
  readonly format: VideoFormat
  readonly posterSrc: string
  /** "0:41", or null when the fixture does not know. */
  readonly durationLabel: string | null
  /** Non-negotiable 4, on the frame as well as in the line. */
  readonly hasAiScenes: boolean
}

/**
 * The remake row has no cut of its own (its scenes are generated), so it
 * borrows a frame. Fixed rather than random, so the screen does not reshuffle.
 */
const REMAKE_POSTER = '/reels/cut-07.webp'

function platformLine(post: ScheduledPost): string {
  return post.hasAiScenes ? `${post.platformLabel} · AI scenes labelled` : post.platformLabel
}

function shortFrom(post: ScheduledPost): TodayVideo {
  const cut = post.cutId ? cutById(post.cutId) : null
  const poster = post.cutId ? REEL_MANIFEST[post.cutId]?.posterSrc : undefined
  return {
    id: post.id,
    time24: post.time24,
    timeLabel: post.timeLabel,
    title: post.title,
    platformLine: platformLine(post),
    status: post.status,
    format: 'short',
    posterSrc: poster ?? REMAKE_POSTER,
    durationLabel: cut?.lengthLabel ?? null,
    hasAiScenes: post.hasAiScenes,
  }
}

/**
 * The episode the twelve shorts were cut from, going out whole. The Long-form
 * YouTube add-on (09 §11) publishes "the same one the shorts are cut from",
 * and it carries the same private-until-approved caveat as every YouTube
 * claim in this codebase.
 */
const LONG_FORM_EPISODE: TodayVideo = {
  id: 'post-today-long-01',
  time24: '20:30',
  timeLabel: '8:30 pm',
  title: 'Episode 47, the full conversation',
  platformLine: `YouTube · ${YOUTUBE_PRIVATE_UNTIL_APPROVED}`,
  status: 'scheduled',
  format: 'long',
  posterSrc: '/loop/talk-wide.webp',
  durationLabel: '52:14',
  hasAiScenes: false,
}

/** Shorts and the long upload on one timeline, earliest first. */
export const TODAY_VIDEOS: readonly TodayVideo[] = [
  ...todaySchedule.map(shortFrom),
  LONG_FORM_EPISODE,
].sort((a, b) => a.time24.localeCompare(b.time24))

/** The first row still to go out — the one the "Next" marker sits on. */
export function nextUpId(videos: readonly TodayVideo[]): string | null {
  return (
    videos.find((video) => video.status === 'scheduled' || video.status === 'needs-review')?.id ??
    null
  )
}

export function countByFormat(videos: readonly TodayVideo[]): Record<VideoFormat, number> {
  return {
    short: videos.filter((video) => video.format === 'short').length,
    long: videos.filter((video) => video.format === 'long').length,
  }
}
