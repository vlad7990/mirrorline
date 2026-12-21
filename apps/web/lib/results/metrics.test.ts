import { describe, expect, test } from 'vitest'

import { changeOf, operationsCards, parseRange, passRate, periods, productionCards, qualityCards } from './metrics'

describe('results metrics (D215)', () => {
  test('ranges are 7, 28 or 90 days, defaulting to 7', () => {
    expect(parseRange('28')).toBe(28)
    expect(parseRange('5')).toBe(7)
    expect(parseRange(undefined)).toBe(7)
  })

  test('the previous period is the same length, ending where this one starts', () => {
    const p = periods(new Date('2026-12-21T12:00:00Z'), 7)
    expect(p.current.from).toBe('2026-12-14T12:00:00.000Z')
    expect(p.previous).toEqual({ from: '2026-12-07T12:00:00.000Z', to: '2026-12-14T12:00:00.000Z' })
  })

  test('changes are stated in words, and nothing against nothing says nothing', () => {
    expect(changeOf({ current: 3, previous: 1 }, 7)).toEqual({ change: '+2 vs previous 7 days', direction: 'up' })
    expect(changeOf({ current: 0, previous: 0 }, 7)).toEqual({ change: null, direction: null })
  })

  test("SPIK this week: 3 ideas written, 2 approved, nothing posted", () => {
    const cards = productionCards(
      {
        ideasWritten: { current: 3, previous: 0 },
        ideasApproved: { current: 2, previous: 0 },
        footageUploaded: { current: 0, previous: 0 },
        clipsMade: { current: 0, previous: 0 },
        postsPublished: { current: 0, previous: 0 },
      },
      7,
    )
    expect(cards.map((card) => card.value)).toEqual(['3', '2', '0', '0', '0'])
    expect(cards[4]?.change).toBeNull()
  })

  test('a failed read is a dash, never a zero', () => {
    const [card] = productionCards(
      { ideasWritten: null, ideasApproved: null, footageUploaded: null, clipsMade: null, postsPublished: null },
      7,
    )
    expect(card).toMatchObject({ value: '—', change: 'Could not read just now' })
  })

  test('the pass rate needs something checked', () => {
    expect(passRate(0, 0)).toBeNull()
    const [gate] = qualityCards(
      { gateChecked: { current: 4, previous: 0 }, gatePassed: { current: 3, previous: 0 }, heldBack: null, declinedByYou: null },
      7,
    )
    expect(gate?.value).toBe('75%')
  })

  test('spend is shown against the cap', () => {
    const [spend] = operationsCards({ monthUsd: 1.5, capUsd: 25, scans: null, failedRuns: null }, 7)
    expect(spend?.value).toBe('$1.50')
    expect(spend?.change).toBe('6% of the $25 monthly cap')
  })
})
