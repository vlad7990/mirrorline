/**
 * The verdict: how two legs and an absence become one `CheckVerdict`.
 *
 * ============================================================================
 * `passed` is the hard case, not `failed`
 * ============================================================================
 *
 * A brand checker is easy to write if `passed` is the default and problems
 * subtract from it. That is also how it becomes worthless: a provider outage,
 * an unparseable reply, a profile with nothing in it and a brief nobody looked
 * at all produce "no problems found", which renders identically to a brief
 * that was examined and cleared.
 *
 * So this file inverts it. **`passed` requires six positive conditions** and
 * every other state is a failure or a non-check:
 *
 * 1. There was brand data to check against (`hasBrandData`).
 * 2. No objective violation.
 * 3. An assessment came back and parsed.
 * 4. It concluded `aligned` — not `uncertain`.
 * 5. It was confident.
 * 6. **It quoted the brief.** An assessment with no evidence is an opinion
 *    about a document it may not have read.
 *
 * And one more, which is the directive's central case: no prohibited term may
 * be left at stance `unclear`. "Never use a prong collar" and "use a prong
 * collar" differ only in meaning, so a checker that could not tell which it
 * read has not checked that brief.
 *
 * ============================================================================
 * Why `not-checked` rather than `failed` for an absence
 * ============================================================================
 *
 * `CheckVerdict` has three values and the gate treats two of them as
 * disqualifying: `brand-check-failed` and `brand-check-not-run` are separate
 * failure codes in `gate.ts`, both fail-closed. So the guarantee outcome is
 * the same either way, and the distinction is for the person reading it.
 *
 * `failed` means **we looked and this brief is wrong** — fix the brief.
 * `not-checked` means **we could not form an opinion** — fix the profile, the
 * provider, or look at it yourself. Collapsing them would send someone to
 * rewrite a perfectly good brief because an API call timed out.
 */

import type { ObjectiveViolation } from './brand-objective'
import type { BrandRequirements } from './brand-requirements'
import { hasBrandData } from './brand-requirements'

import type { CheckVerdict } from '../guarantee/gate'

/**
 * What a brief does *about* a prohibited term.
 *
 * The five meanings the directive names, plus the one a checker must be able
 * to admit. Only `endorsement` is a failure; three of the others are the
 * content a client with a strong method most wants to make.
 */
export type BrandStance =
  | 'endorsement'
  | 'prohibition'
  | 'criticism'
  | 'educational'
  | 'alternative'
  | 'unclear'

export interface StanceFinding {
  /** The prohibited term this is about, as the client wrote it. */
  readonly term: string
  readonly stance: BrandStance
  /** The passage that decided it. Quoted from the brief, never paraphrased. */
  readonly quote: string
  readonly reasoning: string
}

export type AssessmentOutcome = 'aligned' | 'misaligned' | 'uncertain'
export type AssessmentConfidence = 'high' | 'medium' | 'low'

export interface BrandConcern {
  readonly where: string
  readonly quote: string
  readonly concern: string
}

/** The context-aware leg's output, once parsed and validated. */
export interface BrandAssessment {
  readonly outcome: AssessmentOutcome
  readonly confidence: AssessmentConfidence
  /** One per prohibited term the brief mentions. Empty when it mentions none. */
  readonly stances: readonly StanceFinding[]
  readonly concerns: readonly BrandConcern[]
  /**
   * Passages from the brief the assessment actually read.
   *
   * This is the evidence requirement. A reply that reasons about a brief
   * without quoting it cannot be distinguished from a reply about a different
   * brief, so an empty list here can never produce `passed`.
   */
  readonly evidence: readonly string[]
  /** Why, in one or two lines, for the person reading the verdict. */
  readonly rationale: string
}

/** Why a brief did not pass. Typed, so the UI never improvises an explanation. */
export type BrandCheckFailure =
  | 'objective-violation'
  | 'brand-data-missing'
  | 'assessment-missing'
  | 'assessment-misaligned'
  | 'assessment-uncertain'
  | 'stance-unclear'
  | 'low-confidence'
  | 'no-evidence'

export interface BrandCheckResult {
  readonly verdict: CheckVerdict
  readonly violations: readonly ObjectiveViolation[]
  readonly assessment: BrandAssessment | null
  /** Every reason it is not `passed`. Empty exactly when `verdict` is `passed`. */
  readonly failures: readonly BrandCheckFailure[]
  /** True whenever a person has to look. Always true unless `passed`. */
  readonly needsHumanReview: boolean
  /** One line, for the brief's validation record and the studio. */
  readonly summary: string
}

export interface BrandVerdictInput {
  readonly requirements: BrandRequirements
  readonly violations: readonly ObjectiveViolation[]
  /** Null when the assessor did not run, refused, failed, or did not parse. */
  readonly assessment: BrandAssessment | null
}

