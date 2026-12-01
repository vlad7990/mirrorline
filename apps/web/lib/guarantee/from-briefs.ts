/**
 * The adapter between what the script agents produce and what the guarantee
 * gate judges.
 *
 * `checkGuarantee` landed in #49 as a pure decision over `GateBrief`s, and
 * until this file existed **nothing called it** — the gate that decides
 * whether a paid report may be delivered was unreachable from the code that
 * produces reports. This is the wire.
 *
 * ============================================================================
 * The finding this module made executable, and what closed it
 * ============================================================================
 *
 * This module used to record a blocking finding: **the guarantee could not
 * pass, and it was a schema problem rather than a quality problem.**
 * `briefCompleteness` reports `isComplete` only when all eleven of master
 * §7.1's components are carried, and `VideoIdea` had fields for four. The
 * other seven — objective, evidence, creative-direction, client-facts,
 * restrictions, validation and handoff — had no field at all, so `isComplete`
 * was structurally `false` for every brief ever produced, `checkGuarantee`
 * returned `brief-incomplete` for each, and the gate failed closed on every
 * report.
 *
 * **`brief-fields.ts` and `brief-grounding.ts` closed it.** The seven fields
 * exist, four are written by the script agent and three are derived, and
 * `briefCompleteness` reads all eleven. The guarantee is now capable of
 * passing, and the test beside this file proves it on a brief that carries
 * everything.
 *
 * What remains is not a schema gap. `first-videos.ts` — a D134-gated file —
 * must ask the agent for the four model-written components before live output
 * carries them, so in production those four are still `null` and the gate
 * still fails closed. The difference matters: it is now a *wiring* step with a
 * known cost, not an architectural hole.
 *
 * ============================================================================
 * Two things this adapter deliberately refuses to do
 * ============================================================================
 *
 * **It will not infer a brief's evidence from the report's sources.** A niche
 * report carries sources; a brief does not, and the missing link between them
 * *is* the `evidence` component. Attaching report-level sources to every brief
 * would make each one look evidence-backed while proving nothing about whether
 * that particular format is supported — the precise failure the guarantee
 * exists to prevent, dressed up as an integration convenience. Evidence is
 * therefore an explicit input, and a caller with none supplies none.
 *
 * **It will not default an unrun check to passing.** `fact` and `brand` have
 * no verdict anywhere in the pipeline yet, so they default to `not-checked`,
 * which the gate fails with its own distinct code. D126's rule, and the reason
 * `CheckVerdict` has no fourth value meaning "probably fine".
 */

import { isApprovable, type OriginalityVerdict } from '../originality/gate'
import { briefCompleteness, type BriefComponent } from '../scripts/brief-contract'
import type { VideoIdea } from '../scripts/video-idea'
import {
  checkGuarantee,
  type BriefEvidence,
  type CheckVerdict,
  type GateBrief,
  type GuaranteeOutcome,
} from './gate'

/**
 * The verdicts the gate needs that a `VideoIdea` cannot supply.
 *
 * Only `originality` lives on the idea. `fact` and `brand` are separate checks
 * with no field to land in, so the caller states them or they stay unrun.
 */
export interface SuppliedVerdicts {
  readonly fact: CheckVerdict
  readonly brand: CheckVerdict
}

/** Everything the gate needs about one brief, from the caller that has it. */
export interface BriefGateInput {
  readonly briefId: string
  readonly idea: VideoIdea
  /**
   * The observations supporting *this* format for *this* client.
   *
   * Empty is a legitimate and currently universal answer — see the module note
   * on why report sources are not silently borrowed.
   */
  readonly evidence: readonly BriefEvidence[]
  /** The stated fit to the approved profile, or `null` if none was written. */
  readonly profileFit: string | null
  /** Defaults to both `not-checked`, because neither check exists yet. */
  readonly verdicts?: Partial<SuppliedVerdicts>
}

/**
 * An originality verdict as the gate reads it.
 *
 * `null` means the check never ran, which is `not-checked` rather than a
 * failure — two different states, reported by the gate with two different
 * codes. A verdict that exists is passed or failed by `isApprovable`, so "what
 * counts as approvable" keeps its single definition in the originality gate
 * instead of gaining a second one here.
 */
export function originalityVerdictOf(verdict: OriginalityVerdict | null): CheckVerdict {
  if (verdict === null) return 'not-checked'
  return isApprovable(verdict) ? 'passed' : 'failed'
}

/** One idea, as the gate needs to see it. */
export function gateBriefFor(input: BriefGateInput): GateBrief {
  const completeness = briefCompleteness(input.idea)

  return {
    briefId: input.briefId,
    formatName: input.idea.formatName,
    isComplete: completeness.isComplete,
    evidence: input.evidence,
    profileFit: input.profileFit,
    fact: input.verdicts?.fact ?? 'not-checked',
    originality: originalityVerdictOf(input.idea.originality),
    brand: input.verdicts?.brand ?? 'not-checked',
  }
}

/**
 * Run the guarantee over a report's briefs.
 *
 * The one call a delivery path should need. Order is preserved, so the first
 * qualifying brief for a format represents it — the same stability
 * `checkGuarantee` promises.
 */
export function checkGuaranteeForBriefs(inputs: readonly BriefGateInput[]): GuaranteeOutcome {
  return checkGuarantee(inputs.map(gateBriefFor))
}

/**
 * Which §7.1 components this brief does not carry.
 *
 * Computed from the brief rather than listed, so it cannot fall out of date
 * with `briefCompleteness`. A delivery path uses it to explain *why* a report
 * was held back — "incomplete" on its own sends somebody hunting for a bad
 * brief when the cause is a field missing from every brief.
 */
export function missingComponents(idea: VideoIdea): readonly BriefComponent[] {
  return briefCompleteness(idea).absent
}
