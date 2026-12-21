import { describe, expect, test } from 'vitest'

import { weeklyNote } from './weekly-note'

const zero = { current: 0, previous: 0 }

describe('weekly note (D215)', () => {
  test("SPIK's week, in counts the agents can stand behind", () => {
    const note = weeklyNote({
      days: 7,
      scans: ['ECU repair in South Florida'],
      production: {
        ideasWritten: { current: 4, previous: 0 },
        ideasApproved: { current: 2, previous: 0 },
        footageUploaded: zero,
        clipsMade: zero,
        postsPublished: zero,
      },
      quality: { gateChecked: zero, gatePassed: zero, heldBack: { current: 1, previous: 0 }, declinedByYou: { current: 1, previous: 0 } },
      learning: { approved: 2, declined: 1, reasons: [{ key: 'claim-too-strong', label: 'Claim too strong', count: 1 }], notes: [] },
      next: {
        key: 'film',
        label: 'Film it and upload the footage',
        detail: 'Film one and keep the file — uploading footage opens soon',
        done: false,
        href: null,
        opensSoon: true,
      },
    })
    expect(note.happened.map((line) => line.text)).toEqual([
      'The Trend Scout ran 1 Niche Scan: “ECU repair in South Florida”.',
      'The Remake Producer wrote 4 ideas; the checks held back 1.',
      'You approved 2 ideas and declined 1.',
    ])
    expect(note.change[0]?.text).toContain('“Claim too strong”')
    expect(note.need[0]).toEqual({
      text: 'Film it and upload the footage. Film one and keep the file — uploading footage opens soon.',
      href: null,
    })
  })

  test('a quiet week says so, and makes no performance claim', () => {
    const note = weeklyNote({
      days: 7,
      scans: [],
      production: { ideasWritten: null, ideasApproved: null, footageUploaded: null, clipsMade: null, postsPublished: null },
      quality: { gateChecked: null, gatePassed: null, heldBack: null, declinedByYou: null },
      learning: null,
      next: null,
    })
    expect(note.happened).toEqual([{ text: 'Nothing ran in the last 7 days.' }])
    expect(JSON.stringify(note)).not.toMatch(/\d+%|views|followers gained/)
  })
})
