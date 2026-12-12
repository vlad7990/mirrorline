/**
 * The supplementary evidence pass, on fixtures.
 *
 * What is actually at stake is that this module can only ever *add* evidence.
 * It runs because the guarantee is short, which is exactly the moment when a
 * helpful-looking URL is most tempting and least checkable — so the tests that
 * matter here are the refusals: a format nobody found, a media file, a link
 * filed under a name the research never used.
 *
 * The trigger condition gets the same attention. A pass that fires when it is
 * not needed spends searches the run was admitted for but did not have to
 * make; a pass that fails to fire leaves the refund in place.
 */

import { describe, expect, test } from 'vitest'

import {
  formatsLackingPosts,
  mergeSupplement,
  needsEvidencePass,
  parseSupplement,
  postBackedFormatCount,
  searchResultUrls,
  supplementTurn,
  traceSupplement,
} from './evidence-pass'
import { EMPTY_NOTES, type ResearchNotes } from './notes'

const POST = 'https://www.instagram.com/p/abc123/'
const POST_2 = 'https://www.tiktok.com/@trainer/video/7310000000000000000'
const POST_3 = 'https://www.youtube.com/shorts/xYz12345678'

function format(name: string, whereSeen: readonly string[] = []) {
  return { name, howItGoes: 'claim on screen, then the correction', whereSeen, basis: 'guidance' as const }
}

function notesWith(formats: readonly ReturnType<typeof format>[]): ResearchNotes {
  return { ...EMPTY_NOTES, formats, coverage: 'searched instagram and tiktok' }
}

/** The shape the live run produced: four formats, not one post link between them. */
const BARE = notesWith([
  format('myth correction'),
  format('six weeks apart'),
  format('one skill, one take'),
  format('collar mistake'),
])

describe('when the pass should run at all', () => {
  test('fires when no format carries a post link', () => {
    expect(postBackedFormatCount(BARE)).toBe(0)
    expect(needsEvidencePass(BARE)).toBe(true)
  })

  test('fires when some formats carry links but fewer than the guarantee needs', () => {
    const notes = notesWith([format('a', [POST]), format('b', [POST_2]), format('c'), format('d')])

    expect(postBackedFormatCount(notes)).toBe(2)
    expect(needsEvidencePass(notes)).toBe(true)
  })

  test('does not fire once three formats carry links', () => {
    // Three is `MIN_QUALIFYING_FORMATS`. At the threshold the guarantee can be
    // met, and a pass that runs anyway spends searches for nothing.
    const notes = notesWith([
      format('a', [POST]),
      format('b', [POST_2]),
      format('c', [POST_3]),
      format('d'),
    ])

    expect(postBackedFormatCount(notes)).toBe(3)
    expect(needsEvidencePass(notes)).toBe(false)
  })

  test('does not fire when the research found no formats', () => {
    // A different problem, and searching for links to nothing would spend the
    // budget on a question with no subject.
    expect(needsEvidencePass(EMPTY_NOTES)).toBe(false)
  })

  test('counts an example as post evidence, so a run with examples is left alone', () => {
    const notes: ResearchNotes = {
      ...notesWith([format('a'), format('b'), format('c')]),
      examples: [
        { url: POST, platform: 'instagram', formatName: 'a', whatHappens: 'x', sourceNote: 'y', hookType: null, lengthSeconds: null, views: null, viewsPerFollower: null, accountSizeBucket: null, postedAt: null },
        { url: POST_2, platform: 'tiktok', formatName: 'b', whatHappens: 'x', sourceNote: 'y', hookType: null, lengthSeconds: null, views: null, viewsPerFollower: null, accountSizeBucket: null, postedAt: null },
        { url: POST_3, platform: 'youtube', formatName: 'c', whatHappens: 'x', sourceNote: 'y', hookType: null, lengthSeconds: null, views: null, viewsPerFollower: null, accountSizeBucket: null, postedAt: null },
      ],
    }

    expect(postBackedFormatCount(notes)).toBe(3)
    expect(needsEvidencePass(notes)).toBe(false)
  })
})

