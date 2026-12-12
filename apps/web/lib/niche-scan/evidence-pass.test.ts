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
  supplementTurn,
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
