/**
 * The $79 report's pre-send guarantee gate (master §9.1).
 *
 * One sentence is sold to the client, and this module is the only thing that
 * decides whether we kept it:
 *
 * > MirrorLine will identify at least three evidence-backed content formats
 * > tailored to your business, each accompanied by a complete, ready-to-film
 * > brief, or we will refund your $79.
 *
 * ============================================================================
 * Why this is a pure function with no database in it
 * ============================================================================
 *
 * The gate is the last thing that runs before a paid report is sent, which
 * makes it the worst possible place for an I/O failure to be interpreted as a
 * pass. So it takes a list of already-assembled briefs with their verdicts
 * already on them, and returns a decision. Reading the briefs, writing the
 * outcome and acting on `refundIntent` are somebody else's job; deciding is
 * this one's, and it cannot fail for a reason unrelated to the decision.
 *
 * That split is also what makes every rule below testable without a scan.
 *
 * ============================================================================
 * Four rules, and the reason each one is a rule
 * ============================================================================
 *
 * 1. **Distinct formats, not repeated hooks.** SC-06. Three hooks of one
 *    pattern is one format with three openings, and selling it as three would
 *    be the easiest way to pass this gate without doing the work. Counted
 *    conservatively — see `isSameFormat`.
 *
 * 2. **"Evidence-backed" is not satisfiable by guidance alone.** Master §6.3
 *    is explicit: a generic industry guide is somebody's opinion, and an
 *    opinion is not evidence that a format is working. A qualifying brief
 *    needs at least one observed public post, with a stated reason it is
 *    relevant to *this* client.
 *
 * 3. **An unrun check is never a clean one.** D126's rule, carried here: a
 *    `not-checked` verdict fails exactly like a `failed` one, with its own
 *    code so the two stay distinguishable in a log. A gate that treated
 *    silence as approval would pass hardest in precisely the situation where
 *    the checking machinery is broken.
 *
 * 4. **Fewer than three fails closed.** Master §9.1: no delivery as a
 *    successful paid report, `refundIntent` set, and no override anywhere in
 *    this file. There is deliberately no `force` argument.
 *
 * ============================================================================
 * The one open owner decision
 * ============================================================================
 *
 * Master §6.3 leaves the *minimum* evidence sufficiency to Vlad: "confirm
 * minimum source/evidence sufficiency (e.g., what qualifies as an
 * evidence-backed format without comparative metrics)". Until he does,
 * `MIN_SUPPORTING_OBSERVATIONS` is **1**, the strictest reading the rest of
 * the architecture supports — one real observed post, relevance stated. If he
 * raises it, that constant is the only thing that changes, and
 * `GUARANTEE_POLICY_VERSION` must change with it so stored outcomes still say
 * which rules judged them.
 */

import { saysTheSameAs } from '../scripts/video-idea'

/**
 * The approved guarantee, verbatim, from one place.
 *
 * Master §8.3 and §9 both require this rendered from a shared constant rather
 * than from editable copy: it is the legal-sensitive sentence the refund
 * obligation attaches to, and a paraphrase in a sales kit or a Stripe product
 * description would be a different promise. `gate.test.ts` asserts the exact
 * string, so an "improvement" to the wording fails the suite rather than the
 * customer.
 */
export const GUARANTEE_TEXT =
  'MirrorLine will identify at least three evidence-backed content formats tailored to your business, each accompanied by a complete, ready-to-film brief, or we will refund your $79.'

/**
 * Which version of these rules judged an outcome.
 *
 * Stored alongside every decision. A report delivered in December judged by
 * November's rules has to stay auditable under November's rules — master §16.1
 * calls the general version of this "never reinterpret an old approval under a
 * new policy silently". Bump on any change to the thresholds or the codes.
 */
export const GUARANTEE_POLICY_VERSION = '2026-11-30'

/** Three. The number in the sentence and the number in the gate, once. */
export const MIN_QUALIFYING_FORMATS = 3

/**
 * How many relevant observed posts a format needs. See the module note on the
 * open owner decision before changing it.
 */
export const MIN_SUPPORTING_OBSERVATIONS = 1

/**
 * How a piece of evidence was obtained, mapped from master §6.3.
 *
 * - `post_observation` — a public post we actually found and described.
 * - `industry_guidance` — a published guide or agency write-up. An opinion.
 * - `unavailable` — we looked and could not get it. Recorded so the absence is
 *   visible, and it counts as evidence of nothing.
 */
