/**
 * What makes a brand assessment *current* — the binding that lets one paid
 * call be read a hundred times without being made again.
 *
 * ============================================================================
 * The problem this exists to solve
 * ============================================================================
 *
 * `read-report-view.ts` ran the brand check on every render, and said so in its
 * own words: *"one model call per brief, per render. That is the honest cost of
 * a verdict bound to the brief revision rather than cached against a stale
 * one."* The honesty was right; the cost was not. Opening a report, refreshing
 * it, expanding a brief or printing it each billed a fresh assessment of text
 * that had not changed.
 *
 * The same note named the correct fix and the incorrect one:
 *
 * > If it becomes a problem the fix is to move the check into the scan job and
 * > persist the verdict beside its brief — **not** to cache it here, where the
 * > cache key would quietly have to decide what counts as the same brief,
 * > which is the question the identity-keyed seam exists to answer properly.
 *
 * This module answers that question explicitly rather than quietly, which is
 * what makes persistence safe. **The revision is not a cache key invented
 * alongside the data; it is a digest of the exact bytes the paid call saw.**
 *
 * ============================================================================
 * Two revisions, not one, and why they stay separate
 * ============================================================================
 *
 * The assessor is sent exactly two things (`assessmentPrompt`): the brief as
 * labelled passages, and the business in its own words. So there are exactly
 * two ways its answer can go stale, and each gets its own digest:
 *
 * | Digest | Over | Stale when |
 * |---|---|---|
 * | `briefRevision` | `briefAsText(idea)` | the brief's text changes |
 * | `brandRevision` | `requirementsBrief(requirements)` | the client changes their method, boundaries or services |
 *
 * Collapsing them into one hash of the whole prompt would be simpler and
 * strictly worse: a reviewer looking at a stale verdict needs to know *which*
 * of the two moved, because "this brief was edited" and "you changed your
 * stated method" are different sentences that lead to different actions.
 *
 * `policyVersion` is the third leg: our own question changed. Bump
 * `BRAND_VALIDATION_POLICY_VERSION` on any change to `BRAND_SYSTEM`, to
 * `ASSESSMENT_SCHEMA` or to `BRAND_MODEL` — all three change what an answer
 * means, and master §16.1's rule is never to reinterpret an old approval under
 * a new policy silently.
 *
 * ============================================================================
 * Only the paid half is stored. The free half is always recomputed
 * ============================================================================
 *
 * A stored record holds the **assessment** — the model's reply — and nothing
 * else. The deterministic leg (`objectiveViolations`) and the verdict
 * (`brandVerdictFrom`) are recomputed from it on every read.
 *
 * That is deliberate, and it buys two things:
 *
 * - **Tightening our own non-negotiables takes effect immediately**, with no
 *   paid call and no stored-data rewrite. A new objective rule applies to every
 *   stored assessment the next time anybody reads one.
 * - **A stored record cannot hold a verdict that disagrees with the code that
 *   would produce it today.** There is no second source of truth for what
 *   `passed` means.
 *
 * ============================================================================
 * Failures are never stored
 * ============================================================================
 *
 * `assessBrand` returns `null` for a provider error, a timeout, a refusal, a
 * spend cap or an unparseable reply. **None of those is persisted.** Storing a
 * null would freeze a transient failure into a permanent `not-checked`, and
 * every later read would fail closed without anybody deciding to retry.
 *
 * So an absent record means exactly one thing: *this brief, at this revision,
 * has no assessment.* The seam renders that as `not-checked` and the gate
 * refuses it. Fail-closed is preserved by construction rather than by a branch
 * somebody has to remember to write.
 */

import { createHash } from 'node:crypto'

import { objectiveViolations } from './brand-objective'
import type { BrandRequirements } from './brand-requirements'
import { requirementsBrief } from './brand-requirements'
import type { BrandAssessment, BrandCheckResult } from './brand-verdict'
import { brandVerdictFrom } from './brand-verdict'
import { briefAsText } from './brief-text'

import type { VideoIdea } from '../scripts/video-idea'

/**
 * Which version of the question produced a stored answer.
 *
 * Bump on any change to `BRAND_SYSTEM`, `ASSESSMENT_SCHEMA` or `BRAND_MODEL`.
 * `brand-validation.test.ts` digests the assessor's own prompt material and
 * fails if it moves without this constant moving, so the bump is enforced
 * rather than remembered.
 */
export const BRAND_VALIDATION_POLICY_VERSION = '2026-12-01'

/** The three things that together make an assessment current. */
export interface BrandRevision {
  /** Digest of the brief text the assessor was sent. */
  readonly briefRevision: string
  /** Digest of the business's own words the assessor was sent. */
  readonly brandRevision: string
  readonly policyVersion: string
}

/**
 * One stored assessment, as it comes back from wherever it is kept.
 *
 * Deliberately not tied to a table. This module decides what *current* means;
 * a store decides where rows live. Nothing here knows whether a record came
 * from Postgres, a fixture or a test.
 */
export interface StoredBrandAssessment extends BrandRevision {
  readonly assessment: BrandAssessment
}

/** One result per brief, keyed by the exact object that was checked. */
export type BrandCheckResults = ReadonlyMap<VideoIdea, BrandCheckResult>

/**
 * A digest of a string.
 *
 * SHA-256, hex, from `node:crypto` — no dependency, and stable across
 * processes and releases, which a JS object hash or a `JSON.stringify` of a
 * parsed structure would not be. Full length rather than truncated: these are
 * compared for equality and never displayed, so shortening them would trade a
 * property we rely on for bytes nobody is counting.
 */
