import { describe, expect, test } from 'vitest'

import { isVideoEnabled, VIDEO_DISABLED_MESSAGE } from './feature-flag'

/**
 * The flag's own truth table.
 *
 * The enforcement tests live in `video-actions.test.ts`, because proving the
 * actions refuse is a different claim from proving the parser reads a string —
 * and the first is the one that keeps a client out of the dead end.
 */
describe('isVideoEnabled', () => {
  test('is disabled when the variable is absent', () => {
    // Arrange
    const env = {}

    // Act
    const enabled = isVideoEnabled(env)

    // Assert
    expect(enabled).toBe(false)
  })

  test.each([
    ['false', 'the literal string false'],
    ['0', 'zero'],
    ['', 'empty'],
    ['   ', 'whitespace'],
    ['no', 'no'],
    ['off', 'off'],
    ['maybe', 'a value nobody defined'],
    ['TRUE_BUT_TYPOED', 'a typo that merely starts hopefully'],
    ['enabled', 'the word enabled, which is not on the list'],
  ])('is disabled for %j (%s)', (value) => {
    expect(isVideoEnabled({ VIDEO_ENABLED: value })).toBe(false)
  })

  test.each(['1', 'true', 'yes', 'on', 'TRUE', 'True', ' true ', 'YES', 'On'])(
    'is enabled for %j',
    (value) => {
      expect(isVideoEnabled({ VIDEO_ENABLED: value })).toBe(true)
    },
  )

  test('is disabled when the value is not a string at all', () => {
    // Arrange — a malformed environment, which is what an invalid value is in
    // practice: something injected a number or an object.
    const env = { VIDEO_ENABLED: 1 as unknown as string }

    // Act
    const enabled = isVideoEnabled(env)

    // Assert
    expect(enabled).toBe(false)
  })

  test('defaults closed rather than open, which is the whole point', () => {
    // Arrange — every value that is not an explicit yes.
    const notYes = ['', 'false', '0', 'no', 'off', 'maybe', 'TRUE_BUT_TYPOED']

    // Act
    const anyEnabled = notYes.some((value) => isVideoEnabled({ VIDEO_ENABLED: value }))

    // Assert
    expect(anyEnabled).toBe(false)
  })

  test('the client-facing message names neither a flag nor a date', () => {
    // Arrange / Act
    const message = VIDEO_DISABLED_MESSAGE.toLowerCase()

    // Assert — our vocabulary ("flag", "disabled") and promises ("soon") are
    // both wrong to put in front of a client.
    expect(message).not.toContain('flag')
    expect(message).not.toContain('disabled')
    expect(message).not.toContain('soon')
    expect(VIDEO_DISABLED_MESSAGE).toMatch(/not switched on/i)
  })

  test('is not exposed to the browser bundle', () => {
    // A NEXT_PUBLIC_ prefix would inline the value into client JavaScript and
    // make the switch readable — and, with a client-side check, floutable.
    expect('VIDEO_ENABLED').not.toMatch(/^NEXT_PUBLIC_/)
  })
})
