import { AlertBar, Button, Card, EmptyState, Eyebrow, PageHeader, StatusChip } from '@mirrorline/ui'
import type { Metadata } from 'next'
import Link from 'next/link'

import { approveDraft } from '@/app/app/(studio)/trends/draft-actions'
import { DraftDecisions } from '@/components/trends/draft-decisions'
import { readDraftsNeedingReview } from '@/lib/drafts/read-drafts'
import { readPostsNeedingReview } from '@/lib/workspace/read-review-posts'

/**
 * Review: everything waiting on a person, in one place (D183).
 *
 * Non-negotiable 6 puts a gate in front of every video, and the gate's output
 * is a queue a human works through. That queue had no home: drafts waited on
 * Niche Scan, posts waited in the Calendar's review sheet, and the frame
 * counted neither. This screen lists both, and the sidebar's Review count is
 * the same two reads.
 *
 * Drafts are approved here, with the same action and the same database-side
 * refusal as on Niche Scan. Posts open in the Calendar, where the review sheet
 * already lives — a second copy of that sheet would be a second place for the
 * rules to drift.
 */

export const metadata: Metadata = { title: 'Review' }

const DRAFTS_INTRO =
  'Video ideas from your scans that passed the Originality Gate and are waiting for your yes. Approving one marks it ready to film; it does not schedule or post anything.'

export default async function ReviewPage() {
  const [drafts, posts] = await Promise.all([readDraftsNeedingReview(), readPostsNeedingReview()])

  const isEmpty = drafts !== null && posts !== null && drafts.length === 0 && posts.length === 0

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Compliance · Review"
        title="Waiting for you"
        description="Nothing is scheduled until a person says yes. These are the ideas and posts the agents have handed to you."
      />

      {isEmpty ? (
        <EmptyState
          title="Nothing is waiting on you"
          description="New ideas arrive here after a Niche Scan, and new cuts after an upload."
          action={
            <Button asChild variant="secondary">
              <Link href="/app/trends">Go to Niche Scan</Link>
            </Button>
          }
        />
      ) : null}

      {drafts === null ? (
        <AlertBar
          aria-label="Ideas unavailable"
          role="region"
          tone="warning"
          title="We could not load the ideas waiting for you."
          description="This is about our request, not about your drafts. Reload in a moment."
        />
      ) : (
        <DraftDecisions drafts={drafts} onApprove={approveDraft} description={DRAFTS_INTRO} />
      )}

      {posts === null ? (
        <AlertBar
          aria-label="Posts unavailable"
          role="region"
          tone="warning"
          title="We could not load the posts waiting for review."
          description="This is about our request, not about your posts. Reload in a moment."
        />
      ) : posts.length > 0 ? (
        <Card as="section" aria-labelledby="review-posts" className="flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Eyebrow>Calendar</Eyebrow>
            <StatusChip status="needs-review">Needs review · {posts.length}</StatusChip>
          </div>
          <h2 id="review-posts" className="m-0 font-heading text-title text-text">
            Posts to check before they go out
          </h2>
          <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
            {posts.map((post) => (
              <li key={post.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-label font-medium text-text">{post.title}</span>
                  <span className="text-caption text-text-muted">
                    {post.platformLabel} · {post.whenLabel}
                  </span>
                </div>
                <Button asChild variant="secondary" size="md">
                  <Link href="/app/calendar">Review in calendar</Link>
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  )
}
