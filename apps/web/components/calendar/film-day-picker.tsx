'use client'

import { CalendarCheck } from 'lucide-react'
import { useId, useState, useTransition } from 'react'

import { setFilmDay } from '@/app/app/(studio)/calendar/actions'

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

/**
 * "Film on…" (D214): plan the day an approved idea gets filmed. A plan, not
 * a schedule — nothing posts from it — so it can be changed or cleared any time.
 */
export function FilmDayPicker({
  draftId,
  title,
  filmOn,
  minDate,
}: {
  readonly draftId: string
  readonly title: string
  readonly filmOn: string | null
  readonly minDate: string
}) {
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const inputId = useId()

  const save = (day: string | null) => {
    setMessage(null)
    startTransition(async () => {
      const result = await setFilmDay(draftId, day)
      if (result.status === 'saved') setEditing(false)
      else setMessage(result.status === 'refused' ? result.reason : result.message)
    })
  }

  if (!editing) {
    return (
      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption">
        {filmOn ? (
          <span className="inline-flex items-center gap-1 font-medium text-text">
            <CalendarCheck aria-hidden="true" className="size-3.5 text-primary dark:text-accent" />
            Filming {DAY.format(new Date(`${filmOn}T00:00:00Z`))}
          </span>
        ) : null}
        <button
          aria-label={filmOn ? `Change the filming day for “${title}”` : `Plan a filming day for “${title}”`}
          className="press font-medium text-primary dark:text-accent"
          onClick={() => setEditing(true)}
          type="button"
        >
          {filmOn ? 'Change' : 'Plan a filming day'}
        </button>
      </span>
    )
  }

  return (
    <span className="mt-1.5 flex flex-col gap-1.5">
      <label className="sr-only" htmlFor={inputId}>
        Filming day for “{title}”
      </label>
      <span className="flex flex-wrap items-center gap-2">
        <input
          className="min-h-9 rounded-md border border-border bg-surface px-2 text-caption text-text"
          defaultValue={filmOn ?? ''}
          id={inputId}
          min={minDate}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setEditing(false)
          }}
          type="date"
        />
        <button
          className="press rounded-md bg-primary px-2.5 py-1.5 text-caption font-medium text-on-primary disabled:opacity-50"
          disabled={pending}
          onClick={(event) => {
            const input = (event.currentTarget.parentElement?.querySelector('input') ?? null) as HTMLInputElement | null
            save(input?.value ? input.value : null)
          }}
          type="button"
        >
          {pending ? 'Saving…' : 'Save'}
        </button>
        {filmOn ? (
          <button
            className="press text-caption text-text-muted hover:text-text"
            disabled={pending}
            onClick={() => save(null)}
            type="button"
          >
            Clear
          </button>
        ) : null}
        <button className="press text-caption text-text-muted hover:text-text" onClick={() => setEditing(false)} type="button">
          Cancel
        </button>
      </span>
      {message ? (
        <span className="text-caption text-text" role="alert">
          {message}
        </span>
      ) : null}
    </span>
  )
}
