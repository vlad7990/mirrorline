import { Card, Eyebrow } from '@mirrorline/ui'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties } from 'react'

import type { NoteLine, WeeklyNote } from '@/lib/results/weekly-note'

function Section({ title, lines, index }: { readonly title: string; readonly lines: readonly NoteLine[]; readonly index: number }) {
  return (
    <section
      aria-label={title}
      className="log-in stagger flex flex-col gap-2 rounded-lg border border-border p-4"
      style={{ '--index': index } as CSSProperties}
    >
      <h3 className="m-0 text-label font-semibold text-text">{title}</h3>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {lines.map((line) => (
          <li className="text-body text-text" key={line.text}>
            {line.text}
            {line.href ? (
              <Link
                aria-label={`Open: ${line.text}`}
                className="ms-1.5 inline-flex items-center align-middle text-primary dark:text-accent"
                data-print-hide
                href={line.href}
              >
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The Performance Analyst's weekly note (D215) — what happened, what the
 * agents change next, and what they need from you, all from real rows.
 */
export function WeeklyNoteCard({ note, days }: { readonly note: WeeklyNote; readonly days: number }) {
  return (
    <Card as="article" aria-labelledby="weekly-note-heading" className="flex flex-col gap-4 p-6">
      <div className="flex flex-col gap-1">
        <Eyebrow>Performance Analyst · last {days} days</Eyebrow>
        <h2 className="m-0 font-heading text-title text-text" id="weekly-note-heading">
          This week’s note
        </h2>
        <p className="m-0 text-meta text-text-muted">
          Written from what the agents and you actually did. Results from your posts join it once
          there are any.
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Section index={0} lines={note.happened} title="What happened" />
        <Section index={1} lines={note.change} title="What the agents change next" />
        <Section index={2} lines={note.need} title="What we need from you" />
      </div>
    </Card>
  )
}
