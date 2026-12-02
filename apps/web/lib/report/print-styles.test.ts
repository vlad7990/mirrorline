/**
 * The print rules a printed brief cannot do without, asserted against the
 * stylesheet.
 *
 * ============================================================================
 * Why a stylesheet is tested at all
 * ============================================================================
 *
 * Because the defect this guards was invisible from everywhere else.
 * `report-briefs.tsx` chose a native `<details>` over a JavaScript accordion
 * and wrote down the reason — *"A JavaScript accordion prints collapsed, which
 * would put a brief on paper with its shot list missing"* — and the rule that
 * would make the native one behave was never written. So the printed brief lost
 * the shot list, the creative direction, the restrictions and the evidence
 * links, while every unit test, every screen test and the build stayed green.
 *
 * `report-print.spec.ts` now opens print media in a browser and looks, which is
 * the real proof. This is the cheap one that runs on every commit: it fails if a
 * refactor drops a rule, and it names which rule — which a visual diff would
 * not.
 *
 * ============================================================================
 * It asserts presence, not cascade
 * ============================================================================
 *
 * Stated plainly so nobody mistakes what this covers. A regex over a stylesheet
 * cannot prove a rule *wins* — only that it is there. The browser assertion
 * proves the outcome, and `MINIMUM_PDF_BYTES` in that spec proves the document
 * is not empty. This file's job is to make a silent deletion loud.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

const CSS = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app/globals.css'),
  'utf8',
)

/** Everything inside `@media print { … }`, so a screen rule cannot satisfy a print test. */
function printBlock(source: string): string {
  const start = source.indexOf('@media print {')
  if (start === -1) return ''

  let depth = 0
  for (let index = source.indexOf('{', start); index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    if (source[index] === '}') {
      depth -= 1
      if (depth === 0) return source.slice(start, index + 1)
    }
  }

  return source.slice(start)
}

const PRINT = printBlock(CSS)

describe('the print block was found', () => {
  test('so an absence below means something', () => {
    // The guard against passing vacuously. An empty slice would fail every test
    // here for the wrong reason; a slice that ran past the closing brace could
    // silently contain the whole file.
    expect(PRINT.length).toBeGreaterThan(1_000)
    expect(PRINT).toContain('[data-print-hide]')
    expect(PRINT).not.toContain('@media (min-width: 48rem)')
  })
})

describe('a printed brief keeps its filming notes', () => {
  test('overrides the current engines’ ::details-content', () => {
    expect(PRINT).toMatch(/\[data-print-region\] details::details-content/)
    expect(PRINT).toMatch(/content-visibility:\s*visible/)
  })

  test('overrides the older engines’ display rule as well', () => {
    // Two mechanisms, two overrides. Covering one engine family would leave the
    // other printing a brief with its shot list missing, which is the defect.
    expect(PRINT).toMatch(/\[data-print-region\] details > :not\(summary\)/)
  })

  test('the summary stays a heading and stops being a control', () => {
    // A disclosure triangle on paper is an instruction the reader cannot
    // follow.
    expect(PRINT).toMatch(/\[data-print-region\] details > summary/)
    expect(PRINT).toMatch(/pointer-events:\s*none/)
  })
})

describe('the printed report keeps what makes it evidence', () => {
  test('the hrefs print beside their link text', () => {
    // D115 and non-negotiable 1: we hold the pointer, never the work. A printed
    // copy that dropped the addresses would keep every claim and lose all of
    // the evidence behind them.
    //
    // Anchored on the *document* rule rather than on `a[href^='http']::after`
    // alone. That looser pattern also matches the `.report-cover` override
    // further down, so it passed whether or not this rule existed at all —
    // which is how it stayed green while the selector changed underneath it.
    expect(PRINT).toMatch(
      /\[data-print-region\] a\[href\^='http'\]:not\(\[data-href-shown\]\)::after/,
    )
    expect(PRINT).toContain('attr(href)')
  })

  test('a link whose text is already its address does not print it twice (RQ-13)', () => {
    // The evidence rows render `<a href={url}>{url}</a>`. Without the
    // exclusion every source printed its address twice under the claim.
    expect(PRINT).toContain(':not([data-href-shown])')
  })

  test('long sections flow across pages instead of being pushed whole (RQ-06, RQ-12)', () => {
    // `break-inside: avoid` on `section` is what produced the near-empty
    // pages: the briefs section is pages tall, could never fit in the space
    // left, and moved as one block every time. Atomic rows still hold.
    expect(PRINT).toMatch(/\[data-print-region\] section,[\s\S]*?break-inside:\s*auto/)
    // Atomic rows hold, *except* anything marked as flowing. A filming brief
    // is an `<li>` and is about a page tall, so an unqualified `li` rule made
    // every brief unbreakable — which is what produced the near-empty pages in
    // the second PDF, after the `section` rule had already been fixed.
    expect(PRINT).toMatch(
      /\[data-print-region\] li:not\(\[data-print-flow\]\),[\s\S]*?break-inside:\s*avoid/,
    )
    expect(PRINT).toMatch(/\[data-print-region\] li\[data-print-flow\][\s\S]*?break-inside:\s*auto/)
    // A heading group travels with its content, or "Scope" strands alone.
    expect(PRINT).toMatch(/\[data-print-region\] header[\s\S]*?break-after:\s*avoid/)
    expect(PRINT).toMatch(/orphans:\s*2/)
    expect(PRINT).toMatch(/widows:\s*2/)
  })

  test('form controls are not printed, and their value is (RQ-14)', () => {
    // The week plan's day `<select>` printed as a bevelled dropdown with a
    // disclosure arrow — a screenshot of software, not a document.
    expect(PRINT).toMatch(/\[data-print-region\] select,[\s\S]*?display:\s*none\s*!important/)
    expect(PRINT).toMatch(/\[data-print-only\][\s\S]*?display:\s*inline\s*!important/)
  })

  test('the cover prints its background, which nothing else does', () => {
    // Browsers drop backgrounds when printing, for good reasons about toner.
    // The ink cover is the one deliberate exception; without it page one is a
    // blank sheet with a wordmark on it.
    expect(PRINT).toMatch(/\.report-cover\b[\s\S]*?print-color-adjust:\s*exact/)
  })

  test('controls are not printed', () => {
    expect(PRINT).toMatch(/\[data-print-hide\][\s\S]*?display:\s*none\s*!important/)
  })
})
