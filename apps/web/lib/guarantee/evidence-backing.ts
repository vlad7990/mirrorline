/**
 * Would a report's **evidence** carry the guarantee, holding the other checks
 * aside?
 *
 * ============================================================================
 * Why this exists, and the exact question EV-4 could not answer
 * ============================================================================
 *
 * EV-4 (1 December 2026) ran three live dog-trainer scans. All three produced
 * three complete briefs, and all three retained evidence references through
 * grounding. Two of the three — runs #2 and #3 — reported `examples=0/0`: no
 * accepted *content example*, and the thin-evidence caveat shown.
 *
 * The obvious reading is that those two reports could not have been
 * guarantee-eligible, because `gate.ts` requires a `post_observation` per
 * qualifying brief and an accepted example is where observations come from.
 * **That reading is wrong, or at least unproven.** A brief's citable set is
 * built in `first-videos.ts` from *both* the report's examples (always
 * `kind: 'post'`) and its research sources — and a research source carries its
 * own `kind`, which `report.ts` allows to be `'post'`. So a report with zero
 * accepted examples can still hand a brief a post-class source, and that
 * brief can still qualify.
 *
 * Nothing in the evaluation summary distinguished those two worlds. It printed
 * `evidence ref(s) kept` as one unclassified total, which is equally
 * consistent with three qualifying observations and three published guides.
 *
 * This module is the instrument that tells them apart.
 *
 * ============================================================================
 * Why it calls the gate instead of reimplementing it
 * ============================================================================
 *
 * The temptation is to count `classification === 'post_observation'` here and
 * be done. That would duplicate a rule that already exists in exactly one
 * place — and the gate's rule is subtler than a count: an observation with no
 * stated `relevance` does **not** support a brief, because a bare link proves
 * a post exists without arguing that it suits this client. Two copies of that
 * subtlety is one copy too many, and the copy in a measurement tool is the one
 * that silently drifts.
 *
 * So the measurement runs `checkGuarantee` itself, over briefs whose evidence
 * is real and whose **other verdicts are forced to `passed`**. What comes back
 * is the gate's own verdict on the evidence dimension alone.
 *
 * ============================================================================
 * What `wouldQualifyOnEvidence` does and does not mean
 * ============================================================================
 *
 * It is **not** the guarantee verdict, and it must never be reported as one.
 * Forcing fact, originality, brand and completeness to `passed` deliberately
 * removes four real ways a report fails. A delivered report's actual status
 * comes from `buildReportSnapshot`, which supplies the true verdicts.
 *
 * It answers one narrower question: *if every other check had passed, would
 * the evidence have been enough?* That is the question an evaluation needs,
 * because it separates "the research found nothing citable" from "a downstream
 * check failed" — two diagnoses with completely different fixes, which a single
 * `guaranteePassed: false` conflates.
 */

import type { VideoIdea } from '../scripts/video-idea'

import {
  checkGuarantee,
  MIN_QUALIFYING_FORMATS,
  type BriefEvidence,
  type EvidenceClass,
  type GateBrief,
  type GateFailureCode,
} from './gate'

/** The evidence-only failure codes, in the order `failureCodes` reports them. */
const EVIDENCE_CODES: readonly GateFailureCode[] = [
  'evidence-guidance-only',
  'evidence-missing',
  'evidence-not-relevant',
]

/** What the evidence alone says about a report's guarantee prospects. */
export interface EvidenceBacking {
  /** Briefs measured. A brief with null evidence is measured, not skipped. */
  readonly briefs: number
  /** References classified `post_observation`, across every brief. */
  readonly postObservations: number
  /** References classified `industry_guidance`. */
  readonly guidanceRefs: number
  /** References classified `unavailable`, which the gate discards outright. */
  readonly unavailableRefs: number
  /**
   * Briefs whose evidence clears the gate's evidence rule.
   *
   * Not the same as `postObservations > 0` per brief: an observation with no
   * stated relevance does not support anything.
   */
  readonly postBackedBriefs: number
  /** Distinct `formatName`s among those briefs. The number the guarantee counts. */
  readonly distinctPostBackedFormats: number
  /**
   * Whether the evidence dimension alone would reach `MIN_QUALIFYING_FORMATS`.
   *
   * **Not the guarantee verdict.** See the module note: the other four checks
   * are forced to `passed` to isolate this one.
   */
  readonly wouldQualifyOnEvidence: boolean
  /** The distinct evidence failure codes seen, deduplicated and sorted. */
  readonly failureCodes: readonly GateFailureCode[]
}