describe('what it asks about', () => {
  test('names only the formats with no link, in the notes’ order', () => {
    const notes = notesWith([format('a', [POST]), format('b'), format('c')])

    expect(formatsLackingPosts(notes)).toEqual(['b', 'c'])
  })

  test('caps the list, so a research leg that found twelve does not ask about twelve', () => {
    const notes = notesWith(Array.from({ length: 12 }, (_, index) => format(`f${index}`)))

    expect(formatsLackingPosts(notes)).toHaveLength(6)
  })

  test('the turn carries the niche and the exact names', () => {
    const content = supplementTurn('independent dog trainers', ['myth correction', 'six weeks apart'])
      .content

    const text = typeof content === 'string' ? content : ''
    expect(text).toContain('independent dog trainers')
    expect(text).toContain('- myth correction')
    expect(text).toContain('- six weeks apart')
    expect(text).toContain('Copy the format names exactly')
  })
})

describe('reading the reply, which is mostly refusing it', () => {
  test('keeps real post links', () => {
    const found = parseSupplement({ formats: [{ name: 'a', urls: [POST, POST_2] }] })

    expect(found).toEqual([{ name: 'a', urls: [POST, POST_2] }])
  })

  test('drops media files, because rule 2 is not negotiable here either', () => {
    const found = parseSupplement({
      formats: [{ name: 'a', urls: ['https://cdn.example.com/clip.mp4', POST] }],
    })

    expect(found).toEqual([{ name: 'a', urls: [POST] }])
  })

  test('drops anything that is not an http page', () => {
    const found = parseSupplement({
      formats: [{ name: 'a', urls: ['not a url', 'ftp://x/y', '', POST] }],
    })

    expect(found).toEqual([{ name: 'a', urls: [POST] }])
  })

  test('drops a format whose every link was refused, rather than keeping an empty one', () => {
    const found = parseSupplement({
      formats: [{ name: 'a', urls: ['https://cdn.example.com/clip.mov'] }],
    })

    expect(found).toEqual([])
  })

  test('survives a reply that is not the shape we asked for', () => {
    expect(parseSupplement(null)).toEqual([])
    expect(parseSupplement({})).toEqual([])
    expect(parseSupplement({ formats: 'nope' })).toEqual([])
    expect(parseSupplement({ formats: [null, 7, { urls: [POST] }] })).toEqual([])
  })

  test('caps urls per format at four', () => {
    const many = [POST, POST_2, POST_3, 'https://www.instagram.com/p/d/', 'https://www.instagram.com/p/e/']
    const found = parseSupplement({ formats: [{ name: 'a', urls: many }] })

    expect(found[0]?.urls).toHaveLength(4)
  })
})

