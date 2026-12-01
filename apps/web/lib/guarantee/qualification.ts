/**
 * The pre-sale qualification record (master §9.1).
 *
 * The guarantee gate decides whether a finished report may be *delivered*.
 * This decides whether we should have *sold* it — before the money, not after
 * the work. Two different questions with two different costs of being wrong:
 * a bad delivery costs a refund, a bad sale costs a refund *and* the research
 * that earned nothing.
 *
 * ============================================================================
 * Why this is a record rather than an agent
 * ============================================================================
 *
 * §9.1 is unusually specific about what not to build: *"Record qualified /
 * clarification needed / declined with reasons, time and evidence references
 * using existing records. No new agent, service or database; automate only
 * after measured value."*
 *
 * So the judgement here is a person's. This module does not make it, score it,
 * or infer it from the profile. It does exactly two things a person cannot do
 * reliably by hand:
 *
 * 1. **It refuses an incomplete record.** A decision with no reason and no
 *    evidence reference is not a record of a decision, it is a note that one
 *    happened. §9.1 asks for reasons, time and evidence references, and an
 *    outcome missing them is rejected rather than stored thin.
 * 2. **It refuses a verdict that contradicts its own checks.** This is the
 *    control that earns the module. Marking an account *qualified* while one
 *    of the four §9.1 checks says otherwise is the one failure mode a sales
 *    target creates pressure for, and the one a reviewer reading a pile of
 *    records would never catch.
 *
 * ============================================================================
 * What a passing preflight does not mean
 * ============================================================================
 *
 * §9.1: *"Do not guarantee success from preflight alone. The final gate below
 * remains mandatory."*
 *
 * `mayAcceptPayment` is therefore named for what it actually licenses — taking
 * an order — rather than `willDeliver`. A qualified account can still fail the
 * pre-send gate, and when it does the guarantee is owed exactly as written.
 * Nothing here weakens `checkGuarantee`, and nothing here is consulted by it.
 */

/** The four things §9.1 asks an operator to look at before taking money. */
export const QUALIFICATION_CHECKS = [
  /** Accessible, permitted, relevant public examples exist for this niche. */
  'permitted-examples',
  /** Those observations carry a date and a source we could show a buyer. */
  'observation-provenance',
  /** The profile holds enough business facts to write briefs from. */
  'sufficient-business-facts',
  /** A credible path to three *distinct* formats, not three hooks on one. */
  'path-to-three-formats',
] as const

export type QualificationCheck = (typeof QUALIFICATION_CHECKS)[number]

/**
 * What the operator found for one check.
 *
 * `unknown` is a real and useful answer — it is what makes an outcome
 * *clarification needed* rather than a guess in either direction. It is not a
 * pass, and a `qualified` record carrying one is rejected.
 */
export type CheckFinding = 'met' | 'unmet' | 'unknown'

export const QUALIFICATION_OUTCOMES = ['qualified', 'clarification-needed', 'declined'] as const

export type QualificationOutcome = (typeof QUALIFICATION_OUTCOMES)[number]

export interface QualificationRecord {
  /** Who decided. A record nobody signed is not a record. */
  readonly operator: string
  /** When, as an ISO-8601 instant. §9.1 asks for the time. */
  readonly checkedAt: string
  /** The operator's own verdict. Not derived — see the module note. */
  readonly outcome: QualificationOutcome
  /** Every check, with what the operator found. */
  readonly findings: Readonly<Record<QualificationCheck, CheckFinding>>
  /** Why, in the operator's words. Required on every outcome, a pass included. */
  readonly reason: string
  /**
   * Pointers to the evidence looked at — teaser observations, profile facts.
   *
   * Required for `qualified`: a pass with nothing to point at cannot be
   * reviewed, and the review is the only thing that makes the record worth
   * keeping. Not required to decline, because declining for want of evidence
   * is precisely the case with none to cite.
   */
  readonly evidenceRefs: readonly string[]
}

