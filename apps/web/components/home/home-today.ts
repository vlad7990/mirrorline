/**
 * Home's videos: Today's timeline, the week strip, the episodes the shorts
 * were cut from, and the week's best video (D184, D186).
 *
 * Every builder here comes in two halves: one fed by the sample account in
 * `@mirrorline/mock`, and one fed by this account's own rows. The screen picks
 * per card, and labels a card "Sample data" whenever it is the first kind.
 *
 * The sample stills are the marketing site's own generated frames of one
 * fictional presenter (`REEL_MANIFEST`), so no other creator's footage appears
 * anywhere — non-negotiable 1. A real post never borrows them: with no poster
 * of its own it shows an empty frame, not somebody else's face.
 */

import type { ScheduledPost } from '@mirrorline/mock'
import {
  cutById,
  cutSummary,
  sourceVideo,
  todaySchedule,
  topPosts,
  weekDays,
  weekPosts,
} from '@mirrorline/mock'

import { REEL_MANIFEST } from '@/components/marketing/reel-assets'
import { YOUTUBE_PRIVATE_UNTIL_APPROVED } from '@/lib/copy/platform-limits'

/** 9:16 for Reels, TikTok and Shorts; 16:9 for a full YouTube upload. */
export type VideoFormat = 'short' | 'long'

export const FORMAT_LABEL: Record<VideoFormat, string> = {
  short: 'Short · 9:16',
  long: 'Long-form · 16:9',
}

/**
 * Where a video came from (D186). The service makes shorts two ways, and the
 * client should be able to tell them apart at a glance:
 *
 * - **clip** — cut from one of their own long videos. Branded "Clip", with the
 *   episode it came from, so the line from long to short is visible.
 * - **remake** — a new short remade from a format growing in their niche, with
 *   AI scenes labelled (non-negotiable 4).
 * - **episode** — the long video itself, going out whole.
 */
export type VideoOrigin = 'clip' | 'remake' | 'episode'

export const ORIGIN_TAG: Record<VideoOrigin, string> = {
  clip: 'Clip',
  remake: 'Remake',
  episode: 'Full episode',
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
  readonly origin: VideoOrigin
  /** "From Episode 47", or null when the source is not known. */
  readonly originDetail: string | null
  /** A still, or null for a real post with no poster yet. */
  readonly posterSrc: string | null
  /** "0:41", or null when it is not known. */
  readonly durationLabel: string | null
  /** Non-negotiable 4, on the frame as well as in the line. */
  readonly hasAiScenes: boolean
}

/** "Episode 47" from "Episode 47: Why good managers burn out". */
export function shortEpisodeName(title: string): string {
  const head = title.split(':')[0]?.trim() ?? ''
  return head === '' ? title : head
}

export function platformLineFor(platformLabel: string, hasAiScenes: boolean): string {
  return hasAiScenes ? `${platformLabel} · AI scenes labelled` : platformLabel
}

/* -------------------------------------------------------------------------- */
/* Sample                                                                      */
/* -------------------------------------------------------------------------- */

const SAMPLE_EPISODE_NAME = shortEpisodeName(sourceVideo.title)

/**
 * The remake row has no cut of its own (its scenes are generated), so it
 * borrows a frame. Fixed rather than random, so the screen does not reshuffle.
 */
const REMAKE_POSTER = '/reels/cut-07.webp'
const EPISODE_POSTER = '/loop/talk-wide.webp'

