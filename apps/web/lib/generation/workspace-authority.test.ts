/**
 * The write boundary, exercised — **integrated enforcement**, not policy.
 *
 * ============================================================================
 * What was missing, and why a policy test would not have found it
 * ============================================================================
 *
 * `route.test.ts` already proves the **read** boundary: nineteen cases, a real
 * filesystem, a mocked session, and one of them is literally "a forged
 * workspace identifier cannot authorise access". The GEN checkpoint recorded
 * the other half as still open:
 *
 * > A future caller constructing a request with someone else's workspace id
 * > would write into their directory and **no test would fail**.
 *
 * That sentence is the specification for this file. So it tests three things
 * that a test of `authoriseWorkspace` alone would not:
 *
 * 1. **Minting**, case by case — authorised, refused, removed, malformed,
 *    thrown, and answered with something that is not `true`.
 * 2. **The writer**, against a real temp directory and a real `mkdir`, through
 *    the adapter's *default* `saveBytes` rather than the injected one. The
 *    injected seam is what every other adapter test uses, and it is exactly
 *    the thing that cannot fail this way.
 * 3. **The minters**, over the source tree. A rule that only `owned-authority`
 *    may mint from a session is a comment until something counts the call
 *    sites — the discipline `server-only.test.ts` applies to the key boundary.
 */

import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import {
  FIXTURE_WORKSPACE_ID,
  fixtureAuthority,
  OTHER_FIXTURE_WORKSPACE_ID,
} from './authority-fixtures'
import { GENERATION_POLICY_VERSION } from './operations/policy'
import { createXaiAdapter } from './providers/xai'
import { runGeneration } from './run'
import type { BrandKit, GenerationRequest } from './types'
import {
  authoriseWorkspace,
  isWorkspaceAuthority,
  isWorkspaceSegment,
  type WorkspaceAuthority,
  workspaceIdOf,
} from './workspace-authority'

/** Swapped per test; the mock below reads it. */
let ownedWorkspaceId: string | null = FIXTURE_WORKSPACE_ID

vi.mock('@/lib/workspace/current-workspace', () => ({
  getOwnedWorkspace: async () =>
    ownedWorkspaceId === null
      ? null
      : { id: ownedWorkspaceId, name: 'Test workspace', niche: null, timezone: null },
}))

const { ownedWorkspaceAuthority } = await import('./owned-authority')

const FIXED_NOW = new Date('2026-12-01T19:00:00.000Z')

// ===========================================================================
// 1 — minting
// ===========================================================================

describe('1 — an authorised workspace', () => {
  test('a check that says yes yields an authority for the id it checked', async () => {
    const asked: string[] = []

    const authority = await authoriseWorkspace(
      FIXTURE_WORKSPACE_ID,
      (id) => {
        asked.push(id)
        return true
      },
      FIXED_NOW,
    )

    expect(authority).not.toBeNull()
    expect(workspaceIdOf(authority as WorkspaceAuthority)).toBe(FIXTURE_WORKSPACE_ID)
    expect(authority?.verifiedAt).toBe('2026-12-01T19:00:00.000Z')
    // The id handed to the check is the id that comes back. A mint that
    // authorised one workspace and returned another would be the whole bug
    // wearing a passing test.
    expect(asked).toEqual([FIXTURE_WORKSPACE_ID])
  })

  test('is frozen, so the id cannot be swapped after the check', async () => {
    const authority = await fixtureAuthority(FIXTURE_WORKSPACE_ID)

    // Not a theoretical attack: a mutable authority would let a caller pass the
    // check for its own workspace and then point the result at another, which
    // is the same hole in a different place.
    expect(Object.isFrozen(authority)).toBe(true)
    expect(workspaceIdOf(authority)).toBe(FIXTURE_WORKSPACE_ID)
  })
})