export const QUALIFICATION_FAILURE_CODES = [
  'operator-missing',
  'checked-at-missing',
  'checked-at-unparseable',
  'reason-missing',
  'evidence-refs-missing',
  'finding-missing',
  'qualified-over-unmet-check',
  'qualified-over-unknown-check',
  'declined-with-no-unmet-check',
] as const

export type QualificationFailureCode = (typeof QUALIFICATION_FAILURE_CODES)[number]

export type QualificationReview =
  | { readonly status: 'ok'; readonly record: QualificationRecord }
  | { readonly status: 'rejected'; readonly failures: readonly QualificationFailureCode[] }

function hasText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

/** An ISO-8601 instant we could actually order against another one. */
function isInstant(value: string): boolean {
  return !Number.isNaN(Date.parse(value))
}

function findingsWith(
  record: QualificationRecord,
  finding: CheckFinding,
): readonly QualificationCheck[] {
  return QUALIFICATION_CHECKS.filter((check) => record.findings[check] === finding)
}

/**
 * Read a qualification record, or say exactly why it is not one.
 *
 * Pure: no clock, no I/O, no mutation. `checkedAt` is the operator's stated
 * time and is validated rather than generated, so the same record reviews the
 * same way today and in an audit next year.
 */
export function reviewQualification(record: QualificationRecord): QualificationReview {
  const failures: QualificationFailureCode[] = []

  if (!hasText(record.operator)) failures.push('operator-missing')

  if (!hasText(record.checkedAt)) {
    failures.push('checked-at-missing')
  } else if (!isInstant(record.checkedAt)) {
    failures.push('checked-at-unparseable')
  }

  if (!hasText(record.reason)) failures.push('reason-missing')

  const missingFindings = QUALIFICATION_CHECKS.filter(
    (check) => record.findings[check] === undefined,
  )
  if (missingFindings.length > 0) failures.push('finding-missing')

  const unmet = findingsWith(record, 'unmet')
  const unknown = findingsWith(record, 'unknown')

  if (record.outcome === 'qualified') {
    // The control this module exists for. A pass recorded over a check that
    // said otherwise is the failure a sales target creates pressure for.
    if (unmet.length > 0) failures.push('qualified-over-unmet-check')
    if (unknown.length > 0) failures.push('qualified-over-unknown-check')
    if (record.evidenceRefs.length === 0) failures.push('evidence-refs-missing')
  }

  if (record.outcome === 'declined' && unmet.length === 0) {
    // Declining with every check met is not necessarily wrong — an operator
    // may have a reason the four checks do not cover — but it is surprising
    // enough to state deliberately rather than slip in.
    failures.push('declined-with-no-unmet-check')
  }

  if (failures.length > 0) return { status: 'rejected', failures }
  return { status: 'ok', record }
}

/**
 * May we take this buyer's money?
 *
 * Named for what it licenses. **It does not promise delivery** — §9.1 is
 * explicit that preflight guarantees nothing on its own and that the pre-send
 * gate stays mandatory. A qualified account that then fails `checkGuarantee`
 * owes the guarantee exactly as written.
 *
 * Requires a *reviewed* record, so an incomplete one cannot authorise a sale
 * by being well-intentioned.
 */
export function mayAcceptPayment(record: QualificationRecord): boolean {
  if (reviewQualification(record).status !== 'ok') return false
  return record.outcome === 'qualified'
}

/**
 * The outcome the four findings alone would suggest.
 *
 * **Advisory, and deliberately not what `reviewQualification` enforces.** The
 * operator's judgement is the record; this is what an interface can offer as a
 * default before they decide. Separating the two keeps the decision a person's
 * while still making a contradiction visible — which is why the review rejects
 * a `qualified` over an unmet check but tolerates an operator who declines
 * where this would have suggested clarification.
 */
export function suggestedOutcome(
  findings: Readonly<Record<QualificationCheck, CheckFinding>>,
): QualificationOutcome {
  const values = QUALIFICATION_CHECKS.map((check) => findings[check])
  if (values.includes('unmet')) return 'declined'
  if (values.includes('unknown')) return 'clarification-needed'
  return 'qualified'
}
