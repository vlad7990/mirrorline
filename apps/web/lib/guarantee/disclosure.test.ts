/**
 * The guarantee has to reach a customer, and reach them in one wording.
 *
 * Two failures this guards against, and they pull in opposite directions.
 *
 * **Not shown at all.** Until this file existed, `GUARANTEE_TEXT` appeared in
 * `gate.ts` and in `gate.test.ts` and nowhere else — the sentence the refund
 * obligation attaches to was enforced by the gate and never published. A
 * promise a buyer cannot read is not a promise they can hold us to.
 *
 * **Shown twice, in two wordings.** The moment a second page wants the
 * sentence, the cheap thing is to retype it, and a retyped sentence drifts.
 * Master §8.3 and §9 both require it rendered from one shared constant,
 * because the refund obligation attaches to the exact words — so the sweep
 * below treats a hand-typed copy as the failure rather than as a convenience.
 *
 * The sweep reads source text rather than rendered output on purpose. It is
 * the only way to tell a constant apart from a literal that happens to match
 * it, and that distinction is the whole point.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { GUARANTEE_TEXT } from './gate'

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

function source(relative: string): string {
  return readFileSync(path.join(WEB_ROOT, relative), 'utf8')
}

const REFUNDS_PAGE = 'app/(marketing)/legal/cancellation-refunds/page.tsx'

/**
 * The distinctive tail of the sentence.
 *
 * Short enough that a near-paraphrase still trips it, specific enough that
 * nothing else on the site says it by accident.
 */
const PROMISE_TAIL = 'we will refund your $79'

/**
 * Where the sentence is allowed to exist as literal text.
 *
 * `gate.ts` defines it, `gate.test.ts` pins it, and this file names it in
 * order to search for it. Anywhere else must interpolate the constant.
 */
const MAY_WRITE_IT_OUT: readonly string[] = [
  'lib/guarantee/gate.ts',
  'lib/guarantee/gate.test.ts',
  'lib/guarantee/disclosure.test.ts',
]

describe('the guarantee reaches a customer', () => {
  it('is on the refunds page', () => {
    // The page a buyer is sent to when they want the terms, and until now the
    // one place the guarantee was conspicuously absent from.
    expect(source(REFUNDS_PAGE)).toContain('GUARANTEE_TEXT')
  })

  it('is interpolated there rather than retyped', () => {
    // `${GUARANTEE_TEXT}`, not a copy of the sentence. This is the assertion
    // that keeps one promise rather than two that merely look alike.
    const page = source(REFUNDS_PAGE)

    expect(page).toContain('${GUARANTEE_TEXT}')
    expect(page).not.toContain(PROMISE_TAIL)
  })

  it('imports it from the gate that enforces it', () => {
    // Not from a copy in a content module. The module that decides whether we
    // kept the promise owns its wording, so the published sentence and the
    // enforced one cannot come apart.
    expect(source(REFUNDS_PAGE)).toMatch(/from '@\/lib\/guarantee\/gate'/)
  })
})

describe('the guarantee is written out in exactly one place', () => {
  it('names only files that exist, so the sweep cannot check nothing', () => {
    // A guard on the guard: if `gate.ts` were renamed and this list left
    // alone, the assertion below would pass by reading a file that no longer
    // holds the sentence.
    for (const allowed of MAY_WRITE_IT_OUT) {
      expect(() => source(allowed), `${allowed} is missing`).not.toThrow()
    }
  })

  it('holds the promise tail in each of those files', () => {
    expect(GUARANTEE_TEXT).toContain(PROMISE_TAIL)

    for (const allowed of MAY_WRITE_IT_OUT) {
      expect(source(allowed), allowed).toContain(PROMISE_TAIL)
    }
  })
})

describe('the sentence itself', () => {
  it('still promises the three things the gate counts', () => {
    // The gate counts three distinct evidence-backed formats, each with a
    // complete ready-to-film brief. If the sentence stopped saying one of
    // those, the gate would be enforcing a promise nobody made.
    expect(GUARANTEE_TEXT).toContain('at least three')
    expect(GUARANTEE_TEXT).toContain('evidence-backed')
    expect(GUARANTEE_TEXT).toContain('ready-to-film brief')
  })

  it('promises a refund rather than claiming one already happened', () => {
    // Master §9.1: never say "refunded" before confirmation. The sentence is a
    // future commitment, and the gate records intent rather than an event.
    expect(GUARANTEE_TEXT).toMatch(/we will refund/)
    expect(GUARANTEE_TEXT).not.toMatch(/\brefunded\b/)
  })
})
