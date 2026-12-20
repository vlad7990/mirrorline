import { AlertBar, Card, PageHeader } from '@mirrorline/ui'
import type { Metadata } from 'next'
import { CheckCircle2, CircleSlash, ShieldAlert } from 'lucide-react'

import { approveDraft } from '@/app/app/(studio)/trends/draft-actions'
import { approveRenderAction } from '@/app/app/(studio)/upload/video-actions'
import { ReviewBoard } from '@/components/review/review-board'
import { relativeTime } from '@/lib/home/agent-activity'
import { readReviewData } from '@/lib/review/read-review'
import type { DecidedItem, ReviewItem } from '@/lib/review/review-model'

/**
 * Review: everything waiting on a person, in one place (D183, D188).
 *
 * Non-negotiable 6 puts a gate in front of every video, and the gate's output
 * is a queue a human works through. This screen is that queue: video ideas
 * from the Niche Scan, clips cut from the client's own video, and posts they
 * asked to check — each with what it is, why it was suggested, and what the
 * checks found, in plain words.
 *
 * Ideas and clips are approved here with the same actions and the same
 * database-side refusals as Niche Scan and Upload. Posts open in the
 * Calendar, where the review sheet already lives.
 */

export const metadata: Metadata = { title: 'Review' }

const OUTCOME: Record<
  DecidedItem['outcome'],
  { readonly label: string; readonly icon: typeof CheckCircle2; readonly tone: string }
> = {
  approved: { label: 'Approved', icon: CheckCircle2, tone: 'text-success' },
  declined: { label: 'Set aside by an agent', icon: CircleSlash, tone: 'text-text-muted' },
  refused: { label: 'Refused at the Originality Gate', icon: ShieldAlert, tone: 'text-warning' },
}

export default async function ReviewPage() {
  const now = new Date()
  const data = await readReviewData(now)

  const items: ReviewItem[] = [...(data.ideas ?? []), ...(data.clips ?? []), ...(data.posts ?? [])]
  const failed = [
    data.ideas === null ? 'ideas' : null,
    data.clips === null ? 'clips' : null,
    data.posts === null ? 'posts' : null,
  ].filter((part): part is string => part !== null)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Compliance · Review"
        title="Waiting for you"
        description="Nothing is filmed, scheduled or posted until a person says yes. Here is what the agents have handed you, why, and what their checks found."
      />

      {failed.length > 0 ? (
        <AlertBar
          aria-label="Some items unavailable"
          role="region"
          tone="warning"
          title={`We could not load the ${failed.join(' or ')} waiting for you.`}
          description="This is about our request, not about your work. Reload in a moment."
        />
      ) : null}

      <ReviewBoard
        items={items}
        clearedToday={data.clearedToday}
        approveIdea={approveDraft}
        approveClip={approveRenderAction}
      />

      {data.decided.length > 0 ? (
        <Card as="section" aria-labelledby="decided-heading" className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="decided-heading" className="m-0 font-heading text-title text-text">
              Recently decided
            </h2>
            <p className="m-0 text-caption text-text-muted">
              What you approved, and what the agents set aside before it reached you.
            </p>
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {data.decided.map((item) => {
              const outcome = OUTCOME[item.outcome]
              const Icon = outcome.icon
              return (
                <li key={item.id} className="flex gap-3 border-t border-border py-2.5">
                  <Icon aria-hidden="true" size={16} className={`mt-0.5 shrink-0 ${outcome.tone}`} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-label font-medium text-text">{item.title}</span>
                    <span className="text-caption text-text-muted">
                      {outcome.label}
                      {item.reason ? ` · ${item.reason}` : ''}
                    </span>
                  </span>
                  <span className="machine shrink-0 text-caption text-text-muted">
                    {relativeTime(item.at, now)}
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>
      ) : null}
    </div>
  )
}
