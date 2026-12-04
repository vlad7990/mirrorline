/**
 * POST /api/copilot/studio — "Ask Mirrorline" (spec 18 §2).
 *
 * The signed-in bot, about one client's own account. It explains and it
 * proposes; it executes nothing. §2.3 is the rule that shapes the response:
 * a proposal comes back as inert data with `requiresApproval` on it, and the
 * only thing that can carry out a change is the screen the client presses
 * Approve on. **There is no mutation anywhere in this route or below it**, and
 * a test asserts the adapter contains none either.
 *
 * ============================================================================
 * The workspace is the signed-in customer's, and that is the Packet 5A fix
 * ============================================================================
 *
 * This route used to pass `DEMO_WORKSPACE = 'demo'`, a constant, justified by a
 * comment that said *"there is no auth yet — `/sign-in` has no backend
 * (D53)"*. **That stopped being true when B1 shipped**, and the stale stub had
 * three consequences, of which the second is the one that mattered:
 *
 * 1. Spend was attributed to a constant rather than to a tenant, so
 *    `agent_runs` could never answer "what has this customer cost us".
 * 2. The cap was keyed to that constant, so it was **one cap shared by
 *    everybody** — a single customer could exhaust the month for all of them.
 * 3. It metered against the process-local `Map` in `lib/copilot/spend.ts`, so
 *    on Vercel each function instance kept its own ledger and N instances could
 *    each spend up to the cap.
 *
 * Fixed by resolving the workspace through `getOwnedWorkspace()` — the existing
 * supported server-side contract, the same one `runNicheScanAction` uses — and
 * handing the adapter a gate backed by `agent_runs`.
 *
 * ============================================================================
 * Why the workspace cannot be substituted
 * ============================================================================
 *
 * It is **never read from the request.** There is no workspace field in the
 * body, no query parameter and no header that this route consults;
 * `getOwnedWorkspace()` asks the database "which workspace does *this session*
 * own", as the user, with row-level security applied. A crafted request has
 * nothing to name somebody else's workspace with — the same property every
 * mutating definer function in the schema has, and for the same reason.
 *
 * ============================================================================
 * No workspace is a refusal, not a fallback
 * ============================================================================
 *
 * A session with no owned workspace — somebody who arrived by magic link and
 * never finished sign-up — gets **403 and no model call**. The tempting
 * alternative is to fall back to a shared bucket so the bot still answers; that
 * is precisely the defect above, reintroduced as a kindness. If we cannot say
 * whose allowance a call spends, we do not make the call.
 */

import { NextResponse } from 'next/server'

import { databaseSpendGate } from '@/lib/agents/copilot-ledger-gate'
import { createAgentServiceClient } from '@/lib/agents/service-client'
import { readWeekSchedule } from '@/lib/workspace/read-week-schedule'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'

import { respond } from '../respond'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  /*
   * Resolved first, before the body is read or the week is fetched.
   *
   * Two reasons. An unauthorised caller should cost us nothing — not a parse,
   * not a query. And a 403 decided before any work happens cannot be confused
   * with a failure part-way through, which is the shape that leaves a client
   * unsure whether anything was spent.
   */
  const workspace = await getOwnedWorkspace()

  if (workspace === null) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Finish setting up your workspace before asking about it. Nothing was spent on this request.',
      },
      { status: 403, headers: { 'cache-control': 'no-store' } },
    )
  }

  /*
   * ## The week is read here, because a proposal has to name a real post (B2.2)
   *
   * The co-pilot can propose moving a post, and the screen performs it through
   * `movePostToSlot`. `readWeekSchedule` reads as the signed-in user, so
   * row-level security decides which posts come back — this workspace's and no
   * other's. Nothing is passed in telling the server which post to propose
   * moving.
   */
  const { posts } = await readWeekSchedule()

  /*
   * The service client is for the **ledger only**, and it is why the workspace
   * id above had to come from the session.
   *
   * `agent_runs` revokes insert from `authenticated` (D115): a row a client
   * could write would be a cost somebody typed. So writing the run needs the
   * service role, which bypasses row-level security — and a privileged writer
   * handed a workspace id from a request body is exactly how a tenant gets
   * billed for somebody else's question. The id is the session's; the key only
   * carries out the write.
   */
  const gate = databaseSpendGate(workspace.id, createAgentServiceClient())

  return respond(request, 'studio', workspace.id, posts, gate)
}
