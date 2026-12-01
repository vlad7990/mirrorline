/**
 * Where the refund guarantee may appear, swept rather than reviewed.
 *
 * ============================================================================
 * Why a sweep and not a code review
 * ============================================================================
 *
 * The guarantee is approved wording and the gate that enforces it runs on
 * every report. Publishing the sentence is a **separate act**, held until the
 * commercial release is authorised, and the hold is one boolean at one call
 * site (`guaranteeReleased`). One boolean is easy to flip and easier to flip
 * by accident — a new surface rendering `GUARANTEE_TEXT` because it looked
 * like the right constant to reach for would be a live refund promise nobody
 * decided to make.
 *
 * `banned-phrases.test.ts` exists for the same reason and states it better:
 * *"A review catches what a reviewer looks at. This looks at everything, every
 * run."* This is the narrow version of that sweep, for one sentence.
 *
 * ============================================================================
 * What is allowed where
 * ============================================================================
 *
 * | Surface | May state the promise |
 * |---|---|
 * | Public marketing (`app/(marketing)`) and the auth pages | **no** |
 * | The studio report, by default | **no** — `commercially-held` |
 * | The studio report with `guaranteeReleased: true` | yes |
 * | Local development, a labelled fixture, internal review, an authorised preview | yes, by passing that flag |
 *
 * The gate module, the view model and the report renderer all hold the string:
 * the gate defines it, the view model carries it into a component the release
 * flag decides about, and the renderer draws that component only when it is
 * `rendered`. None of the three is a surface.
 *
 * **Comments are stripped before matching**, exactly as the banned-phrases
 * sweep does, because this codebase is full of comments explaining why the
 * promise is held — and a test that could not tell those from a claim would
 * push the explanations out of the code.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

import { GUARANTEE_TEXT } from './gate'

import { stripComments } from '../copy/banned-phrases'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')

/**
 * Everything a visitor can reach without signing in.
 *
 * `apps/web/app/app` is deliberately absent: the studio sits behind the
 * middleware matcher, an owner-membership check and RLS, and the report there
 * is governed by the release flag rather than by this sweep.
 */
const PUBLIC_ROOTS = ['apps/web/app/(marketing)', 'apps/web/app/(auth)']

const EXTENSIONS = new Set(['.ts', '.tsx'])

/**
 * The clause that makes the sentence a promise.
 *
 * Matched instead of the whole string so a paraphrase is caught too: the
 * refund obligation is the commitment, and "refund your $79" attached to any
 * wording is the thing being held.
 */
const PROMISE_FRAGMENT = 'refund your $79'

function filesUnder(root: string): readonly string[] {
  const absolute = path.join(REPO_ROOT, root)

  let entries: readonly string[]
  try {
    entries = readdirSync(absolute)
  } catch {
    // A root that does not exist is a finding for the first test below rather
    // than a crash here: a renamed route group must fail loudly instead of
    // turning every assertion into a tautology over an empty list.
    return []
  }

  return entries.flatMap((entry) => {
    const full = path.join(absolute, entry)
    if (statSync(full).isDirectory()) return filesUnder(path.join(root, entry))
    return EXTENSIONS.has(path.extname(entry)) ? [path.join(root, entry)] : []
  })
}

const PUBLIC_FILES = PUBLIC_ROOTS.flatMap((root) => filesUnder(root))

function sourceOf(file: string): string {
  return stripComments(readFileSync(path.join(REPO_ROOT, file), 'utf8'))
}

describe('the guarantee is not published on a public surface', () => {
  test('the sweep found files to sweep', () => {
    expect(PUBLIC_FILES.length).toBeGreaterThan(10)
  })

  test('no public page states the promise', () => {
    const offenders = PUBLIC_FILES.filter((file) => sourceOf(file).includes(PROMISE_FRAGMENT))

    expect(offenders).toEqual([])
  })

  test('no public page imports the canonical constant', () => {
    // Reaching for `GUARANTEE_TEXT` on a marketing page is the honest mistake
    // this catches: the constant is the right one to use *once released*, and
    // nothing about the import says it is held.
    const offenders = PUBLIC_FILES.filter((file) => {
      const source = sourceOf(file)
      return source.includes('GUARANTEE_TEXT') || source.includes('guarantee/gate')
    })

    expect(offenders).toEqual([])
  })

  test('the canonical constant still carries the promise', () => {
    // The sweep above would also pass if somebody "fixed" the exposure by
    // softening the constant. That is the wrong fix, and this is the line that
    // says so: `gate.test.ts` asserts the exact sentence, and this asserts the
    // fragment being swept for is really in it.
    expect(GUARANTEE_TEXT).toContain(PROMISE_FRAGMENT)
  })
})