describe('2 — an unauthorised workspace', () => {
  test('a check that says no mints nothing', async () => {
    const authority = await authoriseWorkspace(OTHER_FIXTURE_WORKSPACE_ID, () => false)

    expect(authority).toBeNull()
  })

  test('a cross-workspace claim is refused even when the asker owns another', async () => {
    // The shape a worker will have: an id arrives from somewhere, and the only
    // workspace the actor may act in is their own. The predicate is the real
    // check — equality against the one the session resolved.
    const mine = FIXTURE_WORKSPACE_ID
    const theirs = OTHER_FIXTURE_WORKSPACE_ID

    const ok = await authoriseWorkspace(mine, (id) => id === mine)
    const refused = await authoriseWorkspace(theirs, (id) => id === mine)

    expect(ok).not.toBeNull()
    expect(refused).toBeNull()
  })
})

describe('3 — a forged workspace identity', () => {
  test('an object cast into the type is refused at the boundary', () => {
    const forged = {
      workspaceId: OTHER_FIXTURE_WORKSPACE_ID,
      verifiedAt: FIXED_NOW.toISOString(),
    } as unknown as WorkspaceAuthority

    // The cast compiles. That is the point of checking at runtime: the brand is
    // a symbol this module never exports, so the forgery is detectable rather
    // than merely discouraged.
    expect(() => workspaceIdOf(forged)).toThrow('not an authorised workspace')
    expect(isWorkspaceAuthority(forged)).toBe(false)
  })

  test.each([
    ['null', null],
    ['undefined', undefined],
    ['a string that looks like an id', FIXTURE_WORKSPACE_ID],
    ['an empty object', {}],
    [
      'an authority-shaped object carrying a brand of its own',
      { workspaceId: FIXTURE_WORKSPACE_ID, authorised: true },
    ],
  ])('refuses %s', (_label, value) => {
    expect(isWorkspaceAuthority(value)).toBe(false)
    expect(() => workspaceIdOf(value as WorkspaceAuthority)).toThrow('not an authorised workspace')
  })
})

describe('4 — missing authorisation', () => {
  test('no resolvable workspace means no authority, and not an exception', async () => {
    ownedWorkspaceId = null

    await expect(ownedWorkspaceAuthority(FIXED_NOW)).resolves.toBeNull()
  })

  test('a resolvable workspace is authorised, and carries that id', async () => {
    ownedWorkspaceId = FIXTURE_WORKSPACE_ID

    const authority = await ownedWorkspaceAuthority(FIXED_NOW)

    expect(authority).not.toBeNull()
    expect(workspaceIdOf(authority as WorkspaceAuthority)).toBe(FIXTURE_WORKSPACE_ID)
  })

  test.each([
    ['empty', ''],
    ['a traversal', '..'],
    ['a nested traversal', '../..'],
    ['a separator', 'a/b'],
    ['an absolute path', '/etc'],
    ['a plausible non-UUID', 'ws-1'],
    ['a UUID with a traversal glued on', `${FIXTURE_WORKSPACE_ID}/..`],
    ['a UUID with trailing text', `${FIXTURE_WORKSPACE_ID}x`],
  ])('a malformed id (%s) is refused before the check is even run', async (_label, candidate) => {
    let checked = false

    const authority = await authoriseWorkspace(candidate, () => {
      checked = true
      return true
    })

    expect(authority).toBeNull()
    // Shape first. A malformed id must never reach a query or a path, so the
    // predicate is not consulted at all — which is also what stops a check
    // from being handed `'../..'` and asked whether it is a member of it.
    expect(checked).toBe(false)
    expect(isWorkspaceSegment(candidate)).toBe(false)
  })
})