function digest(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/**
 * The digest of the brief the assessor reads.
 *
 * Over `briefAsText`, which is the *exact* text the prompt carries — not over
 * the `VideoIdea` object. Hashing the object would make the revision sensitive
 * to fields the assessor never sees (`handoff`, `originality`) and insensitive
 * to nothing, so it would invalidate sound assessments for free.
 */
export function briefRevision(idea: VideoIdea): string {
  return digest(briefAsText(idea))
}

/**
 * The digest of the business's own words.
 *
 * Over `requirementsBrief`, for the same reason: it is what the prompt
 * carries. A client editing a field the requirements brief does not include
 * cannot invalidate an assessment that never saw it.
 */
export function brandRevision(requirements: BrandRequirements): string {
  return digest(requirementsBrief(requirements))
}

export function revisionFor(idea: VideoIdea, requirements: BrandRequirements): BrandRevision {
  return {
    briefRevision: briefRevision(idea),
    brandRevision: brandRevision(requirements),
    policyVersion: BRAND_VALIDATION_POLICY_VERSION,
  }
}

/** Whether a stored revision is the one we would produce now. */
export function isCurrent(stored: BrandRevision, current: BrandRevision): boolean {
  return (
    stored.briefRevision === current.briefRevision &&
    stored.brandRevision === current.brandRevision &&
    stored.policyVersion === current.policyVersion
  )
}

/**
 * Why a stored assessment is not being used.
 *
 * Typed, because the reviewer's sentence differs by cause: an edited brief is
 * the brief's own doing, a changed profile is a different conversation, and a
 * policy bump is ours.
 */
export type StalenessReason = 'brief-edited' | 'brand-profile-changed' | 'policy-changed'

/**
 * What changed, for a stored record that is not current.
 *
 * Every reason that applies, in the order a reviewer would want to read them.
 * An empty list means it *is* current.
 */
export function stalenessOf(
  stored: BrandRevision,
  current: BrandRevision,
): readonly StalenessReason[] {
  const reasons: StalenessReason[] = []

  if (stored.briefRevision !== current.briefRevision) reasons.push('brief-edited')
  if (stored.brandRevision !== current.brandRevision) reasons.push('brand-profile-changed')
  if (stored.policyVersion !== current.policyVersion) reasons.push('policy-changed')

  return reasons
}

export interface RehydrateRequest {
  readonly ideas: readonly VideoIdea[]
  readonly requirements: BrandRequirements
  /** Everything stored for this report, in any order. */
  readonly stored: readonly StoredBrandAssessment[]
}

/**
 * Turn stored assessments back into verdicts, without a provider.
 *
 * **This is the read path, and it cannot spend money.** It imports no client,
 * takes no client, and is synchronous — a function that cannot `await` a
 * provider cannot bill for a page view, which is a stronger guarantee than a
 * comment asking nobody to add one.
 *
 * Keyed by object identity on the way out, exactly as `brandCheckSeam`
 * expects: a brief absent from the map gets `not-checked`, so an idea with no
 * current assessment fails closed rather than inheriting a neighbour's pass.
 *
 * A stored record whose revisions do not match is **not used at all** — not
 * downgraded, not shown with a warning, simply not treated as an assessment.
 * `unvalidatedBriefs` is what a surface asks when it wants to say why.
 */
export function brandChecksFromStored(request: RehydrateRequest): BrandCheckResults {
  const { ideas, requirements, stored } = request
  const results = new Map<VideoIdea, BrandCheckResult>()

  for (const idea of ideas) {
    const current = revisionFor(idea, requirements)
    const match = stored.find((record) => isCurrent(record, current))

    // No current assessment is no entry. The seam's own fail-closed branch is
    // then the one that fires, rather than a second one invented here.
    if (match === undefined) continue

    results.set(
      idea,
      brandVerdictFrom({
        requirements,
        // Recomputed, never stored. Our own rules apply as they stand today.
        violations: objectiveViolations(idea, requirements),
        assessment: match.assessment,
      }),
    )
  }

  return results
}

/**
 * A brief with no current assessment, and why.
 *
 * Three states must not look alike, and this is what keeps them apart:
 *
 * - **current** — absent from this list entirely.
 * - **assessed at this text, then something moved** — `staleness` names what.
 *   Re-validation is justified by a change.
 * - **never assessed at this text** — `staleness` is empty. Re-validation is a
 *   first run.
 *
 * The distinction matters because "we paid for this and it went stale" and "we
 * have never paid for this" are different spends with different reasons, and an
 * authorised re-validation has to be able to say which one it is.
 */
export interface UnvalidatedBrief {
  readonly idea: VideoIdea
  readonly revision: BrandRevision
  /** Empty when no record exists for this brief's text at all. */
  readonly staleness: readonly StalenessReason[]
}

export function unvalidatedBriefs(request: RehydrateRequest): readonly UnvalidatedBrief[] {
  const { ideas, requirements, stored } = request

  return ideas.flatMap((idea) => {
    const current = revisionFor(idea, requirements)
    if (stored.some((record) => isCurrent(record, current))) return []

    // Records for this same brief *text*. The brief is the same brief when only
    // the profile or the policy moved underneath it, and that is the case where
    // we can say what changed.
    const sameBrief = stored.filter((record) => record.briefRevision === current.briefRevision)

    // Every such record is stale for the same combination of reasons, because
    // they share this brief revision and differ only in the other two legs. The
    // first is therefore as good as any, and reporting one list rather than one
    // per record is what a reviewer can actually read.
    const previous = sameBrief[0]

    return [
      {
        idea,
        revision: current,
        staleness: previous === undefined ? [] : stalenessOf(previous, current),
      },
    ]
  })
}
