/**
 * Who is a platform administrator — and today, nobody.
 *
 * ============================================================================
 * This file is a closed door, not an unfinished one
 * ============================================================================
 *
 * `docs/security/SUPER_ADMIN_AND_TENANT_ISOLATION_ASSESSMENT.md` §3 G1 and G2:
 * the `/admin` namespace was reachable by anyone who knew the URL, and there is
 * no platform-administrator identity anywhere in the tree. P0 closes the
 * namespace. **It does not open it to anybody**, which is why this predicate is
 * a constant rather than a lookup.
 *
 * `false` is the whole implementation, and it is the correct one until the
 * trusted mechanism exists. The alternative — shipping a predicate now, against
 * an email list or an environment variable, so that somebody can see the page
 * sooner — is the thing the packet forbids and the thing that would be hardest
 * to take back.
 *
 * ============================================================================
 * The three mechanisms this must never become
 * ============================================================================
 *
 * Written here rather than in a review comment, because this function is the
 * one place a shortcut would be tempting and invisible:
 *
 * 1. **Not editable metadata.** `auth.users.raw_user_meta_data` is writable by
 *    the user themselves through `supabase.auth.updateUser`. A predicate that
 *    read `user_metadata.is_admin` would let any customer promote themselves in
 *    one client-side call.
 * 2. **Not email matching.** An address is a routing detail, not an authority.
 *    It is also attacker-influenced at the edges — aliases, plus-addressing,
 *    case and Unicode confusables — and it would put a secret in a string
 *    comparison that every developer can read.
 * 3. **Not a frontend check.** Hiding a link is not authorization. Anything
 *    this decides has to be decided on the server, which is why this module is
 *    `server-only` and why the proxy refuses the path before a page renders.
 *
 * ============================================================================
 * The seam Packet 2 replaces, and nothing else
 * ============================================================================
 *
 * Packet 2 replaces the body of `isPlatformAdmin` with a read of a
 * `platform_admins` table through a `security definer` predicate, plus an AAL2
 * assertion (Packet 2's MFA requirement) and an audit row. **Every caller stays
 * the same.** That is the point of landing the seam before the mechanism: the
 * call sites are reviewed and tested now, while the answer is a constant that
 * cannot leak anything, rather than being written at the same time as the
 * thing that decides whether they are correct.
 *
 * It must not be widened by touching `is_member_of()` or `is_owner_of()` — see
 * the assessment §6. Those two predicates are referenced by roughly 25
 * policies, including writes, and admitting an administrator through them would
 * silently grant the ability to approve another tenant's video and delete their
 * workspace.
 */

import 'server-only'

import { notFound } from 'next/navigation'

/**
 * Is the caller a platform administrator?
 *
 * Always `false`. See the header: this is P0's deliberate state, not a stub
 * awaiting a quick fix. `async` because Packet 2's implementation reads the
 * session and the database, and changing the signature later would churn every
 * call site for no reason.
 */
export async function isPlatformAdmin(): Promise<boolean> {
  return false
}

/**
 * Refuse unless the caller is a platform administrator.
 *
 * **404, not 403.** A 403 confirms the page exists and that the only missing
 * piece is authority, which tells an unauthenticated prober that an
 * administrative surface is there to come back to. `notFound()` renders the
 * app's ordinary not-found page, so `/admin/anything` is indistinguishable from
 * a path that was never routed.
 *
 * This is the **second** refusal: `middleware.ts` already answers 404 for the
 * whole namespace. Two refusals, because the proxy's matcher is configuration
 * and this is not — a matcher edited for an unrelated reason must not be the
 * only thing standing between a customer and an administrative page.
 */
export async function requirePlatformAdmin(): Promise<void> {
  if (!(await isPlatformAdmin())) notFound()
}