describe('5 — a membership that was removed', () => {
  test('the same id authorises, then stops authorising', async () => {
    let member = true
    const check = () => member

    const before = await authoriseWorkspace(FIXTURE_WORKSPACE_ID, check)
    member = false
    const after = await authoriseWorkspace(FIXTURE_WORKSPACE_ID, check)

    expect(before).not.toBeNull()
    expect(after).toBeNull()
  })

  test('an authority minted earlier is **not** invalidated, and that is a known limit', async () => {
    let member = true
    const authority = await authoriseWorkspace(FIXTURE_WORKSPACE_ID, () => member)
    member = false

    // Written as a test rather than left as prose, because it is the honest
    // boundary of what this mechanism provides: the authority is a proof the
    // check *happened*, not a live subscription to its answer. A membership
    // revoked mid-request is not detected. `verifiedAt` is what makes the
    // window visible, and durable per-asset provenance plus storage RLS is
    // what would close it.
    expect(workspaceIdOf(authority as WorkspaceAuthority)).toBe(FIXTURE_WORKSPACE_ID)
    expect(authority?.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })
})

describe('6 — fail-closed behaviour', () => {
  test('a check that throws authorises nothing', async () => {
    const thrown = await authoriseWorkspace(FIXTURE_WORKSPACE_ID, () => {
      throw new Error('the membership query failed')
    })

    expect(thrown).toBeNull()
  })

  test('a check that rejects authorises nothing', async () => {
    const rejected = await authoriseWorkspace(FIXTURE_WORKSPACE_ID, () =>
      Promise.reject(new Error('socket hang up')),
    )

    expect(rejected).toBeNull()
  })

  test.each([
    ['a truthy string', 'yes'],
    ['a truthy number', 1],
    ['an object', {}],
    ['undefined', undefined],
    ['null', null],
  ])('a check answering with %s is a refusal, not a pass', async (_label, answer) => {
    // `=== true` rather than truthiness. A membership helper that returns a row
    // on success would otherwise authorise every workspace it was asked about.
    const authority = await authoriseWorkspace(
      FIXTURE_WORKSPACE_ID,
      () => answer as unknown as boolean,
    )

    expect(authority).toBeNull()
  })
})

// ===========================================================================
// 7 — the writer, against a real directory
// ===========================================================================

const BRAND: BrandKit = { brandName: null, look: null, captionStyle: null, avoid: [] }
const KEY = 'xai-test-key'

function jsonResponse(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    arrayBuffer: async () => new ArrayBuffer(0),
  } as unknown as Response
}

function bytesResponse(): Response {
  return {
    ok: true,
    status: 200,
    json: async () => null,
    arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
  } as unknown as Response
}

/**
 * The scripted clip flow, copied from `xai.test.ts`'s `ok` routes.
 *
 * **No `saveBytes`**, which is the whole reason this harness exists separately:
 * every other adapter test injects the sink, so the default — the function that
 * actually decides which directory a client's bytes land in — is the one path
 * nothing covered.
 */
function writingAdapter() {
  const routes = [
    { match: '/videos/generations', responses: [jsonResponse({ request_id: 'req-1' })] },
    {
      match: '/videos/req-1',
      responses: [
        jsonResponse({
          status: 'done',
          video: { url: 'https://example.test/clip.mp4', duration: 4 },
        }),
      ],
    },
    { match: 'example.test/clip.mp4', responses: [bytesResponse()] },
  ]

  const cursors = new Map<string, number>()
  let clock = 0

  return createXaiAdapter({
    fetchImpl: (async (input: string | URL | Request) => {
      const url = String(input)
      const route = routes.find((candidate) => url.includes(candidate.match))
      if (!route) throw new Error(`no scripted response for ${url}`)

      const index = cursors.get(route.match) ?? 0
      cursors.set(route.match, index + 1)
      return route.responses[Math.min(index, route.responses.length - 1)] as Response
    }) as unknown as typeof fetch,
    sleep: async (ms) => {
      clock += ms
    },
    now: () => new Date(clock),
    env: { XAI_API_KEY: KEY },
  })
}

