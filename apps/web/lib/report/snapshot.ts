/**
 * The one validated artefact both report surfaces render from.
 *
 * Master §8 wants a report on screen and the same report as a PDF. The obvious
 * implementation gives each surface the stored row and lets each decide what to
 * show — and that is the bug, before it is written: two renderers reading the
 * same row will eventually disagree about whether a brief qualifies, and the
 * one that disagrees generously is the one that ships a report we cannot stand
 * behind.
 *
 * So the snapshot is built **once**, validated **once**, frozen, and handed to
 * both. A surface cannot reach a brief that did not go through here.
 *
 * ============================================================================
 * Why the guarantee is decided at delivery rather than at write time
 * ============================================================================
 *
 * Two reasons, and the first is mechanical.
 *
 * **The handoff identity needs the report id.** §7.1's handoff component is
 * what VIDEO uses to build a manifest after approval, so it has to name a
 * specific report and revision. `writeFirstVideos` runs *before* `writeReport`
 * creates the row, and there is no scan-scoped id in scope either — so at write
 * time there is nothing true to put in it. A random identifier would be an
 * identity that references nothing, which is worse than a null.
 *
 * **And the guarantee is a promise about a delivered report** (master §9.1).
 * Deciding it here means the verdict reflects the rules in force when the
 * client reads it, rather than a verdict frozen by whichever version of the
 * gate happened to be deployed on the day the scan ran. A report written last
 * week is judged by this week's gate, which is the only version we could
 * defend.
 *
 * ============================================================================
 * The verdicts: one real producer, one honest gap
 * ============================================================================
 *
 * `GateBrief` needs four verdicts. Where each comes from:
 *
 * - **completeness** — computed here, from the other ten components. Not
 *   circular: see `completenessVerdictFor`.
 * - **originality** — already on the idea. `screenIdeas` put it there and only
 *   ever stores a passing one, because a failed idea does not become a kept
 *   one.
 * - **fact** — **re-verified here**, and this is a real producer rather than an
 *   assumption. `screenIdeas` refuses any idea whose `fact` is not grounded in
 *   the profile, so a stored idea has passed once; but "it passed when it was
 *   written" is not the same claim as "it is grounded in the profile this
 *   client has now". A client who corrected their price list should not keep a
 *   brief that cites the old one. So `factIsGrounded` runs again, against the
 *   current profile, at delivery.
 * - **brand** — supplied through `brandCheck`, and **there is a producer
 *   now**: `lib/compliance/brand-check.ts` (D165). It runs *outside* this
 *   function, because it calls a model and this has to stay one pure
 *   synchronous pass; `brandCheckSeam` turns its results into the lookup this
 *   takes. `Claim.brandRisk` is still a different object answering a
 *   different question, and is still not it.
 *
 *   **The fail-closed default is unchanged, and must stay that way.** A
 *   caller supplying nothing gets `not-checked` and the gate refuses — which
 *   is what happens with no API key, with an empty brand profile, and for the
 *   sample. A default of `passed` here would be the single most expensive
 *   line in the codebase, because it would make the gate claim a check that
 *   never ran.
 *
 * ============================================================================
 * Frozen, and why deeply
 * ============================================================================
 *
 * A shallow freeze protects the top-level object and leaves every brief and
 * every evidence row writable. The PDF renderer is exactly the kind of code
 * that would "normalise" a date or truncate a title in place, and then the
 * screen and the PDF would differ in a way no test would catch because both
 * read the same mutated object. `deepFreeze` makes that a `TypeError` in
 * development instead.
 */

import { checkGuaranteeForBriefs, type BriefGateInput } from '../guarantee/from-briefs'
import type { CheckVerdict, GuaranteeOutcome } from '../guarantee/gate'
import type { NicheReportFindings } from '../niche-scan/report'
import { briefCompleteness, type BriefComponent } from '../scripts/brief-contract'
import { handoffFor, validationFor } from '../scripts/brief-grounding'
import { factIsGrounded } from '../scripts/fact-check'
import type { VideoIdea } from '../scripts/video-idea'

import { findSyntheticContent, type SyntheticFinding } from './synthetic-guard'

/**
 * The completeness verdict, from the ten components that are not it.
 *
 * `validation` is itself one of the eleven, and it *contains* a completeness
 * verdict — so asking `briefCompleteness` whether a brief is complete in order
 * to fill in the verdict it will then read is circular.
 *
 * Broken by measuring the other ten: an idea that already carries its handoff
 * is complete-but-for-validation when `validation` is the only thing absent.
 * Attaching the record then makes it complete, and the verdict inside it
 * describes the ten it was computed from.
 */
