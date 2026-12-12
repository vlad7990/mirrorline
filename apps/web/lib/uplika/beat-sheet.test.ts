/**
 * The beat sheet, in English.
 *
 * The arithmetic is the easy half. What is worth testing is that the sheet
 * stays an *estimate* — a word count over a speaking rate — and that the
 * four warnings fire on the scripts they were written for.
 */

import { describe, expect, test } from 'vitest'

import { ABSTRACT_RUN, beatSheet, beatWarnings, DEFAULT_WPM, MAX_BEAT_SECONDS } from './beat-sheet'

const SCRIPT = [
  'I lost $18,000 on one missing contract.',
  'The client signed nothing and I shipped anyway.',
  'Now every job starts with a deposit.',
  'That contract is why I still have a business.',
].join('\n')

describe('timing', () => {
  test('one line is one beat', () => {
    expect(beatSheet(SCRIPT)?.beats).toHaveLength(4)
  })

  test('durations follow the words-per-minute rate, and the rate is settable', () => {
    const slow = beatSheet(SCRIPT, { wpm: 120 })
    const fast = beatSheet(SCRIPT, { wpm: 200 })

    expect(slow?.totalSeconds).toBeGreaterThan(fast?.totalSeconds ?? 0)
    expect(beatSheet(SCRIPT)?.wpm).toBe(DEFAULT_WPM)
  })

  test('beats start where the previous one ended', () => {
    const sheet = beatSheet(SCRIPT)
    const beats = sheet?.beats ?? []

    for (let index = 1; index < beats.length; index += 1) {
      const previous = beats[index - 1]
      const current = beats[index]
      expect(current?.startSeconds).toBeCloseTo(
        (previous?.startSeconds ?? 0) + (previous?.durationSeconds ?? 0),
        1,
      )
    }
  })

  test('a paragraph too long for one beat is split at sentence ends', () => {
    const paragraph =
      'This is the first sentence and it runs on for a while. ' +
      'This is the second sentence which also runs on for a while. ' +
      'And here is a third one, equally long, to push it over the limit.'

    const sheet = beatSheet(paragraph)

    expect((sheet?.beats.length ?? 0)).toBeGreaterThan(1)
    for (const beat of sheet?.beats ?? []) {
      expect(beat.text).not.toBe(paragraph)
    }
  })

  test('an empty script is null, not a sheet with nothing in it', () => {
    expect(beatSheet('')).toBeNull()
    expect(beatSheet('   \n  \n ')).toBeNull()
  })
})

describe('labels', () => {
  test('the first beat is the hook and the last is the call to action', () => {
    const beats = beatSheet(SCRIPT)?.beats ?? []

    expect(beats[0]?.label).toBe('HOOK')
    expect(beats[beats.length - 1]?.label).toBe('CTA')
  })

  test('a one-line script is both at once', () => {
    expect(beatSheet('I lost $18,000.')?.beats[0]?.label).toBe('HOOK/CTA')
  })
})

describe('the four warnings', () => {
  test('a hook that runs past three seconds', () => {
    const long =
      'So I want to tell you about the time that I lost a very large amount of money ' +
      'because of one single missing contract document'

    expect(beatWarnings(long).join(' ')).toContain('to say')
  })

  test('a hook with nothing checkable in it', () => {
    expect(beatWarnings('It changed everything.\nReally it did.').join(' ')).toContain(
      'no number and no name',
    )
  })

  test('a beat long enough for the viewer to leave', () => {
    const slab =
      'One very long line that keeps going and going well past the point where anything ' +
      'on screen has changed at all for the person watching it'

    const warnings = beatWarnings(slab, { wpm: 60 })

    expect(warnings.join(' ')).toContain(`past ${MAX_BEAT_SECONDS}s`)
  })

  test(`${ABSTRACT_RUN} abstract beats in a row`, () => {
    const vague = ['It changed things.', 'It really did.', 'Everything is different now.'].join('\n')

    expect(beatWarnings(vague).join(' ')).toContain('nothing concrete in them')
  })
})

describe('the loop', () => {
  test('notices when the last beat echoes the hook', () => {
    const looped = ['I lost $18,000 on a contract.', 'Every job now starts with a contract.'].join('\n')

    expect(beatWarnings(looped).join(' ')).toContain('Loops')
  })

  test('says so when it does not, rather than staying quiet', () => {
    const flat = ['I lost $18,000 on a contract.', 'Anyway, follow for more.'].join('\n')

    expect(beatWarnings(flat).join(' ')).toContain('No loop')
  })

  test('a shared stopword is not a loop', () => {
    const flat = ['I lost $18,000 on a contract.', 'And that is the end of it.'].join('\n')

    expect(beatWarnings(flat).join(' ')).toContain('No loop')
  })
})

describe('target length', () => {
  test('within a tenth either way is on target', () => {
    const sheet = beatSheet(SCRIPT)
    const onTarget = beatWarnings(SCRIPT, { targetSeconds: sheet?.totalSeconds })

    expect(onTarget.join(' ')).toContain('on target')
  })

  test('over target says how many words to cut', () => {
    expect(beatWarnings(SCRIPT, { targetSeconds: 2 }).join(' ')).toContain('Cut about')
  })

  test('under target suggests shooting it short', () => {
    expect(beatWarnings(SCRIPT, { targetSeconds: 120 }).join(' ')).toContain('Short is usually right')
  })

  test('no target means no length note at all', () => {
    const notes = beatWarnings(SCRIPT)

    expect(notes.join(' ')).not.toContain('target')
  })
})

describe('what it refuses to be', () => {
  test('the sheet carries no verdict, no score and no prediction', () => {
    const sheet = beatSheet(SCRIPT)

    expect(sheet).not.toHaveProperty('verdict')
    expect(sheet).not.toHaveProperty('score')
    expect(sheet).not.toHaveProperty('views')
    expect(sheet).not.toHaveProperty('prediction')
  })

  test('beatWarnings returns strings and nothing else', () => {
    for (const note of beatWarnings(SCRIPT)) {
      expect(typeof note).toBe('string')
    }
  })
})
