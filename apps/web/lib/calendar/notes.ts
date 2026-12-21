/**
 * The client's own key dates (D214), and how they sit beside the computed US
 * holidays. Pure: the reader and the actions live elsewhere.
 */

import type { KeyDate } from './key-dates'

export const NOTE_KINDS = [
  { key: 'event', label: 'Event' },
  { key: 'promo', label: 'Promo' },
  { key: 'season', label: 'Season' },
  { key: 'reminder', label: 'Reminder' },
] as const

export type NoteKind = (typeof NOTE_KINDS)[number]['key']

export const NOTE_TITLE_MAX = 80

export interface CalendarNote {
  readonly id: string
  readonly date: string
  readonly title: string
  readonly kind: NoteKind
}

export function isNoteKind(value: unknown): value is NoteKind {
  return NOTE_KINDS.some((kind) => kind.key === value)
}

export function noteKindLabel(kind: string): string {
  return NOTE_KINDS.find((entry) => entry.key === kind)?.label ?? 'Event'
}

/** One dated line on the calendar: the client's own, or a US date. */
export interface DatedLine {
  readonly date: string
  readonly name: string
  readonly source: 'yours' | 'us'
  /** Set for the client's own notes, so they can be removed. */
  readonly noteId: string | null
  readonly kindLabel: string
}

export function datedLines(notes: readonly CalendarNote[], keyDates: readonly KeyDate[]): readonly DatedLine[] {
  const yours: DatedLine[] = notes.map((note) => ({
    date: note.date,
    name: note.title,
    source: 'yours',
    noteId: note.id,
    kindLabel: noteKindLabel(note.kind),
  }))
  const us: DatedLine[] = keyDates.map((day) => ({
    date: day.date,
    name: day.name,
    source: 'us',
    noteId: null,
    kindLabel: day.kind === 'shopping' ? 'Shopping day' : 'US holiday',
  }))
  // Yours first on a shared day: it is the one the client wrote.
  return [...yours, ...us].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.source === b.source ? 0 : a.source === 'yours' ? -1 : 1),
  )
}

/** Validates the form before the database does, so the message is ours. */
export function cleanNote(input: {
  readonly date: unknown
  readonly title: unknown
  readonly kind: unknown
}): { readonly ok: true; readonly date: string; readonly title: string; readonly kind: NoteKind } | { readonly ok: false; readonly reason: string } {
  const title = typeof input.title === 'string' ? input.title.replace(/\s+/g, ' ').trim() : ''
  if (title.length === 0) return { ok: false, reason: 'Give the date a name.' }
  if (title.length > NOTE_TITLE_MAX) return { ok: false, reason: `Keep it under ${NOTE_TITLE_MAX} characters.` }
  const date = typeof input.date === 'string' ? input.date : ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    return { ok: false, reason: 'Pick a date.' }
  }
  const kind = isNoteKind(input.kind) ? input.kind : 'event'
  return { ok: true, date, title, kind }
}
