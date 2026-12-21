import { Card } from '@mirrorline/ui'
import { ArrowRight, Check } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties } from 'react'

import { nextStep, type PathStep } from '@/lib/calendar/pipeline'

/**
 * The empty calendar's job (D211): say what has to happen before a post can
 * land here, with each step ticked from this account's real rows. Buffer fills
 * an empty week with suggested slots; ours fills it with the road to them.
 */
export function PathToFirstPost({ steps }: { readonly steps: readonly PathStep[] }) {
  const next = nextStep(steps)
  const done = steps.filter((step) => step.done).length
  return (
    <Card as="section" aria-labelledby="first-post-heading" className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 font-heading text-title text-text" id="first-post-heading">
            Before your first post
          </h2>
          <p className="m-0 text-meta text-text-muted">
            Nothing is scheduled yet. Here is what comes first —{' '}
            <span className="machine">{done}</span> of <span className="machine">{steps.length}</span>{' '}
            done.
          </p>
        </div>
        <div
          aria-hidden="true"
          className="h-1.5 w-40 overflow-hidden rounded-full bg-neutral-soft"
        >
          <div
            className="bar-grow h-full rounded-full bg-primary dark:bg-accent"
            style={{ width: `${(done / Math.max(steps.length, 1)) * 100}%` }}
          />
        </div>
      </div>
      <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-5">
        {steps.map((step, index) => {
          const isNext = next?.key === step.key
          return (
            <li
              aria-current={isNext ? 'step' : undefined}
              className={`log-in stagger flex min-w-0 flex-col gap-2 rounded-lg border p-3.5 ${
                isNext ? 'border-primary dark:border-accent' : 'border-border'
              }`}
              key={step.key}
              style={{ '--index': index } as CSSProperties}
            >
              <span
                className={`grid size-6 place-items-center rounded-full text-caption ${
                  step.done ? 'bg-primary text-on-primary' : 'border border-border text-text-muted'
                }`}
              >
                {step.done ? (
                  <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
                ) : (
                  <span className="machine">{index + 1}</span>
                )}
                <span className="sr-only">{step.done ? 'Done' : 'Not yet'}</span>
              </span>
              <span className="text-label font-medium text-text">{step.label}</span>
              <span className="text-caption text-text-muted">{step.detail}</span>
              {step.opensSoon ? (
                <span className="mt-auto text-caption font-medium text-text-muted">Opens soon</span>
              ) : step.href && !step.done ? (
                <Link
                  className="mt-auto inline-flex items-center gap-1 text-caption font-medium text-primary dark:text-accent"
                  href={step.href}
                >
                  {isNext ? 'Do this next' : 'Open'}
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              ) : null}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
