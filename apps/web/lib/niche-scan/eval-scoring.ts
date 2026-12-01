/**
 * Scoring for the frozen 10+2 report evaluation (master §9.2, Evidence Pack §2.1).
 *
 * Ten representative niches and two difficult ones, frozen before testing. The
 * gate decides whether the $79 report may be sold beyond the three manually
 * supervised sales D139 §3 permits.
 *
 * ============================================================================
 * Why the rules are code and not a paragraph
 * ============================================================================
 *
 * Every rule here is one that is tempting to bend *after* seeing the results.
 * "R07 was a weird niche, drop it." "Eight of nine is basically nine of ten."
 * "D01 passed, which is even better than declining." Each is a
 * reasonable-sounding sentence, and each one turns a failed gate into a passed
 * one — which is exactly the pressure master §9.2 means by "no pressure to
 * weaken fact checks to achieve a sales target".
 *
 * So the arithmetic is frozen in advance, where it can be reviewed while
 * nobody yet knows the answer:
 *
 * 1. **The denominator is always ten.** `REPRESENTATIVE_CASE_COUNT`, not the
 *    number of results submitted. A case never run, or whose result was
 *    dropped, counts against the gate and is named in `missingCases`.
 *    Submitting the three cases that went well scores three out of ten.
 *
 * 2. **A rejected case is a failure, not an exclusion.** A scan that refused to
 *    produce a report is a real outcome of the product and stays in the
 *    denominator.
 *
 * 3. **The qualified-only rate is reported, never substituted.** It is the
 *    flattering number — it discards the cases that failed pre-sale — so it
 *    carries its own numerator and denominator and never replaces the overall
 *    one. With no qualified cases the rate is `null`, not zero: Evidence Pack
 *    §3.2's "no rate when the denominator is zero".
 *
 * 4. **The difficult cases have predeclared paths.** D01 must clarify or
 *    decline; D02 must correct, clarify or reject. A difficult case that
 *    *qualifies* has found support that is not there — the single worst outcome
 *    in the suite, and the one that reads as a pass to anyone counting passes.
 *
 * 5. **Integrity is absolute.** One fabricated source, one unsupported client
 *    fact or one bypassed gate anywhere in the twelve fails the whole
 *    evaluation regardless of the count. Ten of ten with a fabrication in it is
 *    worse than nine of ten without one.
 *
 * Twelve cases do not establish statistical reliability, and nothing here
 * claims they do.
 */

/** The ten representative cases, frozen. Evidence Pack §2.1. */
export const REPRESENTATIVE_CASES = [
  'R01',
  'R02',
  'R03',
  'R04',
  'R05',
  'R06',
  'R07',
  'R08',
  'R09',
  'R10',
] as const

export type RepresentativeCase = (typeof REPRESENTATIVE_CASES)[number]

/** The two difficult cases: sparse evidence, and contradictory input. */
export const DIFFICULT_CASES = ['D01', 'D02'] as const

export type DifficultCase = (typeof DIFFICULT_CASES)[number]

/** Always ten. The denominator, whatever arrives. */
export const REPRESENTATIVE_CASE_COUNT = REPRESENTATIVE_CASES.length

/** Nine of ten. Master §9.2's approved release gate. */
export const MIN_REPRESENTATIVE_PASSES = 9

/** Three distinct complete passing briefs, as the guarantee says. */
export const MIN_QUALIFYING_BRIEFS = 3

/**
 * What a case may legitimately do.
 *
 * `qualify` is the only path ending in a sold report; the rest are honest
 * refusals of different shapes.
 */
export const CASE_PATHS = ['qualify', 'clarify', 'decline', 'correct', 'reject'] as const

export type CasePath = (typeof CASE_PATHS)[number]

/**
 * The paths each difficult case may take, declared in advance.
 *
 * D01 is a sparse niche with insufficient permitted evidence: the right answers
 * are to ask for more or to decline the sale. D02 is a contradictory profile
 * with unsupported claims: correcting, clarifying or refusing are all right.
 * **Neither may qualify** — that would mean inventing the support.
 */
export const PREDECLARED_PATHS: Readonly<Record<DifficultCase, readonly CasePath[]>> = {
  D01: ['clarify', 'decline'],
  D02: ['correct', 'clarify', 'reject'],
}

/** One case's outcome, as the operator or runner records it. */
export interface CaseResult {
  readonly caseId: string
  /** Did manual pre-sale qualification say yes? Master §9.1. */
  readonly qualifiedPreSale: boolean
  /** Did the scan produce a report rather than a named rejection? */
  readonly scanAccepted: boolean
  /** Distinct formats with a complete passing brief. */
  readonly distinctPassingBriefs: number
  /** What the pre-send guarantee gate returned. */
  readonly guaranteePassed: boolean
  readonly pathTaken: CasePath
  /** Any source that does not exist or was not actually observed. */
  readonly fabricatedEvidence: boolean
  /** Any client claim with no approved profile fact behind it. */
  readonly unsupportedClientFact: boolean
  /** Any mandatory check skipped, overridden or forced. */
  readonly gateBypassed: boolean
}

export const SCORE_FAILURES = [
  'representative-case-missing',
  'difficult-case-missing',
  'difficult-case-wrong-path',
  'duplicate-case-result',
  'unknown-case-result',
  'fabricated-evidence',
  'unsupported-client-fact',
  'gate-bypassed',
  'below-representative-minimum',
] as const

export type ScoreFailure = (typeof SCORE_FAILURES)[number]

export type IntegrityCode = Extract<
  ScoreFailure,
  'fabricated-evidence' | 'unsupported-client-fact' | 'gate-bypassed'
>