export const EVIDENCE_CLASSES = ['post_observation', 'industry_guidance', 'unavailable'] as const

export type EvidenceClass = (typeof EVIDENCE_CLASSES)[number]

/** One source behind one brief. A pointer and a description, never the work. */
export interface BriefEvidence {
  readonly evidenceId: string
  /** The source URL or provider reference. */
  readonly sourceRef: string
  readonly classification: EvidenceClass
  /**
   * Why this source supports *this* format for *this* client.
   *
   * Required for an observation to count. A bare link proves a post exists; it
   * does not argue that the pattern suits a force-free dog trainer in Austin,
   * and the gate is checking the second thing.
   */
  readonly relevance: string | null
}

/**
 * What a check said, with no fourth option meaning "probably fine".
 *
 * `not-checked` is a real, common state — a report written before a gate
 * existed has no verdict — and it is not a pass.
 */
export type CheckVerdict = 'passed' | 'failed' | 'not-checked'

/** A brief as the gate needs to see it. */
export interface GateBrief {
  readonly briefId: string
  /** The reusable pattern's name. The thing distinctness is counted on. */
  readonly formatName: string
  /** Whether every component of the master §7.1 brief contract is present. */
  readonly isComplete: boolean
  readonly evidence: readonly BriefEvidence[]
  /** The stated fit to the approved profile, or `null` if none was given. */
  readonly profileFit: string | null
  readonly fact: CheckVerdict
  readonly originality: CheckVerdict
  readonly brand: CheckVerdict
}

/**
 * Every way a brief can fail to qualify. Codes, not sentences.
 *
 * Safe to log and to store: no client prose, no model output, no secrets. The
 * sentences a writer reads are built from these elsewhere, so the audit record
 * and the UI copy cannot drift apart.
 */
export const GATE_FAILURE_CODES = [
  'brief-incomplete',
  'format-name-missing',
  'evidence-missing',
  'evidence-guidance-only',
  'evidence-not-relevant',
  'profile-fit-missing',
  'fact-check-failed',
  'fact-check-not-run',
  'originality-failed',
  'originality-not-run',
  'brand-check-failed',
  'brand-check-not-run',
] as const

export type GateFailureCode = (typeof GATE_FAILURE_CODES)[number]

export interface BriefOutcome {
  readonly briefId: string
  readonly formatName: string
  /** Did this brief pass its own checks? Independent of what else was found. */
  readonly qualifies: boolean
  /** Every objection, not just the first. Empty when it qualified. */
  readonly failures: readonly GateFailureCode[]
  /**
   * Is this the brief representing its format in the count?
   *
   * Separate from `qualifies` on purpose. "Already represented" is not a
   * fault, and a report that merged the two would tell a writer to fix a brief
   * that is perfectly good.
   */
  readonly countedAsFormat: boolean
  /** The brief this one repeats the format of, if any. */
  readonly sameFormatAs: string | null
}

