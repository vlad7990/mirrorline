/**
 * A name is either one we produced, or it is not served.
 *
 * The interesting cases are all refusals, which is the shape of every test
 * worth writing about a path. An allow-list is only as good as the things it
 * turns away, and the things it turns away are invisible in the implementation
 * — `SERVABLE_NAME.test(value)` looks equally correct whether it admits a
 * traversal or not.
 */

import os from 'node:os'
import path from 'node:path'

import { describe, expect, test } from 'vitest'

import {
  assetContentType,
  generatedAssetPath,
  generatedAssetUrl,
  generationOutputDirectory,
  generationWorkspaceDirectory,
  isServableAssetName,
  isWorkspaceSegment,
  servableAssetName,
} from './asset-file'
import {
  FIXTURE_WORKSPACE_ID,
  fixtureAuthority,
  OTHER_FIXTURE_WORKSPACE_ID,
} from './authority-fixtures'
import type { WorkspaceAuthority } from './workspace-authority'

/** The shape the two builders really produce, as a constant to vary from. */
const GOOD_CLIP = 'prompt_6b9f0a2c1d8e4f03-hook.mp4'
const GOOD_IMAGE = 'prompt_6b9f0a2c1d8e4f03-call-to-action.jpg'

const ELSEWHERE = { GENERATION_OUTPUT_DIR: '/var/tmp/generated' }

describe('where the bytes are written', () => {
  test('is the configured directory when there is one', () => {
    expect(generationOutputDirectory(ELSEWHERE)).toBe('/var/tmp/generated')
  })

  test('falls back to a temp directory, never into the repository', () => {
    const fallback = generationOutputDirectory({})

    // The reason, in one assertion: generated media in a working tree gets
    // committed once and explained forever.
    expect(fallback).toBe(path.join(os.tmpdir(), 'mirrorline-ai'))
  })
})

describe('the names this product produces', () => {
  test.each([GOOD_CLIP, GOOD_IMAGE])('accepts %s', (name) => {
    expect(isServableAssetName(name)).toBe(true)
  })

  test.each([
    ['a traversal', '../../../etc/passwd'],
    ['a traversal that ends in a real extension', '../prompt_6b9f0a2c1d8e4f03-hook.mp4'],
    ['a separator anywhere in it', 'sub/prompt_6b9f0a2c1d8e4f03-hook.mp4'],
    ['a reference that is not sixteen hex digits', 'prompt_6b9f-hook.mp4'],
    ['a reference that is not hex at all', 'prompt_nothexnothexnot-hook.mp4'],
    ['an uppercase reference, which promptRef never emits', 'prompt_6B9F0A2C1D8E4F03-hook.mp4'],
    ['an extension we do not write', 'prompt_6b9f0a2c1d8e4f03-hook.webm'],
    ['no beat at all', 'prompt_6b9f0a2c1d8e4f03.mp4'],
    ['an absolute path', '/etc/passwd'],
    ['nothing', ''],
  ])('refuses %s', (_label, name) => {
    expect(isServableAssetName(name)).toBe(false)
  })
})

describe('reading a name out of a location', () => {
  test('takes the basename of a real path', () => {
    expect(servableAssetName(`/var/tmp/generated/${GOOD_CLIP}`)).toBe(GOOD_CLIP)
  })

  test('refuses the sample adapter’s URI, because there are no bytes behind it', () => {
    // Not an error and not a placeholder. The screen renders the asset with no
    // preview and the words "Sample data", which is the honest pair.
    expect(servableAssetName('sample://ai-scene/prompt_6b9f0a2c1d8e4f03')).toBeNull()
  })

  test('refuses a path whose last segment is not one of ours', () => {
    expect(servableAssetName('/var/tmp/generated/id_rsa')).toBeNull()
  })

  test('cannot be talked out of the directory by a dotted path', () => {
    // `path.basename` resolves the dots, so the name that gets checked is the
    // last segment. This asserts the composition rather than trusting it.
    expect(servableAssetName('/var/tmp/generated/../../etc/passwd')).toBeNull()
  })
})

/** Workspace ids of the shape Postgres produces. Synthetic. */
const WORKSPACE_ID = FIXTURE_WORKSPACE_ID
const OTHER_WORKSPACE_ID = OTHER_FIXTURE_WORKSPACE_ID

/**
 * Top-level `await`, because an authority cannot be built synchronously.
 *
 * That is a property rather than an inconvenience: the only way to get one is
 * to run a check, and a check can go to a database. Vitest runs these files as
 * ESM, so the await resolves before any `test` body does.
 */
const WORKSPACE = await fixtureAuthority(WORKSPACE_ID)
const OTHER_WORKSPACE = await fixtureAuthority(OTHER_WORKSPACE_ID)

