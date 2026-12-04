/**
 * The studio co-pilot route: whose workspace, and what happens when there
 * isn't one.
 *
 * Three properties, and the first two are Packet 5A's whole point:
 *
 * 1. **The workspace comes from the session**, through `getOwnedWorkspace()` —
 *    never from the request. Asserted by sending a body that *tries* to name
 *    another workspace and checking the route ignores it.
 * 2. **No workspace is a refusal**, 403, with no model call and no spend gate
 *    constructed. The tempting alternative — fall back to a shared bucket so
 *    the bot still answers — is the defect this packet removes, and it would
 *    come back as a kindness.
 * 3. The gate handed to `respond` is built for **that** workspace id.
 *
 * `respond` is mocked because what it does with the gate is tested in
 * `lib/agents/copilot-ledger-gate.test.ts` and `lib/copilot/adapter.test.ts`.
 * What cannot be tested there is the decision this file makes, which is *which
 * workspace, or none*.
 */

import { beforeEach, describe, expect, test, vi } from 'vitest'

/*
 * The parameters are named on every mock, so `.mock.calls[0]?.[2]` has a type
 * to index. Without them vitest infers an empty tuple and every assertion
 * about *which workspace was passed* fails to compile — which would be a
 * strange way to lose the only tests that check it.
 */
const getOwnedWorkspace = vi.fn<() => Promise<unknown>>()

const respond =
  vi.fn<
    (
      request: Request,
      surface: string,
      workspaceId: string,
      posts: readonly unknown[],
      gate: unknown,
    ) => Promise<Response>
  >()

const databaseSpendGate = vi.fn((workspaceId: string, client: unknown) => {
  void workspaceId
  void client
  return { check: vi.fn(), record: vi.fn() }
})

const createAgentServiceClient = vi.fn(() => ({ kind: 'service-client' }))
const readWeekSchedule = vi.fn<() => Promise<{ posts: readonly unknown[] }>>()

vi.mock('@/lib/workspace/current-workspace', () => ({ getOwnedWorkspace }))
vi.mock('@/lib/workspace/read-week-schedule', () => ({ readWeekSchedule }))
vi.mock('@/lib/agents/service-client', () => ({ createAgentServiceClient }))
vi.mock('@/lib/agents/copilot-ledger-gate', () => ({ databaseSpendGate }))
vi.mock('../respond', () => ({ respond }))

const { POST } = await import('./route')

const SPIK = '11111111-1111-4111-8111-111111111111'
const MAYA = '22222222-2222-4222-8222-222222222222'

function ask(body: unknown): Request {
  return new Request('http://localhost/api/copilot/studio', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  respond.mockResolvedValue(new Response('ok'))
  readWeekSchedule.mockResolvedValue({ posts: [] })
})

/* -------------------------------------------------------------------------- */
/* No workspace is a refusal                                                  */
/* -------------------------------------------------------------------------- */

describe('a session with no owned workspace', () => {
  test('is refused with 403 and is told nothing was spent', async () => {
    // Arrange
    getOwnedWorkspace.mockResolvedValue(null)

    // Act
    const response = await POST(ask({ question: 'how am I doing?' }))

    // Assert
    expect(response.status).toBe(403)

    const body = (await response.json()) as { ok: boolean; error: string }
    expect(body.ok).toBe(false)
    expect(body.error).toMatch(/Nothing was spent/i)
  })

  test('reaches no model, no ledger and no service-role client', async () => {
    getOwnedWorkspace.mockResolvedValue(null)

    await POST(ask({ question: 'how am I doing?' }))

    // The refusal must cost nothing — not a model call, not a privileged
    // client, not even the week query.
    expect(respond).not.toHaveBeenCalled()
    expect(databaseSpendGate).not.toHaveBeenCalled()
    expect(createAgentServiceClient).not.toHaveBeenCalled()
    expect(readWeekSchedule).not.toHaveBeenCalled()
  })

  test('the refusal is not cacheable', async () => {
    getOwnedWorkspace.mockResolvedValue(null)

    const response = await POST(ask({ question: 'anything' }))

    expect(response.headers.get('cache-control')).toBe('no-store')
  })
})

/* -------------------------------------------------------------------------- */
/* The workspace comes from the session, never the request                    */
/* -------------------------------------------------------------------------- */

describe('workspace resolution', () => {
  test('uses the session workspace and meters against it', async () => {
    // Arrange
    getOwnedWorkspace.mockResolvedValue({ id: SPIK, name: 'SPIK', niche: null, timezone: null })

    // Act
    await POST(ask({ question: 'how am I doing?' }))

    // Assert
    expect(databaseSpendGate).toHaveBeenCalledOnce()
    expect(databaseSpendGate.mock.calls[0]?.[0]).toBe(SPIK)

    // `respond(request, surface, workspaceId, posts, gate)`
    expect(respond.mock.calls[0]?.[1]).toBe('studio')
    expect(respond.mock.calls[0]?.[2]).toBe(SPIK)
  })

  /**
   * The substitution attempt, which is the test that would have caught the
   * original defect in reverse.
   *
   * The body names Maya's workspace in four plausible spellings. None of them
   * is consulted: the route reads the session and nothing else.
   */
  test('ignores a workspace named in the request body', async () => {
    getOwnedWorkspace.mockResolvedValue({ id: SPIK, name: 'SPIK', niche: null, timezone: null })

    await POST(
      ask({
        question: 'how am I doing?',
        workspaceId: MAYA,
        workspace_id: MAYA,
        workspace: MAYA,
        tenant: MAYA,
      }),
    )

    expect(databaseSpendGate.mock.calls[0]?.[0]).toBe(SPIK)
    expect(respond.mock.calls[0]?.[2]).toBe(SPIK)

    // Said explicitly: Maya's id reached nothing at all.
    const everyArgument = JSON.stringify([databaseSpendGate.mock.calls, respond.mock.calls])
    expect(everyArgument).not.toContain(MAYA)
  })

  test('the gate is given the service-role client, and the id is still the session’s', async () => {
    getOwnedWorkspace.mockResolvedValue({ id: SPIK, name: 'SPIK', niche: null, timezone: null })

    await POST(ask({ question: 'anything' }))

    // The privileged key carries out the write; it does not choose the tenant.
    // `agent_runs` revokes insert from `authenticated` (D115), which is why a
    // service client is needed here at all.
    expect(createAgentServiceClient).toHaveBeenCalledOnce()
    expect(databaseSpendGate.mock.calls[0]?.[1]).toEqual({ kind: 'service-client' })
    expect(databaseSpendGate.mock.calls[0]?.[0]).toBe(SPIK)
  })

  test('there is no DEMO_WORKSPACE left to fall back to', async () => {
    getOwnedWorkspace.mockResolvedValue({ id: SPIK, name: 'SPIK', niche: null, timezone: null })

    await POST(ask({ question: 'anything' }))

    const everyArgument = JSON.stringify([databaseSpendGate.mock.calls, respond.mock.calls])
    expect(everyArgument).not.toContain('demo')
    expect(everyArgument).not.toContain('public-site')
  })
})
