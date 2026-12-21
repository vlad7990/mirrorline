import { describe, expect, test } from 'vitest'

import { changesSinceLast, historyFrom, type ScanRow } from './scan-history'

function row(id: string, niche: string, formats: string[], status = 'complete'): ScanRow {
  return {
    id,
    niche,
    status,
    created_at: `2026-12-${id}T10:00:00Z`,
    completed_at: status === 'complete' ? `2026-12-${id}T10:05:00Z` : null,
    top_formats: formats.map((name) => ({ name })),
  }
}

describe('scan history (D210)', () => {
  test('compares with the previous complete scan in the same niche', () => {
    const rows = [
      row('20', 'ECU repair in South Florida', ['Board-level repair reveal', 'Flood series']),
      row('19', 'ECU repair', ['Tool review'], 'failed'),
      row('18', 'Dog training', ['Leash tip']),
      row('15', 'ECU repair, in South Florida', ['Board level repair reveal', 'Module explainer']),
    ]
    expect(changesSinceLast(rows)).toEqual({
      added: ['Flood series'],
      kept: ['Board-level repair reveal'],
      dropped: ['Module explainer'],
    })
    expect(historyFrom(rows).map((item) => item.formatCount)).toEqual([2, 1, 1, 2])
  })

  test('a first scan has nothing to compare with', () => {
    expect(changesSinceLast([row('20', 'ECU repair', ['A'])])).toBeNull()
  })
})