function clipFor(workspace: WorkspaceAuthority): GenerationRequest {
  return {
    workspace,
    idempotencyKey: 'authority-fixture-key',
    generationPolicy: GENERATION_POLICY_VERSION,
    beat: { ideaTitle: 'Morning bake', label: 'Hook' },
    prompt: 'A worn tennis ball on wet grass, shallow depth of field',
    brand: BRAND,
    kind: 'clip',
    aspectRatio: '9:16',
    seconds: 4,
    resolution: '720p',
    contentClass: 'preview_only',
    maxSpendUsd: 1,
  }
}

let outputDirectory = ''

beforeEach(async () => {
  ownedWorkspaceId = FIXTURE_WORKSPACE_ID
  outputDirectory = await mkdtemp(path.join(os.tmpdir(), 'mirrorline-gen-authority-'))
  process.env.GENERATION_OUTPUT_DIR = outputDirectory
})

afterEach(async () => {
  delete process.env.GENERATION_OUTPUT_DIR
  await rm(outputDirectory, { recursive: true, force: true })
})

describe('7 — authorised asset creation', () => {
  test('writes the bytes into the authorised workspace’s own directory', async () => {
    const workspace = await fixtureAuthority(FIXTURE_WORKSPACE_ID)

    const outcome = await writingAdapter().generate(clipFor(workspace))
    if (outcome.status !== 'ok') throw new Error(`expected ok, got ${outcome.status}`)

    // The location is under the workspace directory, and the file is really
    // there — a real `mkdir` and a real `writeFile`, because the bug class this
    // guards against lives in path resolution.
    expect(path.dirname(outcome.asset.location)).toBe(
      path.join(outputDirectory, FIXTURE_WORKSPACE_ID),
    )
    expect(path.basename(outcome.asset.location)).toBe(`${outcome.asset.promptRef}-hook.mp4`)
    expect((await stat(outcome.asset.location)).size).toBe(3)
    expect(await readdir(outputDirectory)).toEqual([FIXTURE_WORKSPACE_ID])
  })
})

describe('8 — unauthorised cross-workspace asset creation', () => {
  test('a forged workspace writes nothing, anywhere', async () => {
    const forged = {
      workspaceId: OTHER_FIXTURE_WORKSPACE_ID,
      verifiedAt: FIXED_NOW.toISOString(),
    } as unknown as WorkspaceAuthority

    const outcome = await writingAdapter().generate(clipFor(forged))

    // `failed`, because the adapter's contract is to signal with a return value
    // — and the money question is the one that matters: the provider call
    // happened, the bytes came back, and they were **not written**. There is no
    // directory for the workspace named in the forgery, and none for any other.
    expect(outcome.status).toBe('failed')
    expect(await readdir(outputDirectory)).toEqual([])
  })

  test('the authorised and the forged request differ only in that proof', async () => {
    // Same prompt, same beat, same everything else. The only difference is
    // whether the workspace came from a check — which is the property under
    // test, stated as a diff.
    const authorised = await fixtureAuthority(OTHER_FIXTURE_WORKSPACE_ID)
    const forged = { workspaceId: OTHER_FIXTURE_WORKSPACE_ID } as unknown as WorkspaceAuthority

    const good = await writingAdapter().generate(clipFor(authorised))
    expect(good.status).toBe('ok')
    expect(await readdir(outputDirectory)).toEqual([OTHER_FIXTURE_WORKSPACE_ID])

    const bad = await writingAdapter().generate(clipFor(forged))
    expect(bad.status).toBe('failed')
    // Nothing new appeared, and nothing was added to the directory that does
    // exist — a forged write must not land beside an authorised one.
    expect(await readdir(outputDirectory)).toEqual([OTHER_FIXTURE_WORKSPACE_ID])
    expect(await readdir(path.join(outputDirectory, OTHER_FIXTURE_WORKSPACE_ID))).toHaveLength(1)
  })
})

