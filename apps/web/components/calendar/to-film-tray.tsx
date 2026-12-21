import { Card } from '@mirrorline/ui'
import { ArrowRight, Clapperboard } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties } from 'react'

import type { ReadyToFilm } from '@/lib/review/review-kinds'

import { FilmDayPicker } from './film-day-picker'

/**
 * "To film" (D211): the approved ideas beside the week, like Buffer's ideas
 * waiting to be scheduled — so the calendar shows what is coming before
 * anything is scheduled.
 */
export function ToFilmTray({
  ideas,
  minDate,
}: {
  readonly ideas: readonly ReadyToFilm[]
  /** The earliest day a filming day can be (D214). */
  readonly minDate: string
}) {
  return (
    <Card as="section" aria-labelledby="to-film-heading" className="flex flex-col gap-3 p-5">
      <div className="flex items-center gap-2">
        <Clapperboard aria-hidden="true" className="size-4 text-primary dark:text-accent" />
        <h2 className="m-0 text-label font-semibold text-text" id="to-film-heading">
          To film
        </h2>
        <span className="machine ms-auto text-caption text-text-muted">{ideas.length}</span>
      </div>
      {ideas.length === 0 ? (
        <p className="m-0 text-meta text-text-muted">
          Ideas you approve in Review wait here until they are filmed.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {ideas.map((idea, index) => (
            <li
              className="log-in stagger rounded-md border border-border px-3 py-2.5"
              key={idea.id}
              style={{ '--index': index } as CSSProperties}
            >
              <span className="block text-label font-medium text-text">{idea.title}</span>
              {idea.footage.length > 0 ? (
                <span className="text-caption text-text-muted">
                  {idea.footage.length} shots on the list
                </span>
              ) : null}
              <FilmDayPicker draftId={idea.id} filmOn={idea.filmOn ?? null} minDate={minDate} title={idea.title} />
            </li>
          ))}
        </ul>
      )}
      <Link
        className="inline-flex items-center gap-1 text-caption font-medium text-primary dark:text-accent"
        href="/app/review"
      >
        Shot lists in Review
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </Link>
    </Card>
  )
}
