/**
 * The caption lint, in English.
 *
 * The check worth most here is the visible window: almost every caption that
 * fails, fails before the "... more", and that is the one thing a writer
 * cannot see while writing.
 */

import { describe, expect, test } from 'vitest'

import { CAPTION_LIMIT, HASHTAG_LIMIT, lintCaption, TRUNCATE_AT } from './caption-lint'

function status(result: ReturnType<typeof lintCaption>, name: string) {
  return result.checks.find((check) => check.check === name)?.status
}

const GOOD =
  'I lost $18,000 on one missing contract.\n\n' +
  'Now every job starts with a deposit, and the deposit is the contract.\n\n' +
  'Save this for the next time a client says they will sign later.\n\n' +
  '#contracts #freelancing'

describe('the visible window', () => {
  test('is the whole caption when it is short enough', () => {
    const result = lintCaption('Short and done.')

    expect(result.truncated).toBe(false)
    expect(result.visible).toBe('Short and done.')
  })

  test('cuts mid-word, exactly as the feed does', () => {
    const long = 'x'.repeat(200)
    const result = lintCaption(long)

    expect(result.truncated).toBe(true)
    expect(result.visible).toHaveLength(TRUNCATE_AT)
  })

  test('the cut point is settable, for testing a tighter one', () => {
    expect(lintCaption('x'.repeat(200), { truncateAt: 60 }).visible).toHaveLength(60)
  })
})

describe('the first line', () => {
  test('passes when it lands whole', () => {
    expect(status(lintCaption(GOOD), 'FIRST LINE')).toBe('PASS')
  })

  test('fails when the caption opens on a hashtag', () => {
    expect(status(lintCaption('#contracts\n\nThe rest of it.'), 'FIRST LINE')).toBe('FAIL')
  })

  test('leading blank lines are trimmed before the first line is read', () => {
    // Faithful to upstream, and worth pinning rather than assuming. It strips
    // the caption before splitting, so a caption that *looks* like it opens on
    // a blank line opens on the first line with words in it. The "opens on a
    // blank line" failure is therefore reachable only by an empty caption.
    expect(status(lintCaption('\n\nThe rest of it.'), 'FIRST LINE')).toBe('PASS')
    expect(status(lintCaption('   '), 'FIRST LINE')).toBe('FAIL')
  })

  test('warns when it is cut mid-thought', () => {
    expect(status(lintCaption(`${'word '.repeat(40)}end.`), 'FIRST LINE')).toBe('WARN')
  })
})

describe('hashtags', () => {
  test(`fails past Instagram's cap of ${HASHTAG_LIMIT}`, () => {
    const tags = Array.from({ length: HASHTAG_LIMIT + 1 }, (_, i) => `#tag${i}`).join(' ')

    expect(status(lintCaption(`A line.\n\n${tags}`), 'HASHTAGS')).toBe('FAIL')
  })

  test('warns about generic tags that describe nothing', () => {
    expect(status(lintCaption('A line.\n\n#viral #fyp'), 'HASHTAGS')).toBe('WARN')
  })

  test('warns when a tag sits inside the visible window', () => {
    expect(status(lintCaption('#contracts matter a lot to me'), 'TAG PLACEMENT')).toBe('WARN')
  })

  test('passes when the tags are below the fold', () => {
    expect(status(lintCaption(GOOD), 'TAG PLACEMENT')).toBe('PASS')
  })
})

describe('the other checks', () => {
  test('a caption over the hard limit fails on length', () => {
    expect(status(lintCaption('x'.repeat(CAPTION_LIMIT + 1)), 'LENGTH')).toBe('FAIL')
  })

  test('nothing checkable before the tap is a warning', () => {
    expect(status(lintCaption('This really changed everything for us.'), 'HOOK IS CONCRETE')).toBe(
      'WARN',
    )
  })

  test('a link in the body is a warning, because captions are not clickable', () => {
    expect(status(lintCaption('Read https://example.com/x for more.'), 'LINKS')).toBe('WARN')
  })

  test('exactly one ask passes, none warns, two warn', () => {
    expect(status(lintCaption('A line. Save this.'), 'ONE ASK')).toBe('PASS')
    expect(status(lintCaption('A line with nothing asked.'), 'ONE ASK')).toBe('WARN')
    expect(status(lintCaption('Save this and follow for more.'), 'ONE ASK')).toBe('WARN')
  })

  test('emoji density is a warning only when it reads as decoration', () => {
    // Density, not count: the threshold is four per hundred characters, so one
    // emoji on a short line is already over it and one on a paragraph is not.
    expect(status(lintCaption(`${'A reasonable sentence about contracts. '.repeat(2)}🔥`), 'EMOJI')).toBe(
      'PASS',
    )
    expect(status(lintCaption('🔥🔥🔥🔥🔥🔥'), 'EMOJI')).toBe('WARN')
  })
})

describe('search terms', () => {
  test('passes when every term is present', () => {
    const result = lintCaption('We fix ECU modules in Hollywood.', {
      keywords: ['ECU modules', 'Hollywood'],
    })

    expect(status(result, 'SEARCH TERMS')).toBe('PASS')
  })

  test('warns when some are missing and names them', () => {
    const result = lintCaption('We fix ECU modules.', { keywords: ['ECU modules', 'Hollywood'] })
    const detail = result.checks.find((check) => check.check === 'SEARCH TERMS')?.detail ?? ''

    expect(status(result, 'SEARCH TERMS')).toBe('WARN')
    expect(detail).toContain('Hollywood')
  })

  test('fails when none are present', () => {
    expect(
      status(lintCaption('Nothing relevant here.', { keywords: ['ECU modules'] }), 'SEARCH TERMS'),
    ).toBe('FAIL')
  })

  test('the check is absent entirely when no terms were given', () => {
    expect(lintCaption(GOOD).checks.some((check) => check.check === 'SEARCH TERMS')).toBe(false)
  })
})

describe('the verdict', () => {
  test('any failure is FIX', () => {
    expect(lintCaption('#tags\n\nrest').verdict).toBe('FIX')
  })

  test('warnings alone are REVIEW', () => {
    expect(lintCaption('This changed everything for us.').verdict).toBe('REVIEW')
  })

  test('a clean caption is READY', () => {
    expect(lintCaption(GOOD).verdict).toBe('READY')
  })
})
