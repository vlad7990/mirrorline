import { Card, Eyebrow, StatusChip } from '@mirrorline/ui'
import { ArrowRight, Check, Clapperboard, ShieldAlert, ThumbsDown } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import { countByState, type IdeaLine, type IdeaState } from '@/lib/trends/idea-status'

/**
 * "Your ideas from this scan" (D210): where each idea ended up, in one line,
 * with Review as the one place a decision is made.
 *
 * Replaces two things on the Niche Scan page: the full briefs (Review shows
 * them, and the PDF still prints them) and the approve list under the report,
 * which offered the same Approve button Review does and showed a client's own
 * decline as "Sent back".
 */

const STATE_ICON: Record<IdeaState, ReactNode> = {
  waiting: null,
  ready: <Clapperboard aria-hidden="true" className="size-4 text-primary dark:text-accent" />,
  declined: <ThumbsDown aria-hidden="true" className="size-4 text-text-muted" />,
  'held-back': <ShieldAlert aria-hidden="true" className="size-4 text-text-muted" />,
}

const STATE_WORD: Record<Exclude<IdeaState, 'waiting'>, string> = {
  ready: 'Ready to film',
  declined: 'You declined',
  'held-back': 'Held back by an agent',
}

function StateTag({ state }: { readonly state: IdeaState }) {
  if (state === 'waiting') return <StatusChip status="needs-review">Waiting for you</StatusChip>
  return (
    <span className="inline-flex items-center gap-1.5 text-caption font-medium text-text-muted">
      {STATE_ICON[state]}
      {STATE_WORD[state]}
    </span>
  )
}

export function YourIdeas({
  lines,
  readFailed = false,
}: {
  readonly lines: readonly IdeaLine[]
  readonly readFailed?: boolean
}) {
  const counts = countByState(lines)

  return (
    <Card as="section" aria-labelledby="your-ideas-heading" className="flex scroll-mt-20 flex-col gap-4 p-5" id="your-ideas">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Eyebrow>Your ideas from this scan</Eyebrow>
          <h2 className="m-0 font-heading text-title text-text" id="your-ideas-heading">
            {counts.waiting > 0
              ? `${counts.waiting} waiting for you in Review`
              : counts.ready > 0
                ? `${counts.ready} ready to film`
                : 'Every idea has a decision'}
          </h2>
        </div>
        <Link
          className="inline-flex items-center gap-1 text-label font-medium text-primary underline-offset-4 hover:underline dark:text-accent"
          href="/app/review"
        >
          Open Review
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      {readFailed ? (
        <p className="m-0 text-body text-text-muted">
          We could not read the decisions on these ideas just now. Review has them.
        </p>
      ) : lines.length === 0 ? (
        <p className="m-0 text-body text-text-muted">
          This scan did not write any ideas. Add your business details above and run it again.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {lines.map((line, index) => (
            <li
              className="log-in stagger flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-t border-border py-3 first:border-t-0 first:pt-0"
              key={line.id}
              style={{ '--index': index } as CSSProperties}
            >
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-body font-medium text-text">{line.title}</span>
                {line.detail ? <span className="text-meta text-text-muted">{line.detail}</span> : null}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <StateTag state={line.state} />
                {line.state === 'waiting' ? (
                  <Link
                    className="inline-flex items-center gap-1 text-label font-medium text-primary dark:text-accent"
                    href="/app/review"
                  >
                    <Check aria-hidden="true" className="size-4" />
                    Decide
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
