/**
 * The asset route, exercised end to end — **integrated enforcement**, not policy.
 *
 * ============================================================================
 * Why this file exists alongside `content-class.test.ts` and `asset-file.test.ts`
 * ============================================================================
 *
 * Those two are **isolated policy tests**: they prove the predicates are
 * right. This one proves the route *calls* them, which is a different claim
 * and the one that was false. The gap this fixes was never a broken
 * predicate — `isServableAssetName` was always correct — it was a route that
 * authenticated the caller and then never asked whether the asset was theirs.
 *
 * A passing `content-class.test.ts` says VT-05's rules are implemented. Only a
 * file like this one says a boundary enforces them.
 *
 * **Real filesystem, mocked identity.** The directory, the bytes and the path
 * resolution are real, because the bug lived in path resolution and a mocked
 * `stat` would have hidden it. Identity is mocked, because a real Supabase
 * session needs a database and this suite must stay hermetic.
 */

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const MINE = '00000000-0000-4000-8000-000000000001'
const THEIRS = '00000000-0000-4000-8000-000000000002'
/** The shape `promptRef()` and the beat slug really produce. */
const ASSET = 'prompt_6b9f0a2c1d8e4f03-hook.mp4'

/** Swapped per test; the mocks below read these. */
let enabled = true
let signedInUserId: string | null = 'user-1'
let ownedWorkspaceId: string | null = MINE
let outputDirectory = ''

vi.mock('@/lib/generation/flag', () => ({
  isGenerationEnabled: () => enabled,
}))

vi.mock('@/lib/supabase/server-client', () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: signedInUserId === null ? null : { id: signedInUserId } },
      }),
    },
  }),
}))

vi.mock('@/lib/workspace/current-workspace', () => ({
  getOwnedWorkspace: async () =>
    ownedWorkspaceId === null ? null : { id: ownedWorkspaceId, name: 'Test workspace' },
}))

const { GET } = await import('./route')

async function seedAsset(workspaceId: string, name: string): Promise<void> {
  const directory = path.join(outputDirectory, workspaceId)
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, name), new Uint8Array([0, 1, 2, 3]))
}

function request(file: string): Promise<Response> {
  return GET(new Request(`http://localhost/api/generation/asset/${file}`), {
    params: Promise.resolve({ file }),
  }) as unknown as Promise<Response>
}

beforeEach(async () => {
  enabled = true
  signedInUserId = 'user-1'
  ownedWorkspaceId = MINE
  outputDirectory = await mkdtemp(path.join(os.tmpdir(), 'mirrorline-asset-route-'))
  process.env.GENERATION_OUTPUT_DIR = outputDirectory
})

afterEach(async () => {
  delete process.env.GENERATION_OUTPUT_DIR
  await rm(outputDirectory, { recursive: true, force: true })
})

describe('1 — an unauthenticated request is denied', () => {
  test('a signed-out caller gets 401 and no bytes', async () => {
    await seedAsset(MINE, ASSET)
    signedInUserId = null

    const response = await request(ASSET)

    expect(response.status).toBe(401)
  })
})

describe('2 — an authorised member can read their own asset', () => {
  test('serves the bytes to the workspace that owns them', async () => {
    await seedAsset(MINE, ASSET)

    const response = await request(ASSET)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('video/mp4')
  })
})

describe('3 — a member of another workspace cannot read it', () => {
  test('the same name in another workspace is a 404, not a 403', async () => {
    // Arrange: the bytes exist, and they belong to THEIRS.
    await seedAsset(THEIRS, ASSET)
    ownedWorkspaceId = MINE

    // Act: a member of MINE asks for the name, which they know.
    const response = await request(ASSET)

    // Assert: indistinguishable from a file that was never written. A 403
    // would confirm the asset exists, which is itself a disclosure.
    expect(response.status).toBe(404)
  })

  test('and the owner can still read it, so the 404 is authorisation not breakage', async () => {
    await seedAsset(THEIRS, ASSET)
    ownedWorkspaceId = THEIRS

    expect((await request(ASSET)).status).toBe(200)
  })
})

