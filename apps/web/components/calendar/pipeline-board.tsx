import { Card, Eyebrow } from '@mirrorline/ui'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import type { PipelineStage } from '@/lib/calendar/pipeline'

/**
 * Pipeline view (D211): every piece of content by where it stands, from idea
 * to posted. Buffer's Board view groups posts by status; ours starts earlier,
 * at the idea, because for an account that has not posted yet that is where
 * all the work is.
 */
export function PipelineBoard({
  stages,
  planner = null,
}: {
  readonly stages: readonly PipelineStage[]
  readonly planner?: ReactNode
}) {
  const total = stages.reduce((sum, stage) => sum + stage.count, 0)
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1.5">
        <Eyebrow>Every piece of content · idea to posted</Eyebrow>
        <h1 className="m-0 font-heading text-headline text-text">Pipeline</h1>
        <p className="m-0 text-body text-text-muted">
          <span className="machine">{total}</span> {total === 1 ? 'item' : 'items'} in motion. Each moves
          right when its owner acts.
        </p>
      </header>
      {planner}
      <ol aria-label="Pipeline stages" className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {stages.map((stage, index) => (
          <li className="log-in stagger min-w-0" key={stage.key} style={{ '--index': index } as CSSProperties}>
            <Card as="section" aria-labelledby={`stage-${stage.key}`} className="flex h-full flex-col gap-3 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="m-0 text-label font-semibold text-text" id={`stage-${stage.key}`}>
                  {stage.label}
                </h2>
                <span className="machine text-title font-semibold text-text">{stage.count}</span>
              </div>
              <span className="text-caption text-text-muted">{stage.owner}</span>
              {stage.items.length === 0 ? (
                <p className="m-0 text-caption text-text-muted">Nothing here yet.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {stage.items.map((item) => (
                    <li className="rounded-md border border-border px-2.5 py-2" key={item.id}>
                      <span className="block truncate text-caption font-medium text-text" title={item.title}>
                        {item.title}
                      </span>
                      {item.detail ? <span className="text-[11px] text-text-muted">{item.detail}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
              {stage.count > stage.items.length ? (
                <span className="text-caption text-text-muted">+{stage.count - stage.items.length} more</span>
              ) : null}
              {stage.href ? (
                <Link
                  className="mt-auto inline-flex items-center gap-1 text-caption font-medium text-primary dark:text-accent"
                  data-print-hide
                  href={stage.href}
                >
                  Open
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              ) : null}
            </Card>
          </li>
        ))}
      </ol>
    </div>
  )
}