/**
 * Brief format names that match no format the report actually analysed.
 *
 * A brief says "The myth" and the report's `top_formats` holds only "The
 * correction": the reader meets a brief built on a format they cannot look
 * up, and any distinct-format count that counts it is counting something the
 * document does not contain. Neither list is wrong on its own, which is why
 * nothing caught it — they are produced by different legs of the scan.
 *
 * Sorted and deduplicated so a run summary is comparable between runs. Empty
 * is the healthy answer.
 */
export function unresolvedFormatNames(
  ideas: readonly VideoIdea[],
  formatNames: readonly string[],
): readonly string[] {
  const known = new Set(formatNames.map((name) => name.trim()).filter((name) => name !== ''))

  return [
    ...new Set(
      ideas.map((idea) => idea.formatName.trim()).filter((name) => name !== '' && !known.has(name)),
    ),
  ].sort()
}

/** Give each reference the `evidenceId` the gate needs, changing nothing else. */
function gateEvidence(idea: VideoIdea, index: number): readonly BriefEvidence[] {
  return (idea.evidence ?? []).map((entry, position) => ({
    evidenceId: `measure-${index}:ev-${position}`,
    sourceRef: entry.sourceRef,
    classification: entry.classification,
    relevance: entry.relevance,
  }))
}

/**
 * One brief as the gate sees it, with every dimension but evidence held open.
 *
 * `isComplete: true` is deliberate, and it is why the result is named
 * `wouldQualifyOnEvidence` rather than anything stronger: a run reports brief
 * completeness separately, and letting an incomplete brief fail here would
 * report `brief-incomplete` to a caller who asked about evidence.
 */
function evidenceOnlyBrief(idea: VideoIdea, index: number): GateBrief {
  return {
    briefId: `measure-${index}`,
    formatName: idea.formatName,
    isComplete: true,
    evidence: gateEvidence(idea, index),
    profileFit: 'Held aside by the evidence-only measurement.',
    fact: 'passed',
    originality: 'passed',
    brand: 'passed',
  }
}

function countClass(ideas: readonly VideoIdea[], wanted: EvidenceClass): number {
  return ideas.reduce(
    (sum, idea) =>
      sum + (idea.evidence ?? []).filter((entry) => entry.classification === wanted).length,
    0,
  )
}

/**
 * Measure the evidence dimension of a report's briefs.
 *
 * Pure: the input is read and never written, so a caller can measure a frozen
 * snapshot's briefs without defensive copying.
 */
export function measureEvidenceBacking(ideas: readonly VideoIdea[]): EvidenceBacking {
  const outcome = checkGuarantee(ideas.map(evidenceOnlyBrief))

  const qualifying = outcome.briefs.filter((brief) => brief.qualifies)
  const postBackedFormats = new Set(
    qualifying.map((brief) => {
      const index = Number(brief.briefId.replace('measure-', ''))
      return ideas[index]?.formatName ?? brief.briefId
    }),
  )

  const seen = new Set<GateFailureCode>()
  for (const brief of outcome.briefs) {
    for (const code of brief.failures) {
      if (EVIDENCE_CODES.includes(code)) seen.add(code)
    }
  }

  return {
    briefs: ideas.length,
    postObservations: countClass(ideas, 'post_observation'),
    guidanceRefs: countClass(ideas, 'industry_guidance'),
    unavailableRefs: countClass(ideas, 'unavailable'),
    postBackedBriefs: qualifying.length,
    distinctPostBackedFormats: postBackedFormats.size,
    wouldQualifyOnEvidence: postBackedFormats.size >= MIN_QUALIFYING_FORMATS,
    failureCodes: EVIDENCE_CODES.filter((code) => seen.has(code)),
  }
}
