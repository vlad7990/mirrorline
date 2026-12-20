import { describe, expect, test } from 'vitest'

import { cleanDecline, tallyReasons } from './decline-reasons'

describe('decline reasons (D189)', () => {
  test('drops unknown reasons and duplicates, trims and caps the note', () => {
    expect(cleanDecline(['off-brand', 'off-brand', 'hack'], '  too salesy  ')).toEqual({
      reasons: ['off-brand'],
      note: 'too salesy',
    })
    expect(cleanDecline('nope', 42)).toEqual({ reasons: [], note: null })
    expect(cleanDecline([], 'x'.repeat(600)).note).toHaveLength(500)
  })

  test('tallies reasons, most given first', () => {
    expect(
      tallyReasons([
        { reasons: ['claim-too-strong'] },
        { reasons: ['claim-too-strong', 'cannot-film'] },
      ]),
    ).toEqual([
      { key: 'claim-too-strong', label: 'Claim too strong', count: 2 },
      { key: 'cannot-film', label: 'Can’t film this', count: 1 },
    ])
  })
})