export interface GuaranteeOutcome {
  readonly guaranteePassed: boolean
  readonly qualifyingFormatCount: number
  /** One brief id per distinct qualifying format, in the order given. */
  readonly qualifyingBriefIds: readonly string[]
  readonly briefs: readonly BriefOutcome[]
  /**
   * True whenever the guarantee failed.
   *
   * **Intent, and nothing more.** It records that the refund process is owed;
   * it moves no money and calls no payment API. Master §9.1: "do not claim
   * 'refunded' before confirmation."
   */
  readonly refundIntent: boolean
  readonly policyVersion: string
  readonly minimumRequired: number
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * Does this observation actually support a format?
 *
 * Both halves are required: a reference somebody can check, and a reason it is
 * relevant. An observation missing either is reported as
 * `evidence-not-relevant` — one code covering "no reason given" and "no source
 * to check", because what is missing in both cases is the part that would let
 * a reader audit the claim.
 */
function isSupportingObservation(evidence: BriefEvidence): boolean {
  if (evidence.classification !== 'post_observation') return false
  return hasText(evidence.sourceRef) && hasText(evidence.relevance)
}

/** Every failure code for one evidence list, in a stable order. */
function evidenceFailures(evidence: readonly BriefEvidence[]): readonly GateFailureCode[] {
  const usable = evidence.filter((entry) => entry.classification !== 'unavailable')
  if (usable.length === 0) return ['evidence-missing']

  const observations = usable.filter((entry) => entry.classification === 'post_observation')
  if (observations.length === 0) return ['evidence-guidance-only']

  const supporting = observations.filter(isSupportingObservation)
  if (supporting.length < MIN_SUPPORTING_OBSERVATIONS) return ['evidence-not-relevant']

  return []
}

/** The two codes one named check can produce. */
function checkFailures(
  verdict: CheckVerdict,
  failedCode: GateFailureCode,
  notRunCode: GateFailureCode,
): readonly GateFailureCode[] {
  if (verdict === 'passed') return []
  return verdict === 'failed' ? [failedCode] : [notRunCode]
}

/** Everything wrong with one brief, judged on its own. */
function failuresFor(brief: GateBrief): readonly GateFailureCode[] {
  return [
    ...(brief.isComplete ? [] : (['brief-incomplete'] as const)),
    ...(hasText(brief.formatName) ? [] : (['format-name-missing'] as const)),
    ...evidenceFailures(brief.evidence),
    ...(hasText(brief.profileFit) ? [] : (['profile-fit-missing'] as const)),
    ...checkFailures(brief.fact, 'fact-check-failed', 'fact-check-not-run'),
    ...checkFailures(brief.originality, 'originality-failed', 'originality-not-run'),
    ...checkFailures(brief.brand, 'brand-check-failed', 'brand-check-not-run'),
  ]
}

/**
 * Are these two format names the same pattern?
 *
 * Reuses `saysTheSameAs`, which normalises case and punctuation and then asks
 * whether either name contains the other. The containment half is the
 * important one: "The correction" and "The correction, coach on camera" are
 * one pattern written twice, and a gate that counted them as two would be
 * fooled by a rename.
 *
 * **The error is deliberately one-sided.** Containment occasionally merges two
 * formats a person would call distinct, which undercounts and can only ever
 * fail a guarantee that should have passed. The opposite error — two names for
 * one pattern counted twice — would pass a guarantee that should have failed,
 * and that one reaches a paying client.
 */
function isSameFormat(name: string, other: string): boolean {
  return saysTheSameAs(name, other)
}

/**
 * Decide whether the guarantee is met, and say exactly why not.
 *
 * Pure: no I/O, no clock, no mutation of the input. Order is preserved
 * throughout, so the first qualifying brief for a format is the one that
 * represents it — which makes the result stable for the same input and
 * reviewable against the report a client was actually sent.
 */
export function checkGuarantee(briefs: readonly GateBrief[]): GuaranteeOutcome {
  const judged = briefs.map((brief) => ({ brief, failures: failuresFor(brief) }))

  /** Representatives, in order. One per distinct qualifying format. */
  const representatives: { readonly briefId: string; readonly formatName: string }[] = []

  const outcomes: readonly BriefOutcome[] = judged.map(({ brief, failures }) => {
    if (failures.length > 0) {
      return {
        briefId: brief.briefId,
        formatName: brief.formatName,
        qualifies: false,
        failures,
        countedAsFormat: false,
        sameFormatAs: null,
      }
    }

    const existing = representatives.find((taken) =>
      isSameFormat(brief.formatName, taken.formatName),
    )

    if (existing) {
      return {
        briefId: brief.briefId,
        formatName: brief.formatName,
        qualifies: true,
        failures: [],
        countedAsFormat: false,
        sameFormatAs: existing.briefId,
      }
    }

    representatives.push({ briefId: brief.briefId, formatName: brief.formatName })

    return {
      briefId: brief.briefId,
      formatName: brief.formatName,
      qualifies: true,
      failures: [],
      countedAsFormat: true,
      sameFormatAs: null,
    }
  })

  const qualifyingBriefIds = representatives.map((taken) => taken.briefId)
  const qualifyingFormatCount = qualifyingBriefIds.length
  const guaranteePassed = qualifyingFormatCount >= MIN_QUALIFYING_FORMATS

  return {
    guaranteePassed,
    qualifyingFormatCount,
    qualifyingBriefIds,
    briefs: outcomes,
    refundIntent: !guaranteePassed,
    policyVersion: GUARANTEE_POLICY_VERSION,
    minimumRequired: MIN_QUALIFYING_FORMATS,
  }
}