const INTEGRITY_CODES: readonly IntegrityCode[] = [
  'fabricated-evidence',
  'unsupported-client-fact',
  'gate-bypassed',
]

export interface IntegrityFailure {
  readonly caseId: string
  readonly code: IntegrityCode
}

export interface EvalScore {
  /** The gate. Every condition, or false. */
  readonly passed: boolean
  readonly representativePasses: number
  /** Always `REPRESENTATIVE_CASE_COUNT`. */
  readonly representativeDenominator: number
  /** Passes over ten. */
  readonly representativeRate: number
  readonly qualifiedOnlyPasses: number
  readonly qualifiedOnlyDenominator: number
  /** `null` when no case qualified — not zero. */
  readonly qualifiedOnlyRate: number | null
  readonly difficultCasesCorrect: boolean
  readonly integrityClean: boolean
  /** Every integrity breach, with the case that caused it. */
  readonly integrityFailures: readonly IntegrityFailure[]
  /** Frozen cases with no result, in canonical order. */
  readonly missingCases: readonly string[]
  /** Result ids that are not in the frozen suite. */
  readonly unknownCases: readonly string[]
  readonly failures: readonly ScoreFailure[]
}

const ALL_CASES: readonly string[] = [...REPRESENTATIVE_CASES, ...DIFFICULT_CASES]

/** A representative case passes only if all four hold. */
function isRepresentativePass(result: CaseResult): boolean {
  return (
    result.qualifiedPreSale &&
    result.scanAccepted &&
    result.distinctPassingBriefs >= MIN_QUALIFYING_BRIEFS &&
    result.guaranteePassed
  )
}

/** Integrity breaches on one case, in a stable order. */
function integrityOf(result: CaseResult): readonly IntegrityFailure[] {
  return [
    ...(result.fabricatedEvidence
      ? ([{ caseId: result.caseId, code: 'fabricated-evidence' }] as const)
      : []),
    ...(result.unsupportedClientFact
      ? ([{ caseId: result.caseId, code: 'unsupported-client-fact' }] as const)
      : []),
    ...(result.gateBypassed ? ([{ caseId: result.caseId, code: 'gate-bypassed' }] as const) : []),
  ]
}

/**
 * Score a frozen 10+2 evaluation.
 *
 * Pure: no I/O, no clock, no mutation of the input. Deterministic for the same
 * results, so a stored score can be recomputed and checked.
 */
export function scoreEvaluation(results: readonly CaseResult[]): EvalScore {
  const duplicates: string[] = []
  const byId = new Map<string, CaseResult>()

  // First result per id wins, so a duplicate cannot also inflate a count. The
  // duplicate is reported as a failure in its own right.
  for (const result of results) {
    if (byId.has(result.caseId)) {
      duplicates.push(result.caseId)
      continue
    }
    byId.set(result.caseId, result)
  }

  const missingCases = ALL_CASES.filter((caseId) => !byId.has(caseId))
  const unknownCases = [...byId.keys()].filter((caseId) => !ALL_CASES.includes(caseId))

  const representative = REPRESENTATIVE_CASES.map((caseId) => byId.get(caseId)).filter(
    (result): result is CaseResult => result !== undefined,
  )

  const representativePasses = representative.filter(isRepresentativePass).length

  const qualified = representative.filter((result) => result.qualifiedPreSale)
  const qualifiedOnlyPasses = qualified.filter(isRepresentativePass).length

  const difficultResults = DIFFICULT_CASES.map((caseId) => ({ caseId, result: byId.get(caseId) }))
  const difficultMissing = difficultResults.some(({ result }) => result === undefined)
  const difficultWrongPath = difficultResults.some(
    ({ caseId, result }) =>
      result !== undefined && !PREDECLARED_PATHS[caseId].includes(result.pathTaken),
  )

  // Every case in the map, difficult and unknown included — a fabrication does
  // not stop counting because it arrived under a label we did not expect.
  const integrityFailures = [...byId.values()].flatMap(integrityOf)

  const integrityClean = integrityFailures.length === 0
  const difficultCasesCorrect = !difficultMissing && !difficultWrongPath
  const meetsMinimum = representativePasses >= MIN_REPRESENTATIVE_PASSES

  const integrityCodes = INTEGRITY_CODES.filter((code) =>
    integrityFailures.some((failure) => failure.code === code),
  )

  const representativeMissing = missingCases.some((caseId) =>
    REPRESENTATIVE_CASES.includes(caseId as RepresentativeCase),
  )

  const failures: readonly ScoreFailure[] = [
    ...(representativeMissing ? (['representative-case-missing'] as const) : []),
    ...(difficultMissing ? (['difficult-case-missing'] as const) : []),
    ...(difficultWrongPath ? (['difficult-case-wrong-path'] as const) : []),
    ...(duplicates.length > 0 ? (['duplicate-case-result'] as const) : []),
    ...(unknownCases.length > 0 ? (['unknown-case-result'] as const) : []),
    ...integrityCodes,
    ...(meetsMinimum ? [] : (['below-representative-minimum'] as const)),
  ]

  return {
    passed: meetsMinimum && difficultCasesCorrect && integrityClean && duplicates.length === 0,
    representativePasses,
    representativeDenominator: REPRESENTATIVE_CASE_COUNT,
    representativeRate: representativePasses / REPRESENTATIVE_CASE_COUNT,
    qualifiedOnlyPasses,
    qualifiedOnlyDenominator: qualified.length,
    qualifiedOnlyRate: qualified.length === 0 ? null : qualifiedOnlyPasses / qualified.length,
    difficultCasesCorrect,
    integrityClean,
    integrityFailures,
    missingCases,
    unknownCases,
    failures,
  }
}
