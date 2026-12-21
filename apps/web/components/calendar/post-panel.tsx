'use client'

/**
 * The selected post: preview, its AI label, and the one thing that is saved
 * today — when it goes out.
 *
 * D211 took out everything that looked saved and was not. The caption box,
 * the link and hashtag line (read from the *sample* workspace, so every real
 * account saw the sample's hashtags), the AI-label switch, and Approve and
 * Send back all changed only the screen; Approve then said "The Publisher
 * agent will post it at its time", which no Publisher could. They come back
 * with the Publisher, when approving a post is a row in the database.
 *
 * CLAUDE.md non-negotiable 4 stands without the switch: a post with AI scenes
 * says so here in words, and nothing on this screen can turn that off.
 */

import type { PostStatus, ScheduledPost } from '@mirrorline/mock'
import { AiLabel, StatusChip, ViewerPanel } from '@mirrorline/ui'

import type { PostMove } from '@/lib/studio/schedule-moves'

import { MoveToMenu } from './move-to-menu'

export interface PostPanelProps {
  post: ScheduledPost
  status: PostStatus
  /** "Tue 10", from the calendar day the post sits on. */
  dayLabel: string
  /** Every day column, for the "Move to…" menu. */
  days: readonly { readonly value: string; readonly label: string }[]
  /** The slots this post's platform uses. */
  slots: readonly { readonly time24: string; readonly timeLabel: string }[]
  onMove: (postId: string, move: PostMove) => void
}

export function PostPanel({
  post,
  status,
  dayLabel,
  days,
  slots,
  onMove,
}: PostPanelProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-meta text-text-muted">
          {/* The day and the platform are names; the slot time is the
              Publisher's, so only it goes mono. */}
          {dayLabel} · <span className="machine">{post.timeLabel}</span> · {post.platformLabel}
        </span>
        <StatusChip status={status} />
      </div>

      {/* DESIGN.md "Colors — Viewer": the approvals queue sits on the lightbox,
          "the same near-black in both themes", so whoever approves this post
          judges the same frame whichever theme they happen to be using. */}
      <ViewerPanel className="items-center">
        <div
          className="relative flex aspect-[9/16] w-[170px] max-w-full flex-col justify-end rounded-thumb p-3.5"
          style={{ backgroundColor: post.thumbnailColor }}
        >
          {post.hasAiScenes ? <AiLabel className="absolute right-2.5 top-2.5" /> : null}
          <span className="font-heading text-overlay-caption text-on-primary">{post.title}</span>
        </div>
      </ViewerPanel>

      <p className="m-0 text-meta text-text-muted">
        {post.hasAiScenes ? (
          <>
            <span className="font-medium text-text">AI label: on.</span> This post has AI scenes,
            so it is labelled in the app and on the platform. That cannot be turned off.
          </>
        ) : (
          <>
            <span className="font-medium text-text">AI label: not needed.</span> This post has no
            AI scenes.
          </>
        )}
      </p>

      {/* The no-drag path, above the two decisions because rescheduling is a
          question you answer before approving, not after. */}
      <MoveToMenu post={post} days={days} slots={slots} onMove={onMove} />

      <p className="m-0 rounded-md bg-neutral-soft px-3 py-2.5 text-meta text-on-neutral-soft">
        Approving posts and editing captions arrive with the Publisher. Nothing posts until you
        approve it.
      </p>
    </div>
  )
}