/**
 * Compose the verdict.
 *
 * Pure, synchronous and total: every combination of inputs maps to exactly one
 * verdict, which is what lets `snapshot.ts` consume it through a synchronous
 * seam while the model call happens outside.
 */
export function brandVerdictFrom(input: BrandVerdictInput): BrandCheckResult {
  const { requirements, violations, assessment } = input
  const failures: BrandCheckFailure[] = []

  if (violations.length > 0) failures.push('objective-violation')
  if (!hasBrandData(requirements)) failures.push('brand-data-missing')

  if (assessment === null) {
    failures.push('assessment-missing')
  } else {
    if (assessment.outcome === 'misaligned') failures.push('assessment-misaligned')
    if (assessment.outcome === 'uncertain') failures.push('assessment-uncertain')
    if (assessment.confidence === 'low') failures.push('low-confidence')
    if (assessment.evidence.length === 0) failures.push('no-evidence')
    if (assessment.stances.some((stance) => stance.stance === 'unclear')) {
      failures.push('stance-unclear')
    }
    // Endorsing something the client refuses to recommend is a brand failure,
    // not an uncertainty — whatever the assessment concluded overall. Recorded
    // as a misalignment so the two cannot disagree.
    if (
      assessment.stances.some((stance) => stance.stance === 'endorsement') &&
      !failures.includes('assessment-misaligned')
    ) {
      failures.push('assessment-misaligned')
    }
  }

  const verdict = verdictFor(failures)

  return {
    verdict,
    violations,
    assessment,
    failures,
    needsHumanReview: verdict !== 'passed',
    summary: summaryFor(verdict, failures, violations, assessment),
  }
}

/**
 * `failed` outranks `not-checked`.
 *
 * A brief with an objective violation *and* a missing assessment is wrong, and
 * saying "could not check" about it would be the softer and less true of the
 * two statements.
 */
const FAILING: readonly BrandCheckFailure[] = ['objective-violation', 'assessment-misaligned']

function verdictFor(failures: readonly BrandCheckFailure[]): CheckVerdict {
  if (failures.some((failure) => FAILING.includes(failure))) return 'failed'
  if (failures.length > 0) return 'not-checked'
  return 'passed'
}

function summaryFor(
  verdict: CheckVerdict,
  failures: readonly BrandCheckFailure[],
  violations: readonly ObjectiveViolation[],
  assessment: BrandAssessment | null,
): string {
  if (verdict === 'passed') {
    const stances = assessment?.stances.length ?? 0
    const mentions =
      stances === 0
        ? 'it mentions none of their prohibited terms'
        : stances === 1
          ? 'its stance on the prohibited term it mentions is on-brand'
          : `its stance on all ${stances} prohibited terms it mentions is on-brand`
    return `Checked against the client's stated method and boundaries: ${mentions}, and no prohibited claim was found.`
  }

  const first = violations[0]
  if (first !== undefined) {
    const rest = violations.length - 1
    return (
      `${first.where} — "${first.quote}": ${first.why}` +
      (rest > 0 ? ` (${rest} more like it.)` : '')
    )
  }

  const endorsement = assessment?.stances.find((stance) => stance.stance === 'endorsement')
  if (endorsement !== undefined) {
    return `This brief advocates for "${endorsement.term}", which the client does not recommend: "${endorsement.quote}"`
  }

  const unclear = assessment?.stances.find((stance) => stance.stance === 'unclear')
  if (unclear !== undefined) {
    return `A person needs to read this: the brief mentions "${unclear.term}" and whether it endorses or warns against it could not be determined.`
  }

  return NOT_CHECKED_REASONS[failures[0] ?? 'assessment-missing']
}

/**
 * One sentence per non-check, written for the person who has to act on it.
 *
 * Every one of them says *what to do*, because "brand check not run" tells a
 * reader nothing they can use.
 */
const NOT_CHECKED_REASONS: Readonly<Record<BrandCheckFailure, string>> = {
  'objective-violation': 'A prohibited claim was found in this brief.',
  'brand-data-missing':
    'There is nothing to check against yet. Add the method, the boundaries or the service list to the brand profile, and this brief can be cleared.',
  'assessment-missing':
    'The brand assessment did not complete, so no opinion was formed. This is a checker problem, not a problem with the brief.',
  'assessment-misaligned': "This brief does not sit inside the client's stated positioning.",
  'assessment-uncertain':
    'The assessment could not reach a conclusion about this brief. A person should read it.',
  'low-confidence':
    'The assessment was not confident enough to stand behind. A person should read it.',
  'no-evidence':
    'The assessment quoted nothing from the brief, so it cannot be relied on. Re-run it, or read the brief yourself.',
  'stance-unclear':
    'The brief mentions something the client does not recommend, and whether it endorses or warns against it could not be determined.',
}