describe('4 — a forged workspace identifier cannot authorise access', () => {
  test('nothing in the request names a workspace, so there is nothing to forge', async () => {
    await seedAsset(THEIRS, ASSET)
    ownedWorkspaceId = MINE

    // Every shape an attacker would reach for. The route reads none of them:
    // the workspace comes from the session, server-side.
    const forged = await GET(
      new Request(`http://localhost/api/generation/asset/${ASSET}?workspaceId=${THEIRS}`, {
        headers: { 'x-workspace-id': THEIRS, 'x-workspace': THEIRS },
      }),
      { params: Promise.resolve({ file: ASSET }) },
    )

    expect((forged as unknown as Response).status).toBe(404)
  })
})

describe('5 — unknown ownership fails closed', () => {
  test('a signed-in user with no resolvable workspace gets nothing', async () => {
    await seedAsset(MINE, ASSET)
    ownedWorkspaceId = null

    expect((await request(ASSET)).status).toBe(404)
  })
})

describe('6 — invalid names and traversal are denied', () => {
  test.each([
    ['a traversal', '..%2F..%2Fetc%2Fpasswd'],
    ['a dotfile', '.env'],
    ['a bare traversal', '..'],
    ['an unknown extension', 'prompt_6b9f0a2c1d8e4f03-hook.sh'],
    ['an empty name', ''],
  ])('refuses %s', async (_label, name) => {
    await seedAsset(MINE, ASSET)

    const response = await request(name)

    expect(response.status).toBe(404)
  })

  test('a traversal cannot escape the workspace directory even when the target exists', async () => {
    // The file exists one level up, where legacy assets used to live.
    await mkdir(outputDirectory, { recursive: true })
    await writeFile(path.join(outputDirectory, ASSET), new Uint8Array([9]))

    const response = await request(`..%2F${ASSET}`)

    expect(response.status).toBe(404)
  })
})

describe('7 — losing membership removes access', () => {
  test('the same caller is served, then refused once the workspace no longer resolves', async () => {
    await seedAsset(MINE, ASSET)

    expect((await request(ASSET)).status).toBe(200)

    // Membership removed: the resolver stops returning a workspace.
    ownedWorkspaceId = null

    expect((await request(ASSET)).status).toBe(404)
  })

  test('being moved to another workspace does not carry the old asset along', async () => {
    await seedAsset(MINE, ASSET)
    ownedWorkspaceId = THEIRS

    expect((await request(ASSET)).status).toBe(404)
  })
})

describe('8 — preview-only lineage cannot be bypassed through this route', () => {
  test('a legacy un-owned asset at the directory root is unreachable', async () => {
    // Written before the namespace existed, so no workspace can prove it is
    // theirs. Unreachable is the correct answer, not "serve it to anyone".
    await mkdir(outputDirectory, { recursive: true })
    await writeFile(path.join(outputDirectory, ASSET), new Uint8Array([9]))

    expect((await request(ASSET)).status).toBe(404)
  })

  test('the route serves the studio preview only, which is all preview_only allows', async () => {
    // The route hard-codes the studio-preview destination and the most
    // restrictive class. This asserts the pairing it relies on is the one
    // `content-class.ts` permits — if that table ever changed, this breaks.
    const { checkDestination } = await import('@/lib/generation/content-class')

    expect(checkDestination('preview_only', 'studio-preview').allowed).toBe(true)
    expect(checkDestination('preview_only', 'client-delivery').allowed).toBe(false)
    expect(checkDestination('preview_only', 'client-account').allowed).toBe(false)
  })
})

describe('9 — the feature flag still behaves as before', () => {
  test('a disabled deployment 404s before authentication is even considered', async () => {
    await seedAsset(MINE, ASSET)
    enabled = false
    signedInUserId = null

    const response = await request(ASSET)

    // 404 rather than 401: a deployment that has not turned generation on
    // should not admit the route exists.
    expect(response.status).toBe(404)
  })

  test('the flag is an extra guard, not the authorisation — both are enforced', async () => {
    await seedAsset(THEIRS, ASSET)
    enabled = true
    ownedWorkspaceId = MINE

    expect((await request(ASSET)).status).toBe(404)
  })
})

describe('10 — credential protections are untouched by this route', () => {
  test('the route module never reads the provider key', async () => {
    const { readFile } = await import('node:fs/promises')
    const source = await readFile(path.join(import.meta.dirname, 'route.ts'), 'utf8')

    expect(source).not.toContain('XAI_API_KEY')
  })
})