describe('a URL no search returned is an invention, and is dropped', () => {
  /*
   * The hole this closes: before it, the pass accepted any well-formed URL the
   * model emitted. A model that cannot find a real post has every incentive to
   * write a plausible one, and a plausible invention is the worst kind — a
   * citation a reader can click and find is not what we said it was.
   */
  const resultBlock = (...urls: readonly string[]) => ({
    type: 'web_search_tool_result',
    content: urls.map((url) => ({ type: 'web_search_result', url })),
  })

  test('reads the urls a run actually searched, from result blocks', () => {
    const urls = searchResultUrls([resultBlock(POST, POST_2)])

    expect(urls.size).toBe(2)
  })

  test('reads them from a text block’s citations too', () => {
    const urls = searchResultUrls([
      { type: 'text', text: 'something', citations: [{ type: 'web_search_result_location', url: POST }] },
    ])

    expect(urls.size).toBe(1)
  })

  test('a reply with no searches in it traces nothing', () => {
    // And so every URL in it is untraceable, which is the verdict we want.
    expect(searchResultUrls([{ type: 'text', text: 'no searches here' }]).size).toBe(0)
  })

  test('survives blocks of a shape we did not expect', () => {
    expect(() => searchResultUrls([null, 7, 'x', { type: 'web_search_tool_result' }])).not.toThrow()
    expect(searchResultUrls([null, 7, { type: 'web_search_tool_result', content: [null, 3] }]).size).toBe(0)
  })

  test('keeps a url the search returned', () => {
    const traced = traceSupplement([{ name: 'a', urls: [POST] }], searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.accepted).toEqual([{ name: 'a', urls: [POST] }])
    expect(traced.untraceable).toEqual([])
  })

  test('drops a url the search never returned, and names it', () => {
    const invented = 'https://www.instagram.com/p/neverSearched/'
    const traced = traceSupplement(
      [{ name: 'a', urls: [POST, invented] }],
      searchResultUrls([resultBlock(POST)]),
      1,
    )

    expect(traced.accepted).toEqual([{ name: 'a', urls: [POST] }])
    expect(traced.untraceable.map((entry) => entry.url)).toEqual([invented])
  })

  test('drops the format entirely when every url it offered was invented', () => {
    const traced = traceSupplement(
      [{ name: 'a', urls: ['https://www.instagram.com/p/invented/'] }],
      searchResultUrls([resultBlock(POST)]),
      1,
    )

    expect(traced.accepted).toEqual([])
    expect(traced.untraceable).toHaveLength(1)
  })

  test('reports every url considered, so "none rejected" and "none checked" differ', () => {
    const traced = traceSupplement([{ name: 'a', urls: [POST] }], searchResultUrls([resultBlock(POST)]), 1)

    expect(traced.considered).toEqual([{ formatName: 'a', url: POST, verdict: 'traceable' }])
  })

  test('a reply that searched nothing backs nothing, so its urls are dropped', () => {
    const traced = traceSupplement([{ name: 'a', urls: [POST] }], new Set<string>(), 0)

    expect(traced.accepted).toEqual([])
    expect(traced.untraceable).toHaveLength(1)
    expect(traced.unchecked).toEqual([])
  })

  test('a reply whose searches we cannot read keeps its urls, marked unchecked', () => {
    // Searches ran and we extracted nothing: the model cannot have searched and
    // received nothing, so what has failed is our reader. Calling these
    // inventions would delete the run's whole evidence base over our own bug.
    const traced = traceSupplement([{ name: 'a', urls: [POST] }], new Set<string>(), 7)

    expect(traced.accepted).toEqual([{ name: 'a', urls: [POST] }])
    expect(traced.untraceable).toEqual([])
    expect(traced.unchecked.map((entry) => entry.url)).toEqual([POST])
  })

  test('a trailing slash, a www. or a tracking param is still the same page', () => {
    // A URL that genuinely is traceable must not be refused over an igshid the
    // model dropped.
    const searched = searchResultUrls([resultBlock('https://www.instagram.com/p/abc123/?igshid=9')])
    const traced = traceSupplement([{ name: 'a', urls: ['https://instagram.com/p/abc123'] }], searched, 1)

    expect(traced.untraceable).toEqual([])
  })

  test('a different path is a different page, and case in the path matters', () => {
    // Instagram shortcodes are case-sensitive: /p/AbC/ and /p/abc/ are two
    // posts, so folding the path would let a near-miss pass as a match.
    const searched = searchResultUrls([resultBlock('https://www.instagram.com/p/abc123/')])
    const traced = traceSupplement(
      [{ name: 'a', urls: ['https://www.instagram.com/p/ABC123/'] }],
      searched,
      1,
    )

    expect(traced.untraceable).toHaveLength(1)
  })

  test('nothing untraceable can reach the notes', () => {
    // The end-to-end shape of the guard, on the fixture the live failure had.
    const searched = searchResultUrls([resultBlock(POST)])
    const traced = traceSupplement(
      [
        { name: 'myth correction', urls: [POST] },
        { name: 'six weeks apart', urls: ['https://www.tiktok.com/@x/video/0000000000000000000'] },
      ],
      searched,
      1,
    )
    const merged = mergeSupplement(BARE, traced.accepted)

    expect(postBackedFormatCount(merged)).toBe(1)
    expect(merged.formats.flatMap((format) => format.whereSeen)).toEqual([POST])
  })
})

