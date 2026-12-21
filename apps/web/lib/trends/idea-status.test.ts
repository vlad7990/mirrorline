import { describe, expect, test } from 'vitest'

import type { DraftSummary } from '../drafts/types'
import { refusedBy, withheldFrom } from '../drafts/withheld'

import { countByState, ideaLines } from './idea-status'

function draft(id: string, status: DraftSummary['status'], extra: Partial<DraftSummary> = {}): DraftSummary {
  return {
    id,
    kind: 'video-idea',
    title: `Idea ${id}`,
    status,
    originality: null,
    body: null,
    attempts: 1,
    approvedAt: null,
    clientDecline: null,
    ...extra,
  }
}

describe('ideaLines (D210)', () => {
  test("a client's decline is theirs, not a check's refusal", () => {
    const drafts = [
      draft('a', 'approved'),
      draft('b', 'rejected', {
        body: 'The whole brief text, which is not a reason.',
        clientDecline: { reasons: ['claim-too-strong'], note: null },
      }),
      draft('c', 'needs-review'),
      draft('d', 'blocked', { body: 'Shares phrasing with a source.' }),
    ]
    const withheld = withheldFrom(drafts)
    expect(withheld.map((idea) => idea.id)).toEqual(['d'])

    const lines = ideaLines(drafts, withheld, refusedBy)
    expect(lines.map((line) => line.state)).toEqual(['ready', 'declined', 'waiting', 'held-back'])
    expect(lines[1]?.detail).toBe('Claim too strong')
    expect(lines[3]?.detail).toContain('Shares phrasing with a source.')
    expect(countByState(lines)).toEqual({ waiting: 1, ready: 1, declined: 1, 'held-back': 1 })
  })
})