describe('9 — the run refuses before it spends or logs', () => {
  test('a forged request never reaches the provider and never writes a ledger row', async () => {
    const inserts: unknown[] = []
    const client = {
      from: () => ({
        insert: async (row: unknown) => {
          inserts.push(row)
          return { error: null }
        },
        select: () => ({
          eq: () => ({ eq: () => ({ gte: async () => ({ data: [], error: null }) }) }),
        }),
      }),
    } as unknown as SupabaseClient

    let called = false
    const adapter = {
      name: 'never',
      models: { clip: 'm', image: 'm' },
      hasKey: () => true,
      projectUsd: () => 0.12,
      generate: async () => {
        called = true
        throw new Error('the adapter must not be reached')
      },
    }

    const forged = { workspaceId: OTHER_FIXTURE_WORKSPACE_ID } as unknown as WorkspaceAuthority

    await expect(
      runGeneration(client, clipFor(forged), {
        choice: { adapter, isSample: false },
        now: FIXED_NOW,
      }),
    ).rejects.toThrow('not an authorised workspace')

    // Both halves. Not reaching the provider is the money; not writing the row
    // is the ledger the cap reads — a cost attributed to a workspace that did
    // not incur it is worse than no record at all.
    expect(called).toBe(false)
    expect(inserts).toEqual([])
  })
})

// ===========================================================================
// 10 — who may mint, counted over the source tree
// ===========================================================================

const WEB_ROOT = fileURLToPath(new URL('../../', import.meta.url))

/** Every TypeScript source file under `apps/web`, tests excluded. */
async function sourceFiles(): Promise<readonly string[]> {
  const found: string[] = []

  async function walk(directory: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue

      const full = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        await walk(full)
        continue
      }

      if (!/\.tsx?$/.test(entry.name)) continue
      if (/\.test\.tsx?$/.test(entry.name)) continue

      found.push(path.relative(WEB_ROOT, full))
    }
  }

  await walk(WEB_ROOT)
  return found
}

const FIXTURES_FILE = path.join('lib', 'generation', 'authority-fixtures.ts')
const OWNED_FILE = path.join('lib', 'generation', 'owned-authority.ts')

/**
 * An import of the minting function, rather than a mention of its name.
 *
 * The first version of this test matched the bare string `authoriseWorkspace(`
 * and failed on `types.ts`, which names it in a doc comment explaining where a
 * caller obtains an authority. Worth recording: the looser rule produced a
 * false positive on the first run, and a rule that cries wolf is a rule
 * somebody widens. Importing the symbol is the thing that makes a file able to
 * mint, so that is what gets counted.
 */
const IMPORTS_MINTER = /import\s*\{[^}]*\bauthoriseWorkspace\b[^}]*\}\s*from\s*['"][^'"]*workspace-authority['"]/

describe('10 — the only minters, asserted rather than agreed', () => {
  test('exactly two non-test files can mint an authority', async () => {
    const callers: string[] = []

    for (const file of await sourceFiles()) {
      const source = await readFile(path.join(WEB_ROOT, file), 'utf8')
      if (IMPORTS_MINTER.test(source)) callers.push(file)
    }

    // `owned-authority.ts` derives the id from the session through RLS;
    // `authority-fixtures.ts` is the test fixture, and the next test asserts
    // nothing but a test imports it. A third name appearing here is a review
    // conversation rather than a failure to paper over: minting from anything
    // other than a trusted source is the hole this module exists to close.
    expect(callers.sort()).toEqual([FIXTURES_FILE, OWNED_FILE].sort())
  })

  test('no non-test file imports the fixtures', async () => {
    const importers: string[] = []

    for (const file of await sourceFiles()) {
      if (file === FIXTURES_FILE) continue

      const source = await readFile(path.join(WEB_ROOT, file), 'utf8')
      if (source.includes('authority-fixtures')) importers.push(file)
    }

    // `fixtureAuthority` authorises any well-formed id, so a production import
    // of it would hand back the forgery this module exists to prevent.
    expect(importers).toEqual([])
  })
})