export function completenessVerdictFor(ideaWithHandoff: VideoIdea): CheckVerdict {
  const absent = briefCompleteness(ideaWithHandoff).absent
  if (absent.length === 0) return 'passed'
  if (absent.length === 1 && absent[0] === 'validation') return 'passed'
  return 'failed'
}

/** One brief as the snapshot holds it: the idea, finished, and its gaps. */
export interface SnapshotBrief {
  readonly briefId: string
  readonly idea: VideoIdea
  /** Components still absent after delivery-time derivation. */
  readonly absent: readonly BriefComponent[]
  readonly isComplete: boolean
}

export interface ReportSnapshotInput {
  readonly reportId: string
  readonly niche: string
  readonly findings: NicheReportFindings
  readonly firstVideos: readonly VideoIdea[]
  /** The client's approved facts, for re-verification. `profileFacts(...)`. */
  readonly approvedFacts: readonly string[]
  /** Why this format suits this client, per format name. From the findings. */
  readonly profileFitByFormat?: Readonly<Record<string, string | null>>
  /**
   * The per-brief brand check, when one exists. Omitted means `not-checked`.
   *
   * **A seam rather than an implementation, deliberately.** A brand verdict
   * has to answer "does this brief respect the client's stated boundaries",
   * and the obvious deterministic version — look for an avoid-list term in the
   * brief's text — gets the semantics wrong in a way that matters: a
   * force-free trainer's avoid-list contains "prong collars", and a
   * myth-busting video *about* prong collars is exactly the content they
   * should be making. A substring match cannot tell "use a prong collar" from
   * "never use a prong collar", so it would refuse good briefs and look
   * rigorous doing it.
   *
   * Writing a weak checker to make the gate pass would be worse than having
   * none — so rather than a substring match, the real one reads meaning:
   * `lib/compliance/brand-check.ts` (D165) classifies what a brief *does*
   * about each prohibited term it mentions, and `brandCheckSeam` produces the
   * function this parameter takes.
   *
   * **Omitted still means `not-checked`**, and that is the whole point of the
   * seam: with no API key, with an empty brand profile, or for the sample,
   * the gate refuses. **Only an actual checker may supply this** — a caller
   * passing `() => 'passed'` is claiming a check that never ran, which is the
   * one thing `CheckVerdict` has no value for.
   */
  readonly brandCheck?: (idea: VideoIdea) => CheckVerdict
  /**
   * True when the report is `canned.ts`'s sample.
   *
   * A sample is never publishable, independently of everything else here, and
   * saying so explicitly is cheaper than relying on the synthetic guard
   * catching every `example.com` in it.
   */
  readonly isSample: boolean
}

export interface ReportSnapshot {
  readonly reportId: string
  readonly niche: string
  readonly findings: NicheReportFindings
  readonly briefs: readonly SnapshotBrief[]
  readonly guarantee: GuaranteeOutcome
  readonly isSample: boolean
  /** RD-10 findings. Empty is the only publishable value. */
  readonly synthetic: readonly SyntheticFinding[]
  /**
   * May this be shown to a paying client, or exported?
   *
   * Three independent conditions, all required: the guarantee passed, nothing
   * synthetic is in it, and it is not the sample. Any one of them false blocks
   * both surfaces.
   */
  readonly isPublishable: boolean
}

/** Recursively freeze. See the module note on why shallow is not enough. */
export function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (typeof value !== 'object' || value === null) return value
  if (seen.has(value)) return value
  seen.add(value)

  for (const entry of Object.values(value as Record<string, unknown>)) {
    deepFreeze(entry, seen)
  }

  return Object.freeze(value)
}

interface FinishedBrief {
  readonly idea: VideoIdea
  readonly fact: CheckVerdict
  readonly brand: CheckVerdict
}

/**
 * Finish a brief: mint its handoff, re-verify its fact, record its validation.
 *
 * Order matters. The handoff goes on first, because the completeness verdict is
 * computed from the components *including* it; then the validation record,
 * which is the eleventh.
 */
