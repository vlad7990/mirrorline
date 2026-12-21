/**
 * Where each idea from a scan stands, in one line (D210).
 *
 * The Niche Scan page used to print every idea in full and then list them a
 * second time with Approve buttons — the same decisions Review makes. Review
 * is now the one place a decision happens; this page says where each idea
 * ended up and points there.
 */

import { reasonLabel } from '../review/decline-reasons'
import type { WithheldIdea } from '../drafts/withheld'
import type { DraftSummary } from '../drafts/types'

export type IdeaState = 'waiting' | 'ready' | 'declined' | 'held-back'

export interface IdeaLine {
  readonly id: string
  readonly title: string
  readonly state: IdeaState
  /** One sentence under the title, or null. */
  readonly detail: string | null
}

export function ideaLines(
  drafts: readonly DraftSummary[],
  withheld: readonly WithheldIdea[],
  refusedBy: (idea: WithheldIdea) => string,
): readonly IdeaLine[] {
  const heldBack = new Map(withheld.map((idea) => [idea.id, idea]))
  return drafts.flatMap((draft): IdeaLine[] => {
    if (draft.clientDecline !== null) {
      const reasons = draft.clientDecline.reasons.map(reasonLabel).join(', ')
      return [
        {
          id: draft.id,
          title: draft.title,
          state: 'declined',
          detail: [reasons || null, draft.clientDecline.note ? `“${draft.clientDecline.note}”` : null]
            .filter(Boolean)
            .join(' · ') || null,
        },
      ]
    }
    const held = heldBack.get(draft.id)
    if (held) {
      return [
        {
          id: draft.id,
          title: draft.title,
          state: 'held-back',
          detail: `Held back by ${refusedBy(held)}${held.reason ? `: ${held.reason}` : '.'}`,
        },
      ]
    }
    if (draft.status === 'approved') {
      return [{ id: draft.id, title: draft.title, state: 'ready', detail: null }]
    }
    if (draft.status === 'needs-review') {
      return [{ id: draft.id, title: draft.title, state: 'waiting', detail: null }]
    }
    return []
  })
}

export function countByState(lines: readonly IdeaLine[]): Record<IdeaState, number> {
  const counts: Record<IdeaState, number> = { waiting: 0, ready: 0, declined: 0, 'held-back': 0 }
  for (const line of lines) counts[line.state] += 1
  return counts
}
