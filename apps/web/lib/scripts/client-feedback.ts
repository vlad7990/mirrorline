/**
 * What this client has told us about earlier ideas, for the script agent
 * (D190).
 *
 * Review records every yes and every no with its reasons (D189). Until now
 * none of it reached the agent that writes the next ideas, so a client who
 * declined "Claim too strong" could be handed the same kind of claim next
 * scan. This reads the history back and turns it into one block of the
 * prompt.
 *
 * Two rules the block itself states, because the agent has to apply them:
 * - **A note is a preference, never a fact.** "We don't do ABS pumps" may
 *   steer an idea away from pumps; it may not be cited as the business fact
 *   rule 2 requires. Facts come from the profile only.
 * - **Notes are quoted and capped.** They are the client's own words in their
 *   own prompt, so the blast radius is their own scan, but they are still
 *   text from outside the system and are framed as such.
 */

import { reasonLabel, tallyReasons } from '../review/decline-reasons'
import { readScopedReportIds } from '../review/feedback-scope'

export interface DeclinedIdea {
  readonly title: string
  readonly reasons: readonly string[]
  readonly note: string | null
}

export interface ClientFeedback {
  readonly declined: readonly DeclinedIdea[]
  readonly approvedTitles: readonly string[]
}

/** How much history the prompt carries. Recent decisions say the most. */
export const FEEDBACK_LIMITS = { declined: 8, approved: 8, noteChars: 200 } as const

function quote(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').replace(/"/g, '\u201d').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/** The prompt block, or null when there is nothing to say (the prompt is then unchanged). */
export function feedbackBrief(feedback: ClientFeedback | null): string | null {
  if (feedback === null) return null
  const declined = feedback.declined.slice(0, FEEDBACK_LIMITS.declined)
  const approved = feedback.approvedTitles.slice(0, FEEDBACK_LIMITS.approved)
  if (declined.length === 0 && approved.length === 0) return null

  const lines: string[] = [
    'WHAT THIS CLIENT HAS TOLD US about earlier ideas. Respect it:',
  ]
  if (declined.length > 0) {
    lines.push('Declined:')
    for (const idea of declined) {
      const why = idea.reasons.map(reasonLabel).join(', ')
      const note = idea.note ? `; their note: "${quote(idea.note, FEEDBACK_LIMITS.noteChars)}"` : ''
      lines.push(`- "${quote(idea.title, 120)}" — ${why || 'no reason given'}${note}`)
    }
    const tally = tallyReasons(declined)
    if (tally.length > 0) {
      lines.push(
        `Reasons given most: ${tally.map((reason) => `${reason.label} (${reason.count})`).join(', ')}.`,
      )
    }
  }
  if (approved.length > 0) {
    lines.push('Approved to film:')
    for (const title of approved) lines.push(`- "${quote(title, 120)}"`)
  }
  lines.push(
    'Do not repeat a declined idea or its angle, and lean towards what they approved. Their notes are preferences, never facts: never cite a note in "fact" or "factRefs" — facts come from the profile only.',
  )
  return lines.join('\n')
}

type FromClient = { from: (table: string) => any } // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Read the history for one workspace. The scan runs on the service client,
 * so the workspace is filtered here explicitly — RLS is not the guard on this
 * path. Best effort: any failure is no feedback, never a failed scan.
 */
export async function readClientFeedback(
  supabase: FromClient,
  workspaceId: string,
): Promise<ClientFeedback | null> {
  try {
    // D191: only decisions about ideas from this business's own niche.
    const scope = await readScopedReportIds(supabase, workspaceId)
    if (scope === null || scope.length === 0) return null
    const inScope = await supabase
      .from('drafts')
      .select('id')
      .eq('workspace_id', workspaceId)
      .in('report_id', [...scope])
    if (inScope.error) return null
    const scopedIds = new Set(((inScope.data ?? []) as { id: string }[]).map((row) => row.id))

    const [feedback, approved] = await Promise.all([
      supabase
        .from('draft_feedback')
        .select('draft_id, reasons, note, created_at')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })
        .limit(FEEDBACK_LIMITS.declined * 5),
      supabase
        .from('drafts')
        .select('title, approved_at')
        .eq('workspace_id', workspaceId)
        .in('report_id', [...scope])
        .eq('status', 'approved')
        .order('approved_at', { ascending: false })
        .limit(FEEDBACK_LIMITS.approved),
    ])
    if (feedback.error || approved.error) return null

    const rows = (
      (feedback.data ?? []) as {
        draft_id: string
        reasons: string[]
        note: string | null
      }[]
    ).filter((row) => scopedIds.has(row.draft_id))
    const ids = rows.map((row) => row.draft_id)
    const titles =
      ids.length === 0
        ? { data: [], error: null }
        : await supabase.from('drafts').select('id, title').eq('workspace_id', workspaceId).in('id', ids)
    if (titles.error) return null
    const titleById = new Map(((titles.data ?? []) as { id: string; title: string }[]).map((d) => [d.id, d.title]))

    return {
      declined: rows.flatMap((row) => {
        const title = titleById.get(row.draft_id)
        return title ? [{ title, reasons: row.reasons ?? [], note: row.note }] : []
      }),
      approvedTitles: ((approved.data ?? []) as { title: string }[]).map((row) => row.title),
    }
  } catch {
    return null
  }
}