function sampleShort(post: ScheduledPost): TodayVideo {
  const cut = post.cutId ? cutById(post.cutId) : null
  const poster = post.cutId ? REEL_MANIFEST[post.cutId]?.posterSrc : undefined
  const origin: VideoOrigin = cut ? 'clip' : 'remake'
  return {
    id: post.id,
    time24: post.time24,
    timeLabel: post.timeLabel,
    title: post.title,
    platformLine: platformLineFor(post.platformLabel, post.hasAiScenes),
    status: post.status,
    format: 'short',
    origin,
    originDetail: origin === 'clip' ? `From ${SAMPLE_EPISODE_NAME}` : 'From a trending format',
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
const SAMPLE_LONG_FORM: TodayVideo = {
  id: 'post-today-long-01',
  time24: '20:30',
  timeLabel: '8:30 pm',
  title: `${SAMPLE_EPISODE_NAME}, the full conversation`,
  platformLine: `YouTube · ${YOUTUBE_PRIVATE_UNTIL_APPROVED}`,
  status: 'scheduled',
  format: 'long',
  origin: 'episode',
  originDetail: null,
  posterSrc: EPISODE_POSTER,
  durationLabel: sourceVideo.durationLabel,
  hasAiScenes: false,
}

/** Shorts and the long upload on one timeline, earliest first. */
export const SAMPLE_TODAY_VIDEOS: readonly TodayVideo[] = [
  ...todaySchedule.map(sampleShort),
  SAMPLE_LONG_FORM,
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

/* -------------------------------------------------------------------------- */
/* The week strip                                                              */
/* -------------------------------------------------------------------------- */

export interface WeekStripDay {
  readonly date: string
  readonly dayLabel: string
  readonly dayOfMonth: number
  readonly isToday: boolean
  readonly count: number
}

export function weekStripFrom(
  days: readonly {
    readonly date: string
    readonly dayLabel: string
    readonly dayOfMonth: number
    readonly isToday: boolean
  }[],
  posts: readonly { readonly date: string }[],
): readonly WeekStripDay[] {
  return days.map((day) => ({
    date: day.date,
    dayLabel: day.dayLabel,
    dayOfMonth: day.dayOfMonth,
    isToday: day.isToday,
    count: posts.filter((post) => post.date === day.date).length,
  }))
}

export const SAMPLE_WEEK_STRIP: readonly WeekStripDay[] = weekStripFrom(weekDays, weekPosts)

/* -------------------------------------------------------------------------- */
/* Episodes and their clips                                                    */
/* -------------------------------------------------------------------------- */

export interface EpisodeSummary {
  readonly id: string
  readonly title: string
  readonly durationLabel: string | null
  readonly posterSrc: string | null
  /** Shorts made from it so far. */
  readonly clips: number
  readonly passed: number
  readonly needsReview: number
  readonly blocked: number
  /** Of those, how many have a slot on the calendar or have gone out. */
  readonly scheduled: number
}

const sampleScheduled = new Set(
  weekPosts.flatMap((post) => (post.cutId === null ? [] : [post.cutId])),
).size

export const SAMPLE_EPISODES: readonly EpisodeSummary[] = [
  {
    id: sourceVideo.id,
    title: sourceVideo.title,
    durationLabel: sourceVideo.durationLabel,
    posterSrc: EPISODE_POSTER,
    clips: cutSummary.total,
    passed: cutSummary.passed,
    needsReview: cutSummary.needsReview,
    blocked: cutSummary.blocked,
    scheduled: Math.min(sampleScheduled, cutSummary.total),
  },
]

/* -------------------------------------------------------------------------- */
/* Best video of the week                                                      */
/* -------------------------------------------------------------------------- */

export interface BestVideo {
  readonly title: string
  readonly platformLabel: string
  readonly origin: VideoOrigin
  readonly originDetail: string | null
  readonly posterSrc: string | null
  readonly views: number
  readonly clicks: number
  readonly calls: number
  /** Why it won, in one sentence. */
  readonly why: string
}

const sampleTop = topPosts[0]

export const SAMPLE_BEST_VIDEO: BestVideo | null =
  sampleTop === undefined
    ? null
    : {
        title: sampleTop.hook,
        platformLabel: sampleTop.platformLabel,
        origin: 'clip',
        originDetail: `From ${SAMPLE_EPISODE_NAME}`,
        posterSrc: sampleTop.cutId ? (REEL_MANIFEST[sampleTop.cutId]?.posterSrc ?? null) : null,
        views: sampleTop.views,
        clicks: sampleTop.clicks,
        calls: sampleTop.calls,
        why: `A ${cutById(sampleTop.cutId ?? 'cut-01').lengthLabel} ${cutById(sampleTop.cutId ?? 'cut-01').format.toLowerCase()} that says the surprising thing in its first line.`,
      }
