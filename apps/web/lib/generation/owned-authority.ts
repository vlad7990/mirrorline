/**
 * The one authorisation check this product actually has today.
 *
 * `workspace-authority.ts` is deliberately ignorant of Supabase — it takes a
 * predicate — and this is the predicate, wired to the only trusted source of
 * "which workspace is this person's" that exists: `getOwnedWorkspace()`.
 *
 * ============================================================================
 * Why the check reads as a tautology, and why that is the honest shape
 * ============================================================================
 *
 * The predicate below compares the id against the one just resolved, which can
 * never be false. That is not a check going through the motions; it is the
 * difference between **deriving** an identity and **validating** a claim, and
 * this function does the first:
 *
 * - `getOwnedWorkspace()` asks as the **signed-in user**, through RLS, filtered
 *   on `user_id` and `role = 'owner'`. Its own header explains why the
 *   `user_id` filter is load-bearing rather than belt-and-braces: the
 *   membership policy returns every row in every workspace I belong to,
 *   including other people's owner rows.
 * - Nothing the caller supplied reaches it. There is no id to compare against,
 *   because there is no id coming in.
 *
 * So the authorisation is complete before `authoriseWorkspace` is called, and
 * what `authoriseWorkspace` adds is the *carriable proof* — the branded value
 * the write boundary will demand. Writing it this way rather than exporting a
 * second minting function keeps one rule true: **the only way to obtain an
 * authority is a check**, even when the check has already happened.
 *
 * A worker, when there is one, will not be able to derive: it will arrive with
 * a workspace id from a job row and must *validate* it. That caller passes its
 * own predicate to `authoriseWorkspace` — a membership query for whichever
 * identity the worker runs as — and this module is not where that goes, because
 * a worker has no session for `getOwnedWorkspace()` to read.
 */

import 'server-only'

import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'

import { authoriseWorkspace, type WorkspaceAuthority } from './workspace-authority'

/**
 * The signed-in owner's workspace, as a proof the writer will accept.
 *
 * `null` for every ordinary reason `getOwnedWorkspace()` returns `null` — no
 * session, no membership, a workspace row that could not be read — and callers
 * show the sentence they already show for that case. It is never an exception,
 * because "somebody arrived by magic link and has not finished sign-up" is a
 * state the product has rather than a failure it suffered.
 */
export async function ownedWorkspaceAuthority(now?: Date): Promise<WorkspaceAuthority | null> {
  const workspace = await getOwnedWorkspace()
  if (workspace === null) return null

  return authoriseWorkspace(workspace.id, (id) => id === workspace.id, now)
}
