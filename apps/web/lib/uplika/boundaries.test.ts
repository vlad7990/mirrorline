/**
 * The two boundaries, asserted against the import graph.
 *
 * `README.md` states them and the module headers repeat them, and neither is
 * worth anything on its own: a rule that lives in a comment is one `import`
 * away from being untrue, and the import that breaks it will look perfectly
 * reasonable to whoever writes it. "The hook score is right there, why not
 * surface it on the brief" is a sentence somebody will say.
 *
 * So the graph is walked.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, test } from 'vitest'

const LIB = join(__dirname, '..')

/** Every `.ts`/`.tsx` under a directory, tests included. */
function walk(directory: string): readonly string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry)
    if (statSync(path).isDirectory()) return walk(path)
    return /\.tsx?$/.test(entry) ? [path] : []
  })
}

function importsUplika(source: string): boolean {
  return /from\s+['"][^'"]*\/uplika\/|from\s+['"]\.\.?\/uplika\//.test(source)
}

/**
 * Directories that must never reach this module.
 *
 * Each is here for its own reason rather than as a blanket ban:
 *
 * - **guarantee** decides whether a report can be delivered and whether a
 *   refund is owed. A heuristic that cannot separate a good creator's hits
 *   from their misses (AUC 0.56) has no business in that decision.
 * - **compliance** decides whether a brief may ship. Same argument, and worse:
 *   a compliance verdict is a claim we would have to defend.
 * - **scripts** and **niche-scan** write the client's own words. `humanize`
 *   rewriting them after the fact would make the fact check a statement about
 *   text nobody ships, and would edit a voice that is not ours.
 */
const FORBIDDEN = ['guarantee', 'compliance', 'scripts', 'niche-scan'] as const

describe('the ported checks never reach a decision', () => {
  test('the sweep reads real files, so a pass means something', () => {
    // D55's theme-key typo, remembered: a sweep that reads nothing passes
    // exactly like a sweep that reads everything.
    const files = walk(LIB)

    expect(files.length).toBeGreaterThan(50)
    expect(files.some((file) => file.endsWith('guarantee/gate.ts'))).toBe(true)
  })

  for (const area of FORBIDDEN) {
    test(`nothing in lib/${area} imports lib/uplika`, () => {
      const offenders = walk(join(LIB, area)).filter((path) =>
        importsUplika(readFileSync(path, 'utf8')),
      )

      expect(
        offenders.map((path) => path.slice(LIB.length + 1)),
        `lib/${area} must not depend on a heuristic that cannot decide anything`,
      ).toEqual([])
    })
  }

  test('lib/uplika depends on nothing in this repository but itself', () => {
    // The other direction, and it matters as much. A port that reaches into
    // our domain types stops being a port and becomes a thing we maintain
    // against upstream, with no way to take their next commit.
    const offenders: string[] = []

    for (const path of walk(__dirname)) {
      const source = readFileSync(path, 'utf8')
      for (const match of source.matchAll(/from\s+['"](\.\.[^'"]*)['"]/g)) {
        offenders.push(`${path.slice(LIB.length + 1)} -> ${match[1]}`)
      }
    }

    expect(offenders).toEqual([])
  })

  test('no module here imports anything outside the standard library', () => {
    // No new runtime dependency, asserted rather than promised. `node:fs` and
    // `node:path` in this test file are the only exception, and they are a
    // test's own business.
    const offenders: string[] = []

    for (const path of walk(__dirname)) {
      if (path.endsWith('boundaries.test.ts')) continue
      const source = readFileSync(path, 'utf8')
      for (const match of source.matchAll(/from\s+['"]([^'".][^'"]*)['"]/g)) {
        const specifier = match[1] ?? ''
        if (specifier === 'vitest') continue
        offenders.push(`${path.slice(LIB.length + 1)} -> ${specifier}`)
      }
    }

    expect(offenders).toEqual([])
  })
})
