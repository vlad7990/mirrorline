/**
 * The co-pilot's spend gate, backed by `agent_runs` — one tenant, one ledger.
 *
 * ============================================================================
 * What this replaces, and why reusing `ledger.ts` matters
 * ============================================================================
 *
 * The studio co-pilot was metered by a process-local `Map` keyed to a constant
 * workspace id. This meters it against the same table, the same functions and
 * the same refusal strings the Niche Scan has used since D115:
 * `checkAgentSpend` and `recordRun` from `./ledger`.
 *
 * **Nothing new is built.** No table, no column, no second opinion about what
 * a token costs. `checkAgentSpend`'s own header says it "mirrors `checkSpend`'s
 * shape and refusal strings so the two read the same in a log", which is what
 * makes this swap *preserve* admission-control semantics rather than merely
 * approximate them: same per-request ceiling, same monthly cap, same order —
 * read the month, project the request, refuse **before** calling.
 *
 * `agent_runs.agent` already admits `'copilot'` (`AgentName` in `./ledger`), so
 * the co-pilot's runs join the scan's on the Agents screen and **the month's
 * spend stays the sum of its own log**. That is why this needs no migration.
 *
 * ============================================================================
 * It fails closed, and that is inherited rather than re-implemented
 * ============================================================================
 *
 * `readMonthUsd` returns `null` when the table could not be read, never `0`,
 * and `checkAgentSpend` treats `null` as a refusal — *"could not read the month
 * ledger, so the cap cannot be checked"*. A database hiccup therefore refuses a
 * call instead of resetting every tenant's allowance to "plenty of room left",
 * which is the one direction a spend guard must never fail in.
 *
 * **This module adds no path around that.** There is no fallback to the
 * in-memory ledger when the read fails: falling back to a gate that always says
 * yes is failing open with a comment explaining why it seemed reasonable.
 *
 * ============================================================================
 * The workspace id is not a parameter a request can set
 * ============================================================================
 *
 * The caller resolves it from the session through `getOwnedWorkspace()` and
 * passes it here. This function has no idea how to find a workspace and must
 * not learn: the moment it reads one from a request body, the gate becomes the
 * place a tenant can be substituted. `app/api/copilot/studio/route.ts` is the
 * only caller, and it is the only place that question is answered.
 */

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { SpendGate } from '../copilot/spend-gate'
import { NO_USAGE, type EnvLike } from '../copilot/spend'

import { checkAgentSpend, readMonthUsd, recordRun } from './ledger'

/** A gate that reads and writes this workspace's `agent_runs` rows. */
export function databaseSpendGate(
  workspaceId: string,
  client: SupabaseClient,
  env: EnvLike = process.env,
): SpendGate {
  return {
    check: (model, promptTokens, maxOutputTokens, now) =>
      checkAgentSpend(client, workspaceId, model, promptTokens, maxOutputTokens, now, env, {
        // The co-pilot runs no web searches. Stated rather than left to the
        // default, because a projection that assumed searches would refuse
        // calls that are affordable.
        maxSearches: 0,
      }),

    /**
     * Write the run, then read the month back.
     *
     * Read **after** the insert on purpose: the figure the client is shown is
     * then the table's own answer including this call, rather than arithmetic
     * this module did on a number it remembered. One extra select per answered
     * question is a fair price for "the summary is the ledger".
     *
     * `null` travels when the read fails. The adapter shows no summary rather
     * than a number it could not substantiate — and `null` is never rendered as
     * `$0.00`, which would read as a call that was free.
     */
    async record(model, usage, now) {
      await recordRun(client, {
        workspaceId,
        agent: 'copilot',
        model,
        status: 'ok',
        usage,
        searches: 0,
        reason: null,
      })

      return readMonthUsd(client, workspaceId, now)
    },

    /**
     * A call the cap stopped, recorded at $0.
     *
     * `04 §Shared rules` wants every action logged, and a cap that is working
     * must not look like a feature nobody used — which is exactly how it looks
     * if refusals leave no row. `recordRun` prices a `refused` run at zero
     * whatever usage it is handed.
     */
    async noteRefusal(model, reason) {
      await recordRun(client, {
        workspaceId,
        agent: 'copilot',
        model,
        status: 'refused',
        usage: NO_USAGE,
        searches: 0,
        // **The reason, never the question** (18 §3.3). "cap reached" belongs
        // here; the client's text does not, and nothing in this file can see it.
        reason,
      })
    },
  }
}