function finishBrief(
  idea: VideoIdea,
  index: number,
  reportId: string,
  approvedFacts: readonly string[],
  brandCheck: ((idea: VideoIdea) => CheckVerdict) | undefined,
): FinishedBrief {
  const handoff = handoffFor(reportId, index)
  const withHandoff: VideoIdea = { ...idea, handoff }

  // Re-verified against the profile as it is now, not as it was. See the
  // module note: a client who corrected their prices should not keep a brief
  // citing the old ones.
  const fact: CheckVerdict = factIsGrounded(idea.fact, approvedFacts) ? 'passed' : 'failed'

  // A caller that supplies no checker gets `not-checked` and the gate
  // refuses. The producer exists (D165) but it is the caller's to run, so
  // the absence stays traceable to this line rather than buried in a default.
  const brand: CheckVerdict = brandCheck === undefined ? 'not-checked' : brandCheck(idea)

  const originality: CheckVerdict =
    idea.originality === null
      ? 'not-checked'
      : idea.originality.outcome === 'passed'
        ? 'passed'
        : 'failed'

  const withheldReasons =
    fact === 'failed' ? [`the fact "${idea.fact}" is no longer in the client's profile`] : []

  const validation = validationFor({
    completeness: completenessVerdictFor(withHandoff),
    originality,
    fact,
    brand,
    withheldReasons,
  })

  return { idea: { ...withHandoff, validation }, fact, brand }
}

/**
 * Build the snapshot, validate it, freeze it.
 *
 * The only way a brief should reach a customer surface.
 */
export function buildReportSnapshot(input: ReportSnapshotInput): ReportSnapshot {
  const finished = input.firstVideos.map((idea, index) =>
    finishBrief(idea, index, input.reportId, input.approvedFacts, input.brandCheck),
  )

  const gateInputs: readonly BriefGateInput[] = finished.map(({ idea, fact, brand }, index) => ({
    briefId: idea.handoff?.briefId ?? `${input.reportId}:${index}`,
    idea,
    // The evidence the brief carries, already grounded at write time. Given an
    // `evidenceId` here because the gate needs one; the reference itself is
    // untouched. Report-level sources are deliberately NOT borrowed — a brief
    // with no evidence of its own stays a brief with no evidence.
    evidence: (idea.evidence ?? []).map((entry, position) => ({
      ...entry,
      evidenceId: `${idea.handoff?.briefId ?? input.reportId}:ev-${position}`,
    })),
    profileFit: input.profileFitByFormat?.[idea.formatName] ?? null,
    verdicts: { fact, brand },
  }))

  const guarantee = checkGuaranteeForBriefs(gateInputs)

  const briefs: readonly SnapshotBrief[] = finished.map(({ idea }, index) => {
    const completeness = briefCompleteness(idea)
    return {
      briefId: idea.handoff?.briefId ?? `${input.reportId}:${index}`,
      idea,
      absent: completeness.absent,
      isComplete: completeness.isComplete,
    }
  })

  // Run over the briefs and the findings together, because either can carry a
  // fixture artefact and the client sees both.
  const synthetic = findSyntheticContent({
    findings: input.findings,
    briefs: briefs.map((brief) => brief.idea),
  })

  return deepFreeze({
    reportId: input.reportId,
    niche: input.niche,
    findings: input.findings,
    briefs,
    guarantee,
    isSample: input.isSample,
    synthetic,
    isPublishable: guarantee.guaranteePassed && synthetic.length === 0 && !input.isSample,
  })
}

/**
 * Why a snapshot is not publishable, in order, as operator-readable lines.
 *
 * Empty for a publishable snapshot. Built from the snapshot rather than stored
 * alongside it, so it cannot describe a state the snapshot is no longer in.
 */
export function unpublishableReasons(snapshot: ReportSnapshot): readonly string[] {
  const reasons: string[] = []

  if (snapshot.isSample) {
    reasons.push('This is the sample report, which is never delivered as a paid report.')
  }

  // Path-first, because the path is what somebody acts on.
  for (const finding of snapshot.synthetic) {
    reasons.push(`${finding.path}: ${finding.reason} (${finding.value})`)
  }

  if (!snapshot.guarantee.guaranteePassed) {
    reasons.push(
      `The guarantee did not pass: ${snapshot.guarantee.qualifyingFormatCount} qualifying format(s).`,
    )
    for (const brief of snapshot.guarantee.briefs) {
      if (brief.failures.length > 0) {
        reasons.push(`${brief.briefId}: ${brief.failures.join(', ')}`)
      }
    }
  }

  return reasons
}
