/**
 * Where the co-pilot's spend decision comes from — as a seam, not a hardcode.
 *
 * ============================================================================
 * The defect this exists to close
 * ============================================================================
 *
 * `adapter.ts` called `checkSpend` and `recordUsage` from `./spend` directly,
 * and both consult a **process-local `Map`**. `spend.ts` has always said what
 * is wrong with that, in its own words: *"on Vercel each function instance
 * would keep its own ledger, so N instances could each spend up to the cap"*.
 * `agent_runs` and `lib/agents/ledger.ts` are the durable answer, and the scan
 * has used them since D115. The co-pilot did not.
 *
 * Worse, `/api/copilot/studio` passed a constant workspace id, so every
 * tenant's spend landed in one bucket and the cap was **one cap shared by
 * everybody**: a single customer could exhaust the month for all of them.
 *
 * ============================================================================
 * Why a seam rather than an edit
 * ============================================================================
 *
 * Two surfaces with genuinely different needs, and replacing the call outright
 * would have broken the second:
 *
 * - **The studio** is an authenticated customer. It has a real workspace and it
 *   must be metered against `agent_runs` — `lib/agents/copilot-ledger-gate.ts`.
 * - **The public site** has no tenant at all. A visitor asking the marketing
 *   bot a question is not a workspace, and writing `agent_runs` rows for
 *   `'public-site'` would invent a customer. It keeps the process-local gate,
 *   which is honest about being per-instance and is guarding canned replies
 *   plus one Haiku call rather than a tenant's allowance.
 *
 * So the adapter takes a gate and the caller decides which. The **order of
 * operations is unchanged** — count the real tokens, check, then call — because
 * that order *is* the cap (§6, non-negotiable 11), and it belongs to the
 * adapter rather than to either implementation.
 *
 * ============================================================================
 * No new arithmetic, anywhere
 * ============================================================================
 *
 * Neither implementation prices anything. Both delegate to `./spend` —
 * `projectRequestUsd`, `usageUsd`, `monthlyCapUsd`, `MAX_REQUEST_USD`. Two
 * implementations of "what does this cost" is how a cap and an invoice start
 * disagreeing, which is the reason `ledger.ts` imports its prices rather than
 * restating them.
 */

import {
  checkSpend,
  recordUsage,
  type EnvLike,
  type SpendDecision,
  type Usage,
} from './spend'

/**
 * May this call be made, and what did it cost.
 *
 * `record` returns the month's total **after** this run, or `null` when that
 * total is not knowable. `null` is not zero: the adapter renders it as *no*
 * spend summary rather than as "$0.00", because a figure nobody could read is
 * worse than an absent one — it reads as a call that was free.
 */
export interface SpendGate {
  readonly check: (
    model: string,
    promptTokens: number,
    maxOutputTokens: number,
    now: Date,
  ) => Promise<SpendDecision>

  readonly record: (model: string, usage: Usage, now: Date) => Promise<number | null>

  /**
   * Note a call that was refused before it was made.
   *
   * Optional, because the process-local gate has nowhere to put it. The
   * database gate writes a row at $0: `04 §Shared rules` wants every action
   * logged, and a cap that works must not look like a feature nobody used —
   * which is exactly how it looks if refusals leave no trace.
   */
  readonly noteRefusal?: (model: string, reason: string, now: Date) => Promise<void>
}

/**
 * The gate the public site keeps, and the adapter's default.
 *
 * Deliberately the **existing** behaviour, unchanged, so this packet alters
 * nothing about the untenanted surface. It is per-instance and says so.
 */
export function processLocalSpendGate(workspaceId: string, env: EnvLike): SpendGate {
  return {
    check: (model, promptTokens, maxOutputTokens, now) =>
      Promise.resolve(checkSpend(workspaceId, model, promptTokens, maxOutputTokens, now, env)),

    record: (model, usage, now) =>
      Promise.resolve(recordUsage(workspaceId, model, usage, now).usd),
  }
}
