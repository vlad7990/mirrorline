import { Card } from '@mirrorline/ui'
import { Compass } from 'lucide-react'
import Link from 'next/link'

import type { PostingPlan } from '@/lib/calendar/plan'
import type { LengthFinding } from '@/lib/niche-scan/report'

/**
 * "Your niche, for context" (D215). Benchmarks from the account's own Niche
 * Scan — how often the niche posts and at what length — shown beside the
 * results as context, never as targets: benchmarks work alongside your own
 * data, not in place of it.
 */
export function NicheContext({
  niche,
  plan,
  lengths,
  posts,
  sources,
}: {
  readonly niche: string
  readonly plan: PostingPlan | null
  readonly lengths: readonly LengthFinding[]
  readonly posts: number
  readonly sources: number
}) {
  return (
    <Card as="section" aria-labelledby="niche-context-heading" className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass aria-hidden="true" className="size-4 text-primary dark:text-accent" />
          <h2 className="m-0 font-heading text-title text-text" id="niche-context-heading">
            Your niche, for context
          </h2>
        </div>
        <Link className="text-caption font-medium text-primary dark:text-accent" data-print-hide href="/app/trends">
          From your Niche Scan of “{niche}”
        </Link>
      </div>
      <dl className="m-0 grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-text-muted">How often it posts</dt>
          <dd className="m-0 text-body text-text">
            {plan ? `${plan.rangeLabel} short videos a week` : 'Not stated in your scan'}
            {plan?.isGuidance ? <span className="block text-caption text-text-muted">Industry guidance</span> : null}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-text-muted">Lengths that work</dt>
          <dd className="m-0 text-body text-text">
            {lengths.length === 0
              ? 'Not stated in your scan'
              : lengths
                  .slice(0, 2)
                  .map((length) => `${length.secondsMin}–${length.secondsMax}s`)
                  .join(' · ')}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-text-muted">What the scan stood on</dt>
          <dd className="m-0 text-body text-text">
            <span className="machine">{posts}</span> real posts · <span className="machine">{sources - posts}</span> guides
          </dd>
        </div>
      </dl>
      <p className="m-0 text-caption text-text-muted">
        Context, not targets. Your targets come from your own first two weeks of results.
      </p>
    </Card>
  )
}
