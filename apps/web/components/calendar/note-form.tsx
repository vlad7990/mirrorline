'use client'

import { Button, Input, Label } from '@mirrorline/ui'
import { Plus, X } from 'lucide-react'
import { useId, useState, useTransition } from 'react'

import { addCalendarNote, deleteCalendarNote } from '@/app/app/(studio)/calendar/actions'
import { NOTE_KINDS, NOTE_TITLE_MAX } from '@/lib/calendar/notes'

/**
 * "Add a date" (D214): the client's own key date — a promo, a season, an
 * event — saved to `calendar_notes` through `add_calendar_note`.
 */
export function AddNoteForm({ defaultDate }: { readonly defaultDate: string }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const dateId = useId()
  const titleId = useId()
  const kindId = useId()

  if (!open) {
    return (
      <button
        className="press inline-flex items-center gap-1 self-start text-caption font-medium text-primary dark:text-accent"
        onClick={() => setOpen(true)}
        type="button"
      >
        <Plus aria-hidden="true" className="size-3.5" />
        Add your own date
      </button>
    )
  }

  return (
    <form
      aria-label="Add your own date"
      className="flex flex-col gap-2.5 rounded-lg border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const target = event.currentTarget
        setMessage(null)
        startTransition(async () => {
          const result = await addCalendarNote(form.get('date'), form.get('title'), form.get('kind'))
          if (result.status === 'saved') {
            target.reset()
            setOpen(false)
          } else {
            setMessage(result.status === 'refused' ? result.reason : result.message)
          }
        })
      }}
    >
      <div className="grid gap-2.5 sm:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex flex-col gap-1">
          <Label htmlFor={dateId}>Date</Label>
          <Input defaultValue={defaultDate} id={dateId} name="date" required type="date" />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={titleId}>What is it?</Label>
          <Input
            id={titleId}
            maxLength={NOTE_TITLE_MAX}
            name="title"
            placeholder="Spring promo, hurricane season, shop closed…"
            required
          />
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2.5">
        <div className="flex flex-col gap-1">
          <Label htmlFor={kindId}>Kind</Label>
          <select
            className="min-h-10 rounded-md border border-border bg-surface px-2.5 text-label text-text"
            defaultValue="event"
            id={kindId}
            name="kind"
          >
            {NOTE_KINDS.map((kind) => (
              <option key={kind.key} value={kind.key}>
                {kind.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setOpen(false)} size="md" type="button" variant="secondary">
            Cancel
          </Button>
          <Button disabled={pending} size="md" type="submit" variant="primary">
            {pending ? 'Saving…' : 'Add date'}
          </Button>
        </div>
      </div>
      {message ? (
        <p className="m-0 text-caption text-text" role="alert">
          {message}
        </p>
      ) : null}
    </form>
  )
}

export function DeleteNoteButton({ noteId, title }: { readonly noteId: string; readonly title: string }) {
  const [pending, startTransition] = useTransition()
  const [failed, setFailed] = useState(false)
  return (
    <button
      aria-label={failed ? `Could not remove “${title}”. Try again` : `Remove “${title}”`}
      className="press grid size-7 shrink-0 place-items-center rounded-md text-text-muted hover:bg-neutral-soft hover:text-text disabled:opacity-50"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await deleteCalendarNote(noteId)
          setFailed(result.status !== 'saved')
        })
      }
      type="button"
    >
      <X aria-hidden="true" className="size-3.5" />
    </button>
  )
}
