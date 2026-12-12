/**
 * Leg one's post urls, checked against leg one's own searches, on fixtures.
 *
 * What is at stake is the opposite of the supplementary pass's test file. There
 * the risk was adding something unearned; here it is **removing something
 * real** — this code deletes evidence, and a bug in it turns a good report into
 * a refund without anybody typing a wrong url.
 *
 * So the tests come in two halves and the second half matters more:
 *
 *   1. an invented url is dropped and counted;
 *   2. a legitimate url is **never** dropped — not over a trailing slash, not
 *      over a tracking parameter, and above all not because our own reader
 *      stopped understanding the provider's blocks.
 */

import { describe, expect, test } from 'vitest'

import { searchResultUrls } from './search-urls'
import { EMPTY_NOTES, type ExampleNote, type ResearchNotes } from './notes'
import { traceNotes } from './trace-notes'

const POST = 'https://www.instagram.com/p/abc123/'
const POST_2 = 'https://www.tiktok.com/@trainer/video/7310000000000000000'
const INVENTED = 'https://www.instagram.com/p/neverSearched/'

const resultBlock = (...urls: readonly string[]) => ({
  type: 'web_search_tool_result',
  content: urls.map((url) => ({ type: 'web_search_result', url })),
})

function format(name: string, whereSeen: readonly string[] = []) {
  return {
    name,
    howItGoes: 'claim on screen, then the correction',
    whereSeen,
    basis: 'posts' as const,
  }
}

function example(url: string, formatName = 'myth correction'): ExampleNote {
  return {
    url,
    formatName,
    platform: 'instagram',
    whatHappens: 'trainer corrects a myth to camera',
    sourceNote: 'searched instagram for dog training myths',
    // The numbers a page did not show. Rule 6: a missing value is honest.
    hookType: null,
    lengthSeconds: null,
    views: null,
    viewsPerFollower: null,
    accountSizeBucket: null,
    postedAt: null,
  }
}

function notesWith(
  formats: readonly ReturnType<typeof format>[],
  examples: readonly ReturnType<typeof example>[] = [],
): ResearchNotes {
  return { ...EMPTY_NOTES, formats, examples, coverage: 'searched instagram and tiktok' }
}

describe('whereSeen urls, which is where the guarantee actually rests', () => {
  test('keeps a url the leg’s own search returned', () => {
    const notes = notesWith([format('myth correction', [POST])])
    const traced = traceNotes(notes, searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.notes.formats[0]?.whereSeen).toEqual([POST])
    expect(traced.untraceable).toEqual([])
    // Reference-identical, so a caller can see that nothing happened.
    expect(traced.notes).toBe(notes)
  })

  test('drops a url no search returned, and names it', () => {
    const notes = notesWith([format('myth correction', [POST, INVENTED])])
    const traced = traceNotes(notes, searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.notes.formats[0]?.whereSeen).toEqual([POST])
    expect(traced.untraceable.map((entry) => entry.url)).toEqual([INVENTED])
  })

  test('a format that loses every url survives, minus its post-backing', () => {
    // `howItGoes` is the leg's own description of what it saw and a bad link
    // does not make it false. What the format loses is the right to qualify a
    // brief, which is exactly the consequence intended.
    const notes = notesWith([format('myth correction', [INVENTED])])
    const traced = traceNotes(notes, searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.notes.formats).toHaveLength(1)
    expect(traced.notes.formats[0]?.whereSeen).toEqual([])
    expect(traced.notes.formats[0]?.howItGoes).toBe('claim on screen, then the correction')
  })

  test('basis is never rewritten by a dropped link', () => {
    const notes = notesWith([format('myth correction', [INVENTED])])
    const traced = traceNotes(notes, searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.notes.formats[0]?.basis).toBe('posts')
  })

  test('a trailing slash, a www. or a tracking param is still the same page', () => {
    const searched = searchResultUrls([resultBlock('https://www.instagram.com/p/abc123/?igshid=9')])
    const traced = traceNotes(notesWith([format('a', ['https://instagram.com/p/abc123'])]), searched, 1)

    expect(traced.untraceable).toEqual([])
    expect(traced.notes.formats[0]?.whereSeen).toHaveLength(1)
  })

  test('a different path is a different page, and case in the path matters', () => {
    // Instagram shortcodes are case-sensitive: /p/AbC/ and /p/abc/ are two
    // posts, so folding the path would let a near-miss pass as a match.
    const searched = searchResultUrls([resultBlock('https://www.instagram.com/p/abc123/')])
    const traced = traceNotes(
      notesWith([format('a', ['https://www.instagram.com/p/ABC123/'])]),
      searched,
      1,
    )

    expect(traced.untraceable).toHaveLength(1)
  })
})