describe('merging, which may only ever add', () => {
  test('attaches links to the format the research already found', () => {
    const merged = mergeSupplement(BARE, [{ name: 'myth correction', urls: [POST] }])

    expect(merged.formats[0]?.whereSeen).toEqual([POST])
    expect(postBackedFormatCount(merged)).toBe(1)
  })

  test('refuses a format name the research never produced', () => {
    // The protection that matters most. Leg two writes the report from these
    // notes, so a format with a link and no `howItGoes` is a row whose
    // substance the writer would have to invent.
    const merged = mergeSupplement(BARE, [{ name: 'a format nobody found', urls: [POST] }])

    expect(merged.formats).toHaveLength(BARE.formats.length)
    expect(merged.formats.map((entry) => entry.name)).toEqual(BARE.formats.map((e) => e.name))
    expect(postBackedFormatCount(merged)).toBe(0)
  })

  test('matches names exactly — no fuzzy matching, no case folding', () => {
    const merged = mergeSupplement(BARE, [{ name: 'Myth Correction', urls: [POST] }])

    expect(postBackedFormatCount(merged)).toBe(0)
  })

  test('never changes basis, which is the research leg’s own honesty marker', () => {
    const merged = mergeSupplement(BARE, [{ name: 'myth correction', urls: [POST] }])

    expect(merged.formats[0]?.basis).toBe('guidance')
  })

  test('deduplicates against links already there, so nothing is double-counted', () => {
    const notes = notesWith([format('a', [POST])])
    const merged = mergeSupplement(notes, [{ name: 'a', urls: [POST, POST_2] }])

    expect(merged.formats[0]?.whereSeen).toEqual([POST, POST_2])
  })

  test('returns the very same object when nothing matched', () => {
    // Referential equality on purpose: the caller uses it to know whether to
    // say anything happened.
    expect(mergeSupplement(BARE, [])).toBe(BARE)
    expect(mergeSupplement(BARE, [{ name: 'unknown', urls: [POST] }])).toBe(BARE)
  })

  test('leaves every other note untouched', () => {
    const merged = mergeSupplement(BARE, [{ name: 'myth correction', urls: [POST] }])

    expect(merged.coverage).toBe(BARE.coverage)
    expect(merged.examples).toBe(BARE.examples)
    expect(merged.pages).toBe(BARE.pages)
  })
})

describe('the live failure, end to end on fixtures', () => {
  test('a bare run reaches the guarantee’s threshold once three formats answer', () => {
    // This is Packet A run #2 and EV-4 run #2: four formats, zero post links,
    // every brief guidance-only, the report a refund under the guarantee.
    expect(needsEvidencePass(BARE)).toBe(true)

    const merged = mergeSupplement(BARE, [
      { name: 'myth correction', urls: [POST] },
      { name: 'six weeks apart', urls: [POST_2] },
      { name: 'one skill, one take', urls: [POST_3] },
    ])

    expect(postBackedFormatCount(merged)).toBe(3)
    expect(needsEvidencePass(merged)).toBe(false)
  })

  test('a pass that finds nothing leaves the run exactly as it was', () => {
    // Which is the honest outcome, not a failure: the report is thin and says
    // so, as it does today.
    const merged = mergeSupplement(BARE, [])

    expect(merged).toBe(BARE)
    expect(postBackedFormatCount(merged)).toBe(0)
  })

  test('a partial answer helps without pretending to be enough', () => {
    const merged = mergeSupplement(BARE, [{ name: 'myth correction', urls: [POST] }])

    expect(postBackedFormatCount(merged)).toBe(1)
    expect(needsEvidencePass(merged)).toBe(true)
  })
})
