/**
 * The feature flag's **enforcement**, which is a different claim from the
 * flag's truth table (`lib/video/feature-flag.test.ts`) and from whether the
 * panel renders (the page).
 *
 * The question these answer is the one that matters in production: **if a
 * client reaches the server action directly — `curl`, a replayed request, a
 * stale tab — does anything happen?** A hidden panel is not an answer to that,
 * because Next compiles every exported server action into a public endpoint
 * whether or not a component calls it.
 *
 * So the downstream modules are mocked, and the assertion is that they are
 * **never reached**: no asset row, no storage token, no `render-cuts` insert,
 * no Supabase client constructed. "It returned a refusal" would be a weaker
 * claim — a refusal returned *after* inserting the job is exactly the dead end
 * the flag exists to prevent.
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const createFootageUpload = vi.fn()
const startRender = vi.fn()
const getOwnedWorkspace = vi.fn()
const createSupabaseServerClient = vi.fn()
const getCurrentUser = vi.fn()
const revalidatePath = vi.fn()

vi.mock('@/lib/video/create-upload', () => ({
  createFootageUpload: (...args: unknown[]) => createFootageUpload(...args),
}))
vi.mock('@/lib/video/start-render', () => ({
  startRender: (...args: unknown[]) => startRender(...args),
}))
vi.mock('@/lib/workspace/current-workspace', () => ({
  getOwnedWorkspace: (...args: unknown[]) => getOwnedWorkspace(...args),
}))
vi.mock('@/lib/supabase/server-client', () => ({
  createSupabaseServerClient: (...args: unknown[]) => createSupabaseServerClient(...args),
  getCurrentUser: (...args: unknown[]) => getCurrentUser(...args),
}))
vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
}))

import {
  approveRenderAction,
  createFootageUploadAction,
  startRenderAction,
} from './video-actions'

/** A well-formed request, so nothing is refused for being malformed. */
const VALID_UPLOAD = {
  name: 'talk.mp4',
  mime: 'video/mp4',
  bytes: 10_000_000,
  rightsHolder: 'Maya Torres Coaching',
  rightsConfirmed: true,
}

const WORKSPACE = { id: 'ws-1', name: 'Maya Torres Coaching' }

/** Every way the flag can be off, including the ones nobody typed on purpose. */
const DISABLED_VALUES: readonly (string | undefined)[] = [
  undefined, // absent
  'false',
  '0',
  '', // empty
  'maybe', // invalid
  'enabled', // plausible but not on the list
]

function expectNothingHappened(): void {
  expect(createFootageUpload).not.toHaveBeenCalled()
  expect(startRender).not.toHaveBeenCalled()
  expect(createSupabaseServerClient).not.toHaveBeenCalled()
  expect(revalidatePath).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.clearAllMocks()
  getOwnedWorkspace.mockResolvedValue(WORKSPACE)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe.each(DISABLED_VALUES)('with VIDEO_ENABLED = %j', (value) => {
  beforeEach(() => {
    if (value === undefined) {
      vi.stubEnv('VIDEO_ENABLED', '')
      delete process.env.VIDEO_ENABLED
    } else {
      vi.stubEnv('VIDEO_ENABLED', value)
    }
  })

  test('createFootageUploadAction refuses and mints no upload token', async () => {
    // Act
    const outcome = await createFootageUploadAction(VALID_UPLOAD)

    // Assert
    expect(outcome.status).toBe('refused')
    expectNothingHappened()
  })

  test('startRenderAction refuses and creates no render-cuts job', async () => {
    // Act
    const outcome = await startRenderAction('asset-1', 'draft-1')

    // Assert — the important one. A job created here could never be claimed,
    // and `jobs_one_pending_per_kind` would make it permanent.
    expect(outcome.status).toBe('refused')
    expectNothingHappened()
  })

  test('approveRenderAction refuses and never reaches the database', async () => {
    // Act
    const outcome = await approveRenderAction('render-1')

    // Assert
    expect(outcome.status).toBe('error')
    expectNothingHappened()
  })

  test('the refusal costs no provider call and no storage', async () => {
    // Act — the whole sequence a client would drive.
    await createFootageUploadAction(VALID_UPLOAD)
    await startRenderAction('asset-1', 'draft-1')
    await approveRenderAction('render-1')

    // Assert — nothing downstream ran at all, so there is nothing to bill and
    // nothing to clean up.
    expectNothingHappened()
  })

  test('refusing does not depend on being signed in', async () => {
    // Arrange — the flag is checked before the session, so an anonymous
    // request is refused for the right reason rather than for a second one.
    getOwnedWorkspace.mockResolvedValue(null)

    // Act
    const outcome = await createFootageUploadAction(VALID_UPLOAD)

    // Assert
    expect(outcome.status).toBe('refused')
    expect(getOwnedWorkspace).not.toHaveBeenCalled()
  })
})

describe('with VIDEO_ENABLED = "true" (isolated fixture environment)', () => {
  beforeEach(() => {
    vi.stubEnv('VIDEO_ENABLED', 'true')
  })

  test('createFootageUploadAction reaches the real path', async () => {
    // Arrange
    createFootageUpload.mockResolvedValue({ status: 'ready', assetId: 'a-1' })

    // Act
    const outcome = await createFootageUploadAction(VALID_UPLOAD)

    // Assert — the flag is a gate, not a replacement.
    expect(createFootageUpload).toHaveBeenCalledTimes(1)
    expect(outcome.status).toBe('ready')
  })

  test('startRenderAction reaches the real path and queues', async () => {
    // Arrange
    startRender.mockResolvedValue({ status: 'queued', jobId: 'j-1' })

    // Act
    const outcome = await startRenderAction('asset-1', 'draft-1')

    // Assert
    expect(startRender).toHaveBeenCalledTimes(1)
    expect(outcome.status).toBe('queued')
  })

  test('the workspace still comes from the session, never the caller', async () => {
    // Arrange
    createFootageUpload.mockResolvedValue({ status: 'ready', assetId: 'a-1' })

    // Act — a caller lying about the workspace.
    await createFootageUploadAction({ ...VALID_UPLOAD, workspaceId: 'someone-elses' })

    // Assert — enabling the feature does not weaken the existing rule.
    expect(getOwnedWorkspace).toHaveBeenCalledTimes(1)
    const [request] = createFootageUpload.mock.calls[0] as [Record<string, unknown>]
    expect(request.workspaceId).toBe(WORKSPACE.id)
  })

  test('an unauthenticated request is still refused when enabled', async () => {
    // Arrange
    getOwnedWorkspace.mockResolvedValue(null)

    // Act
    const outcome = await createFootageUploadAction(VALID_UPLOAD)

    // Assert
    expect(outcome.status).toBe('failed')
    expect(createFootageUpload).not.toHaveBeenCalled()
  })
})