describe('rebuilding the path, which is the only way one gets made', () => {
  test('joins a validated name onto the workspace’s own directory', () => {
    expect(generatedAssetPath(GOOD_CLIP, WORKSPACE, ELSEWHERE)).toBe(
      `/var/tmp/generated/${WORKSPACE_ID}/${GOOD_CLIP}`,
    )
  })

  test('throws rather than returning a path for a name it does not recognise', () => {
    // Throwing is the point. Returning something and relying on the caller to
    // have checked first is the shape of every traversal bug ever written.
    expect(() => generatedAssetPath('../../etc/passwd', WORKSPACE, ELSEWHERE)).toThrow(
      'not a generated asset name',
    )
  })

  test('two workspaces asking for the same name get different paths', () => {
    // The whole authorisation fix in one assertion: the name is not unique to
    // a workspace, so the directory has to be.
    const mine = generatedAssetPath(GOOD_CLIP, WORKSPACE, ELSEWHERE)
    const theirs = generatedAssetPath(GOOD_CLIP, OTHER_WORKSPACE, ELSEWHERE)

    expect(mine).not.toBe(theirs)
  })
})

describe('the workspace segment, which is what makes a path someone’s', () => {
  test('accepts a UUID, in either case', () => {
    expect(isWorkspaceSegment(WORKSPACE_ID)).toBe(true)
    expect(isWorkspaceSegment(WORKSPACE_ID.toUpperCase())).toBe(true)
  })

  test.each([
    ['empty', ''],
    ['a traversal', '..'],
    ['a nested traversal', '../..'],
    ['a separator', 'a/b'],
    ['a backslash', 'a\\b'],
    ['an absolute path', '/etc'],
    ['a plausible non-UUID', 'workspace-1'],
    ['a UUID with a traversal glued on', `${WORKSPACE_ID}/..`],
    ['a UUID with trailing text', `${WORKSPACE_ID}x`],
    ['a dot-prefixed name', '.hidden'],
  ])('refuses %s', (_label, value) => {
    expect(isWorkspaceSegment(value)).toBe(false)
  })

  test('the directory builder throws on a workspace nobody authorised', () => {
    // The ids that used to be tested here — `'../..'`, `''`, `'not-a-uuid'` —
    // can no longer reach this function, because the parameter is no longer a
    // string. They are refused one layer earlier, by `authoriseWorkspace`,
    // and `workspace-authority.test.ts` asserts each of them there. What is
    // left to assert here is the case that *can* still arrive: an object cast
    // into the type by a caller who skipped the check.
    const forged = { workspaceId: OTHER_WORKSPACE_ID, verifiedAt: '2026-12-01T19:00:00.000Z' }

    expect(() =>
      generationWorkspaceDirectory(forged as unknown as WorkspaceAuthority, ELSEWHERE),
    ).toThrow('not an authorised workspace')
  })

  test('a forged workspace cannot produce an asset path at all', () => {
    // Fail closed: the throw happens before any join, so there is no partial
    // path for a caller to use by mistake — and, more to the point, no write
    // into a directory belonging to the workspace named in the forgery.
    const forged = { workspaceId: OTHER_WORKSPACE_ID } as unknown as WorkspaceAuthority

    expect(() => generatedAssetPath(GOOD_CLIP, forged, ELSEWHERE)).toThrow(
      'not an authorised workspace',
    )
  })

  test('the built directory stays inside the configured output directory', () => {
    expect(generationWorkspaceDirectory(WORKSPACE, ELSEWHERE)).toBe(
      `/var/tmp/generated/${WORKSPACE_ID}`,
    )
  })

  test('a legacy flat name resolves under a workspace, never at the root', () => {
    // Assets written before the namespace existed sit at the directory root
    // and are now unreachable. That is deliberate: they have no provable
    // owner, and serving them to whoever asks is the bug being fixed.
    const resolved = generatedAssetPath(GOOD_CLIP, WORKSPACE, ELSEWHERE)

    expect(resolved).not.toBe(`/var/tmp/generated/${GOOD_CLIP}`)
    expect(resolved).toBe(`/var/tmp/generated/${WORKSPACE_ID}/${GOOD_CLIP}`)
  })
})

describe('the URL a screen points at', () => {
  test('is a route, never the path on disk', () => {
    expect(generatedAssetUrl(`/var/tmp/generated/${GOOD_CLIP}`)).toBe(
      `/api/generation/asset/${GOOD_CLIP}`,
    )
  })

  test('is null for a sample, so nothing renders a broken element', () => {
    expect(generatedAssetUrl('sample://ai-scene/prompt_6b9f0a2c1d8e4f03')).toBeNull()
  })
})

describe('what it is sent as', () => {
  test('a clip is video', () => {
    expect(assetContentType(GOOD_CLIP)).toBe('video/mp4')
  })

  test('an image is a jpeg', () => {
    expect(assetContentType(GOOD_IMAGE)).toBe('image/jpeg')
  })
})
