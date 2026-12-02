/**
 * Proof that a workspace id was authorised, carried rather than asserted.
 *
 * ============================================================================
 * The hole this closes, in the words the checkpoint used to describe it
 * ============================================================================
 *
 * `docs/PROGRESS.md`, at the GEN checkpoint:
 *
 * > **The writer's workspace is trusted, not re-authorised.** `defaultSaveBytes`
 * > namespaces by `GenerationRequest.workspaceId`. That value is server-built
 * > and the dev screen takes it from `getOwnedWorkspace()`, so it is sound
 * > **today** — but nothing in the generation layer re-checks it at write time.
 * > A future caller constructing a request with someone else's workspace id
 * > would write into their directory and no test would fail.
 *
 * The read path was already closed by having **no parameter to forge**: the
 * route takes a file name and resolves the workspace from the session. The
 * write path could not use that trick, because the writer is three layers below
 * the session — an adapter, called by `runGeneration`, called by an action — and
 * a string that travelled that far is indistinguishable from any other string.
 *
 * So the fix is to make it *not a string*. A `WorkspaceAuthority` can only be
 * produced by `authoriseWorkspace`, which runs a membership check and fails
 * closed; it carries a module-private symbol, so an object cast into the type
 * is rejected at the boundary rather than believed. `GenerationRequest` holds
 * one of these instead of a `workspaceId`, which moves the question from "did
 * every caller remember to check?" to "could this value exist?".
 *
 * ============================================================================
 * What this is not, stated before somebody relies on it
 * ============================================================================
 *
 * 1. **It is a provenance proof, not a write-time database read.** The
 *    membership check happens once, where the session is available, and the
 *    write boundary verifies that the answer came from that check. A membership
 *    revoked *between* the mint and the write is not detected — the authority
 *    carries `verifiedAt` so that window is visible in a log rather than
 *    invisible, and it is bounded by one request.
 * 2. **It is not row-level security.** Nothing here records per-asset
 *    provenance; ownership is still filesystem layout
 *    (`generationWorkspaceDirectory`). Anything with filesystem access bypasses
 *    it. The authoritative answer remains the VIDEO session's storage bucket
 *    and its RLS review, and when that lands this type is what its writer
 *    should take.
 * 3. **The brand is checked at runtime, not only by the compiler.** A branded
 *    `string` would have been smaller and would have been defeated by one
 *    `as` cast in a file nobody reviewed closely. `workspaceIdOf` looks for the
 *    symbol, so the cast throws where it is used instead of succeeding where it
 *    is written.
 *
 * No `server-only` here, for `types.ts`'s reason: `GenerationRequest` is
 * imported by a panel that renders provenance, and this module reads nothing —
 * no key, no socket, no filesystem. The membership check is **injected**, and
 * the Supabase-backed one lives in `owned-authority.ts`, which does import
 * `server-only`.
 */

/**
 * A workspace id Postgres could have generated, and nothing else.
 *
 * Moved here from `asset-file.ts` (which re-exports it) because two boundaries
 * now need the same answer, and the rule in that module's header — one
 * definition of "where did we put it" — applies at least as strongly to "what
 * is a workspace id". Rejecting rather than escaping keeps `..`, separators,
 * NUL bytes, absolute paths and the empty string out by construction.
 */
const WORKSPACE_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isWorkspaceSegment(value: unknown): value is string {
  return typeof value === 'string' && WORKSPACE_SEGMENT.test(value)
}

/**
 * The mark `authoriseWorkspace` puts on its answers.
 *
 * Module-private and never exported, which is the whole mechanism: a caller
 * cannot write this key, so a caller cannot build one of these. `Symbol()`
 * rather than `Symbol.for()` deliberately — a registered symbol is reachable by
 * name from anywhere, which would hand the forgery back.
 */
const AUTHORISED = Symbol('mirrorline/generation/workspace-authority')

/**
 * An authorised workspace id, and the moment it was authorised.
 *
 * The interface is exported so signatures can name it; the only way to obtain a
 * value is `authoriseWorkspace`.
 */
export interface WorkspaceAuthority {
  readonly workspaceId: string
  /** ISO-8601 UTC, as every other timestamp in this codebase travels. */
  readonly verifiedAt: string
  readonly [AUTHORISED]: true
}

/**
 * Is this workspace one the actor may act in.
 *
 * Injected rather than imported so the check can be the session's membership
 * query on a screen, a worker's own authorisation when there is a worker, and a
 * fixture in a test — without this module importing a Supabase client or a
 * test importing one to avoid it.
 *
 * **Only `true` authorises.** Anything else — `false`, a truthy non-boolean, a
 * rejection, a throw — is a refusal, which is the rule `readMediaMonthUsd`
 * already follows for a failed read: *"we do not know" cannot be answered with
 * "then go ahead"*.
 */
export type WorkspaceMembershipCheck = (workspaceId: string) => boolean | Promise<boolean>

/**
 * Authorise an id, or return `null`.
 *
 * `null` rather than a throw, for `getOwnedWorkspace`'s reason: a signed-in
 * person with no workspace is an ordinary answer, and callers have a sentence
 * to show. The throw lives at the *use* site (`workspaceIdOf`), where a value
 * that should be impossible has arrived anyway.
 *
 * Fail-closed on all four of its failure modes, and they are tested
 * individually: a malformed id, a check that said no, a check that threw, and a
 * check that answered with something other than `true`.
 */
export async function authoriseWorkspace(
  workspaceId: string,
  isAuthorised: WorkspaceMembershipCheck,
  now: Date = new Date(),
): Promise<WorkspaceAuthority | null> {
  // Shape first, so a malformed id is never handed to a query or a path.
  if (!isWorkspaceSegment(workspaceId)) return null

  let answer: unknown
  try {
    answer = await isAuthorised(workspaceId)
  } catch (error: unknown) {
    // The reason, not the authorisation. A check that threw is a refusal; the
    // text is for whoever reads the log, and never for the caller's screen.
    const detail = error instanceof Error ? error.message : 'a non-error was thrown'
    console.error('[generation] a workspace authorisation check threw', detail)
    return null
  }

  if (answer !== true) return null

  return Object.freeze({
    workspaceId,
    verifiedAt: now.toISOString(),
    [AUTHORISED]: true as const,
  })
}

/**
 * The id inside an authority, or a throw.
 *
 * Every boundary that writes, spends or namespaces by workspace calls this
 * rather than reading `.workspaceId` directly, and the difference is the point:
 * reading the field would accept `{ workspaceId: theirs } as WorkspaceAuthority`
 * — which is precisely the forgery the checkpoint said no test would catch.
 *
 * Throws rather than returning `null` because there is no legitimate caller for
 * which this can fail. A `null` would be a value somebody defaults, and a
 * default here is a write into a directory nobody authorised.
 */
export function workspaceIdOf(authority: WorkspaceAuthority): string {
  if (
    authority === null ||
    typeof authority !== 'object' ||
    (authority as { [AUTHORISED]?: unknown })[AUTHORISED] !== true ||
    !isWorkspaceSegment(authority.workspaceId)
  ) {
    throw new Error('not an authorised workspace')
  }

  return authority.workspaceId
}

/** Whether a value really is one of ours, for a caller that wants to ask. */
export function isWorkspaceAuthority(value: unknown): value is WorkspaceAuthority {
  try {
    workspaceIdOf(value as WorkspaceAuthority)
    return true
  } catch {
    return false
  }
}
