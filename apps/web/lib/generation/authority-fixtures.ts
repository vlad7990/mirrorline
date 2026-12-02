/**
 * Workspace authorities for tests, minted the only way one can be minted.
 *
 * The repository's fixture convention — `lib/niche-scan/eval-fixtures.ts`,
 * `lib/compliance/brand-fixtures.ts` — is a plain module beside the code it
 * serves, and this is that for `workspace-authority.ts`.
 *
 * ============================================================================
 * Read this before using it anywhere but a test
 * ============================================================================
 *
 * `fixtureAuthority` passes a predicate that always says yes, so it will mint
 * an authority for **any well-formed workspace id**. That is exactly what a
 * test needs and exactly what production must never do, so the property worth
 * stating is the one `workspace-authority.test.ts` asserts mechanically:
 *
 * - the only non-test files that call `authoriseWorkspace` are
 *   `owned-authority.ts`, which derives the id from the session through RLS,
 *   and this one;
 * - **no non-test file imports this one.**
 *
 * Both are checked over the real source tree rather than trusted, which is the
 * discipline `server-only.test.ts` already applies to the key-reading boundary.
 * A convention nothing enforces is how `defaultSaveBytes` ended up trusting a
 * bare string.
 *
 * The ids are the all-zero-prefixed shape used across this codebase's fixtures:
 * valid UUIDs that could not be mistaken for a real workspace in a log.
 */

import { authoriseWorkspace, type WorkspaceAuthority } from './workspace-authority'

/** The workspace a fixture means by "mine". */
export const FIXTURE_WORKSPACE_ID = '00000000-0000-4000-8000-000000000001'

/** And somebody else's, for every cross-workspace assertion. */
export const OTHER_FIXTURE_WORKSPACE_ID = '00000000-0000-4000-8000-000000000002'

/**
 * An authority for a fixture id.
 *
 * Throws on an id `authoriseWorkspace` refuses, rather than returning `null`:
 * a fixture that silently became `null` would make a test pass for the wrong
 * reason, and the only ids passed here are constants in this file or in the
 * suite calling it.
 */
export async function fixtureAuthority(
  workspaceId: string = FIXTURE_WORKSPACE_ID,
  now?: Date,
): Promise<WorkspaceAuthority> {
  const authority = await authoriseWorkspace(workspaceId, () => true, now)
  if (authority === null) throw new Error(`not an authorisable fixture id: ${workspaceId}`)

  return authority
}
