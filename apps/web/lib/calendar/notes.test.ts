import { describe, expect, test } from 'vitest'

import { cleanNote, datedLines } from './notes'

describe('calendar notes (D214)', () => {
  test('a note is cleaned, and an empty or overlong one is refused in words', () => {
    expect(cleanNote({ date: '2027-06-01', title: '  Hurricane   season starts ', kind: 'season' })).toEqual({
      ok: true,
      date: '2027-06-01',
      title: 'Hurricane season starts',
      kind: 'season',
    })
    expect(cleanNote({ date: '2027-06-01', title: ' ', kind: 'event' })).toMatchObject({ ok: false })
    expect(cleanNote({ date: 'soon', title: 'x', kind: 'event' })).toMatchObject({ ok: false, reason: 'Pick a date.' })
    expect(cleanNote({ date: '2027-06-01', title: 'x'.repeat(81), kind: 'event' })).toMatchObject({ ok: false })
  })

  test('your notes sit before the US date on the same day', () => {
    const lines = datedLines(
      [{ id: 'n1', date: '2026-12-25', title: 'Shop closed', kind: 'reminder' }],
      [
        { date: '2026-12-24', name: 'Christmas Eve', kind: 'observance' },
        { date: '2026-12-25', name: 'Christmas Day', kind: 'holiday' },
      ],
    )
    expect(lines.map((line) => line.name)).toEqual(['Christmas Eve', 'Shop closed', 'Christmas Day'])
    expect(lines[1]).toMatchObject({ source: 'yours', noteId: 'n1', kindLabel: 'Reminder' })
  })
})
