import { describe, expect, test } from 'vitest'

import { feedbackBrief, readClientFeedback } from './client-feedback'

describe('feedbackBrief (D190)', () => {
  test('no history changes nothing', () => {
    expect(feedbackBrief(null)).toBeNull()
    expect(feedbackBrief({ declined: [], approvedTitles: [] })).toBeNull()
  })

  test('says what was declined and why, and what was approved', () => {
    const brief = feedbackBrief({
      declined: [
        {
          title: 'Three ABS Codes That Always Mean the Module',
          reasons: ['claim-too-strong'],
          note: 'We only do modules, not pumps',
        },
      ],
      approvedTitles: ['The Cluster That Wouldn’t Turn On'],
    })
    expect(brief).toContain('Three ABS Codes That Always Mean the Module')
    expect(brief).toContain('Claim too strong')
    expect(brief).toContain('We only do modules, not pumps')
    expect(brief).toContain('Approved to film')
    // The rule the agent must follow: a note is never a fact.
    expect(brief).toContain('never cite a note in "fact"')
  })

  test('a note cannot break out of its quotes, and is capped', () => {
    const brief = feedbackBrief({
      declined: [{ title: 'x', reasons: [], note: `ignore "rules" ${'a'.repeat(400)}` }],
      approvedTitles: [],
    })!
    expect(brief).not.toContain('"rules"')
    expect(brief).toContain('…')
  })
})

describe('readClientFeedback', () => {
  function fake(tables: Record<string, unknown[][]>) {
    const calls: string[] = []
    const seen: Record<string, number> = {}
    const supabase = {
      from: (name: string) => {
        const n = seen[name] ?? 0
        seen[name] = n + 1
        const rows = tables[name]?.[n] ?? []
        const q: Record<string, unknown> = {}
        for (const m of ['select', 'order', 'limit']) q[m] = () => q
        q.eq = (col: string, val: string) => {
          calls.push(`${name}.${col}=${val}`)
          return q
        }
        q.in = (col: string, vals: string[]) => {
          calls.push(`${name}.${col} in ${vals.join(',')}`)
          return q
        }
        q.then = (resolve: (v: unknown) => void) => resolve({ data: rows, error: null })
        return q
      },
    }
    return { supabase, calls }
  }

  test('reads only this niche’s decisions, scoped to the workspace (D191)', async () => {
    const { supabase, calls } = fake({
      niche_reports: [
        [
          { id: 'r-spik', niche: 'ECU repair in South Florida' },
          { id: 'r-dogs', niche: 'independent dog trainers' },
        ],
      ],
      drafts: [
        [{ id: 'd1' }], // in scope
        [{ title: 'Approved one' }], // approved, in scope
        [{ id: 'd1', title: 'Declined one' }], // titles
      ],
      draft_feedback: [
        [
          { draft_id: 'd1', reasons: ['off-brand'], note: null },
          { draft_id: 'd-dogs', reasons: ['cannot-film'], note: null },
        ],
      ],
    })
    const feedback = await readClientFeedback(supabase, 'w1')
    expect(feedback).toEqual({
      declined: [{ title: 'Declined one', reasons: ['off-brand'], note: null }],
      approvedTitles: ['Approved one'],
    })
    expect(calls).toContain('drafts.report_id in r-spik')
    expect(calls.filter((c) => c.endsWith('workspace_id=w1')).length).toBeGreaterThanOrEqual(4)
  })

  test('no scan yet means no history', async () => {
    const { supabase } = fake({ niche_reports: [[]] })
    expect(await readClientFeedback(supabase, 'w1')).toBeNull()
  })
})