describe('examples, the other thing sources.ts stamps as a post', () => {
  test('keeps an example whose url was searched', () => {
    const notes = notesWith([format('myth correction')], [example(POST)])
    const traced = traceNotes(notes, searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.notes.examples).toHaveLength(1)
    expect(traced.untraceable).toEqual([])
  })

  test('drops the whole example when its url was not, because an example is its link', () => {
    const notes = notesWith([format('myth correction')], [example(POST), example(INVENTED)])
    const traced = traceNotes(notes, searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.notes.examples.map((entry) => entry.url)).toEqual([POST])
    expect(traced.untraceable.map((entry) => entry.url)).toEqual([INVENTED])
  })
})

describe('the provenance check’s own failure modes', () => {
  test('a leg that searched nothing backs nothing, so every url goes', () => {
    const notes = notesWith([format('a', [POST])], [example(POST_2)])
    const traced = traceNotes(notes, new Set<string>(), 0)

    expect(traced.notes.formats[0]?.whereSeen).toEqual([])
    expect(traced.notes.examples).toEqual([])
    expect(traced.untraceable).toHaveLength(2)
    expect(traced.unchecked).toEqual([])
  })

  test('a leg whose search results we cannot read keeps its urls, marked unchecked', () => {
    /*
     * **The test this file exists for.** Searches ran and we extracted no urls
     * from them: the model cannot have searched and received nothing, so what
     * has failed is `searchResultUrls` against a shape the provider changed.
     *
     * Dropping here would delete every citation in every run at once — a
     * self-inflicted outage, arriving as a wave of refunds, triggered by a
     * change on somebody else's side. So the urls stay and the eval refuses to
     * call the run verified.
     */
    const notes = notesWith([format('a', [POST])], [example(POST_2)])
    const traced = traceNotes(notes, new Set<string>(), 18)

    expect(traced.notes).toBe(notes)
    expect(traced.untraceable).toEqual([])
    expect(traced.unchecked.map((entry) => entry.url)).toEqual([POST, POST_2])
  })

  test('reports every url considered, so "none rejected" and "none checked" differ', () => {
    const traced = traceNotes(
      notesWith([format('a', [POST])]),
      searchResultUrls([resultBlock(POST)]),
      1,
    )

    expect(traced.considered).toEqual([{ formatName: 'a', url: POST, verdict: 'traceable' }])
  })

  test('notes with no urls at all trace cleanly rather than suspiciously', () => {
    const traced = traceNotes(notesWith([format('a')]), new Set<string>(), 12)

    expect(traced.considered).toEqual([])
    expect(traced.untraceable).toEqual([])
    expect(traced.unchecked).toEqual([])
  })

  test('pages are left alone — they can never qualify a brief', () => {
    // A narrowing, named here as well as in the decision: `pages[]` carry the
    // model's own `kind` rather than `post`, and they are what the coverage
    // note is argued from.
    const notes: ResearchNotes = {
      ...notesWith([format('a', [POST])]),
      pages: [{ title: 'a guide', url: 'https://example.com/never-searched', kind: 'guide' }],
    }
    const traced = traceNotes(notes, searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.notes.pages).toEqual(notes.pages)
    expect(traced.considered.map((entry) => entry.url)).toEqual([POST])
  })
})
