'use server'

/**
 * Turn an idea down, with the reasons (D189). `decline_draft` does the work
 * and the refusing — membership, "still waiting", at least one reason — so a
 * tampered call is refused by the database, not by this file.
 */

import { revalidatePath } from 'next/cache'

import { readApproveReply } from '@/lib/drafts/approve-reply'
import { cleanDecline } from '@/lib/review/decline-reasons'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'

export type DeclineDraftResult =
  | { readonly status: 'declined' }
  | { readonly status: 'refused'; readonly reason: string }
  | { readonly status: 'error'; readonly message: string }

const DECLINE_FAILED = 'We could not record that just now. The idea is still waiting for you.'

export async function declineDraft(
  draftId: unknown,
  reasons: unknown,
  note: unknown,
): Promise<DeclineDraftResult> {
  if (typeof draftId !== 'string' || draftId === '') {
    return { status: 'error', message: DECLINE_FAILED }
  }
  const clean = cleanDecline(reasons, note)
  if (clean.reasons.length === 0 && clean.note === null) {
    return { status: 'refused', reason: 'Pick at least one reason, or write a short note.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('decline_draft', {
    draft_id: draftId,
    reasons: clean.reasons,
    note: clean.note,
  })

  if (error) {
    console.error(`[drafts] decline_draft failed: ${error.code ?? 'unknown'}`)
    return { status: 'error', message: DECLINE_FAILED }
  }

  // Same `{ ok, status, reason }` reply as approve_draft, so the same parser.
  const reply = readApproveReply(data)
  if (reply.status === 'approved') {
    revalidatePath('/app/trends')
    revalidatePath('/app', 'layout')
    return { status: 'declined' }
  }
  return reply.status === 'refused' ? reply : { status: 'error', message: DECLINE_FAILED }
}
