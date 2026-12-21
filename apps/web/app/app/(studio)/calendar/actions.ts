'use server'

/**
 * Moving a post to another slot — B2.2's one write (D100).
 *
 * ============================================================================
 * Two columns, and the database is what limits it to two
 * ============================================================================
 *
 * `authenticated` holds `update (scheduled_date, scheduled_time24)` on
 * `scheduled_posts` and nothing else (D95): the table-level grant was revoked,
 * so a member can move a post and cannot retitle it, change its platform or
 * mark it published. This update names those two columns because they are the
 * only two it *could* name — the restriction is not this file being careful,
 * and `rls.db.test.ts` proves it by trying the others.
 *
 * ============================================================================
 * It does not write the audit, and must not
 * ============================================================================
 *
 * `record_post_move()` fires on update and writes `post_moves` when the date or
 * the time actually changed (D95). An insert here as well would double every
 * entry; an insert here *instead* would be a write the application could
 * forget. The trigger is the guarantee, so this action's job ends at the
 * update.
 *
 * ============================================================================
 * `select()` is load-bearing, exactly as it is on the Goals screen
 * ============================================================================
 *
 * RLS filters an update on somebody else's post to zero rows and PostgREST
 * answers success. Without `.select()` there is nothing to count, and the
 * screen would report a move that never happened — B2.1's third inherited rule,
 * and the bug class D96 found ten more of.
 */

import { revalidatePath } from 'next/cache'

import { cleanNote } from '@/lib/calendar/notes'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'
import { parseSlot } from '@/lib/workspace/week-schedule'

const MOVE_FAILED = 'We could not move that post just now. It is still where it was.'

const NOT_FOUND =
  'We could not find that post. Reload the page — it may have moved on, or been published.'

export type MovePostResult =
  | { readonly status: 'moved'; readonly date: string; readonly time24: string }
  | { readonly status: 'error'; readonly message: string }

export async function movePostToSlot(
  postId: unknown,
  date: unknown,
  time24: unknown,
): Promise<MovePostResult> {
  if (typeof postId !== 'string' || postId.length === 0) {
    return { status: 'error', message: NOT_FOUND }
  }

  const slot = parseSlot(date, time24)
  if (!slot.ok) return { status: 'error', message: slot.message }

  const supabase = await createSupabaseServerClient()

  // No workspace id. `scheduled_posts_update_members` reaches the workspace
  // through the row itself, so a tampered id belonging to somebody else's
  // calendar matches zero rows rather than being refused by code we wrote.
  const { data, error } = await supabase
    .from('scheduled_posts')
    .update({ scheduled_date: slot.value.date, scheduled_time24: slot.value.time24 })
    .eq('id', postId)
    .select('id, scheduled_date, scheduled_time24')

  if (error !== null) return { status: 'error', message: MOVE_FAILED }
  if ((data?.length ?? 0) === 0) return { status: 'error', message: NOT_FOUND }

  // The calendar is a server component, so the moved chip only survives a
  // reload if the route is re-rendered.
  revalidatePath('/app/calendar')

  return { status: 'moved', date: slot.value.date, time24: slot.value.time24 }
}

/* -------------------------------------------------------------------------- */
/* D214 · Calendar notes and the filming day                                  */
/* -------------------------------------------------------------------------- */

export type CalendarWriteResult =
  | { readonly status: 'saved' }
  | { readonly status: 'refused'; readonly reason: string }
  | { readonly status: 'error'; readonly message: string }

const NOTE_FAILED = 'We could not save that date just now. Nothing was changed.'
const FILM_FAILED = 'We could not save the filming day just now. Nothing was changed.'

/** `{ ok, reason }` from the D214 functions. */
function readReply(data: unknown): { readonly ok: boolean; readonly reason: string | null } {
  const reply = (data ?? {}) as { ok?: unknown; reason?: unknown }
  return { ok: reply.ok === true, reason: typeof reply.reason === 'string' ? reply.reason : null }
}

export async function addCalendarNote(
  date: unknown,
  title: unknown,
  kind: unknown,
): Promise<CalendarWriteResult> {
  const clean = cleanNote({ date, title, kind })
  if (!clean.ok) return { status: 'refused', reason: clean.reason }

  // The workspace comes from the session, never from the browser.
  const workspace = await getOwnedWorkspace()
  if (workspace === null) return { status: 'error', message: NOTE_FAILED }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('add_calendar_note', {
    workspace_id: workspace.id,
    note_date: clean.date,
    title: clean.title,
    kind: clean.kind,
  })
  if (error) {
    console.error(`[calendar] add_calendar_note failed: ${error.code ?? 'unknown'}`)
    return { status: 'error', message: NOTE_FAILED }
  }
  const reply = readReply(data)
  if (!reply.ok) return { status: 'refused', reason: reply.reason ?? NOTE_FAILED }
  revalidatePath('/app/calendar')
  return { status: 'saved' }
}

export async function deleteCalendarNote(noteId: unknown): Promise<CalendarWriteResult> {
  if (typeof noteId !== 'string' || noteId === '') return { status: 'error', message: NOTE_FAILED }
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('delete_calendar_note', { note_id: noteId })
  if (error) {
    console.error(`[calendar] delete_calendar_note failed: ${error.code ?? 'unknown'}`)
    return { status: 'error', message: NOTE_FAILED }
  }
  const reply = readReply(data)
  if (!reply.ok) return { status: 'refused', reason: reply.reason ?? NOTE_FAILED }
  revalidatePath('/app/calendar')
  return { status: 'saved' }
}

/** Set, or clear with null, the day an approved idea will be filmed. */
export async function setFilmDay(draftId: unknown, day: unknown): Promise<CalendarWriteResult> {
  if (typeof draftId !== 'string' || draftId === '') return { status: 'error', message: FILM_FAILED }
  const clean = day === null || day === '' ? null : typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined
  if (clean === undefined) return { status: 'refused', reason: 'Pick a day.' }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('set_film_day', { draft_id: draftId, day: clean })
  if (error) {
    console.error(`[calendar] set_film_day failed: ${error.code ?? 'unknown'}`)
    return { status: 'error', message: FILM_FAILED }
  }
  const reply = readReply(data)
  if (!reply.ok) return { status: 'refused', reason: reply.reason ?? FILM_FAILED }
  revalidatePath('/app/calendar')
  revalidatePath('/app/review')
  return { status: 'saved' }
}
