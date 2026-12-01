/**
 * What the brand check reads, and the two things it must not read.
 *
 * The exclusions are the tests worth having. Scanning `restrictions` would
 * flag every brief that correctly carries the client's avoid list — the
 * checker would refuse its own compliance record — and scanning `sourceRef`
 * would let a domain name decide a brand question.
 */

import { describe, expect, test } from 'vitest'

import { briefWith } from './brand-fixtures'
import { briefAsText, passagesOf } from './brief-text'

describe('what is read', () => {
  test('every client-facing passage is located and labelled', () => {
    const idea = briefWith()

    const where = passagesOf(idea).map((passage) => passage.where)

    // The label is what turns an assertion into evidence: "the hook says X"
    // rather than "the brief says X".
    expect(where).toContain('the hook')
    expect(where).toContain('beat 1 — Hook')
    expect(where).toContain('footage 1')
    expect(where).toContain('the call to action')
    expect(where).toContain('the brand tone')
  })

  test('a B-roll suggestion is read, because that is where an AI scene appears', () => {
    const idea = briefWith({
      creativeDirection: {
        targetSeconds: 30,
        pacing: 'brisk',
        captionStyle: 'burned-in',
        brandTone: 'calm',
        bRoll: 'A slow pan across the training field',
      },
    })

    expect(passagesOf(idea).map((passage) => passage.where)).toContain('the B-roll')
  })

  test('an empty passage is dropped rather than quoted', () => {
    // A blank quote in a finding is worse than no finding.
    const idea = briefWith({ hook: '   ', footage: ['', 'A real shot'] })

    const passages = passagesOf(idea)

    expect(passages.every((passage) => passage.text.trim().length > 0)).toBe(true)
    expect(passages.filter((passage) => passage.field === 'footage')).toHaveLength(1)
  })
})

describe('what is deliberately not read', () => {
  test('a source URL is not a passage', () => {
    const idea = briefWith()

    expect(briefAsText(idea)).not.toContain('example-post-id')
  })

  test('the restrictions record is not a passage', () => {
    // The brief carries the client's avoid list by design (D161). Reading it
    // here would make every correct brief look like it mentions every
    // prohibited term.
    const idea = briefWith()

    const text = briefAsText(idea)

    expect(idea.restrictions?.avoid).toContain('prong collars')
    expect(text).not.toContain('prong collars')
  })

  test('the evidence relevance line *is* read, because it is prose about the client', () => {
    const idea = briefWith()

    expect(briefAsText(idea)).toContain('myth-and-correction opening')
  })
})
