/**
 * The Compliance agent's brand check: both legs, one verdict per brief.
 *
 * ============================================================================
 * A capability, not an eighth agent
 * ============================================================================
 *
 * `04_AGENTS_SPEC` names seven agents and Compliance is one of them. This is
 * Compliance acquiring the brand half of its job, so its runs are logged as
 * `agent: 'compliance'` in `agent_runs` and nothing new joins the roster.
 * `agent` is free text in the schema by its own comment, so this needs no
 * migration.
 *
 * ============================================================================
 * Why the model call happens here and not inside the snapshot
 * ============================================================================
 *
 * `snapshot.ts` takes `brandCheck?: (idea) => CheckVerdict` — synchronous, and
 * it has to stay that way. The snapshot is built, validated and deep-frozen in
 * one pass, and it is the single artefact the screen and the PDF both read; an
 * `await` in the middle of that would make "the report" a thing that could
 * differ between two renders of the same report id.
 *
 * So the asynchronous work happens *before* the snapshot. `checkBrandForBriefs`
 * runs the checks and `brandCheckSeam` turns the results into the synchronous
 * lookup the snapshot wants. The lookup is keyed by **object identity** rather
 * than by index or title: the snapshot passes the very `VideoIdea` it was
 * given, so identity is exact, an idea that was never checked gets
 * `not-checked` rather than a neighbour's verdict, and two briefs with the
 * same title — which happens — cannot be confused.
 *
 * Identity is also what binds a verdict to **this** brief revision. Editing a
 * brief produces a new object, which is absent from the map, which is
 * `not-checked`. A stale pass cannot survive an edit, and nothing had to
 * remember to invalidate it.
 *
 * ============================================================================
 * The model is not called when there is nothing to check against
 * ============================================================================
 *
 * A profile with no method, no boundaries and no services yields
 * `brand-data-missing`, and that verdict does not improve by spending money on
 * it. The deterministic leg still runs, because our own non-negotiables apply
 * to every account — so a brief with an invented price is `failed` rather than
 * `not-checked`, which is the more useful of the two things to be told.
 */

import type Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'

import { assessBrand } from './brand-assessor'
import { objectiveViolations } from './brand-objective'
import type { BrandRequirements } from './brand-requirements'
import { brandRequirementsFor, hasBrandData } from './brand-requirements'
import type { BrandCheckResult } from './brand-verdict'
import { brandVerdictFrom } from './brand-verdict'

import type { CheckVerdict } from '../guarantee/gate'
import type { VideoIdea } from '../scripts/video-idea'
import type { ClientProfile } from '../workspace/client-profile'

export interface BrandCheckRequest {
  readonly workspaceId: string
  readonly ideas: readonly VideoIdea[]
  readonly profile: ClientProfile
  /** `profileFacts(profile, niche)` — the list the snapshot re-verifies against. */
  readonly approvedFacts: readonly string[]
  readonly client: Anthropic
  readonly supabase: SupabaseClient
  readonly env: NodeJS.ProcessEnv
  readonly now: Date
}

/** One result per brief, keyed by the exact object that was checked. */
export type BrandCheckResults = ReadonlyMap<VideoIdea, BrandCheckResult>

/**
 * Check every brief.
 *
 * Sequential rather than parallel. Three briefs is the normal case, the spend
 * ledger reads a running month total before each call, and three concurrent
 * calls could each read the same pre-call total and all be allowed past a cap
 * that one of them should have stopped.
 */
export async function checkBrandForBriefs(request: BrandCheckRequest): Promise<BrandCheckResults> {
  const requirements = brandRequirementsFor(request.profile, request.approvedFacts)
  const results = new Map<VideoIdea, BrandCheckResult>()

  for (const idea of request.ideas) {
    results.set(idea, await checkOne(idea, requirements, request))
  }

  return results
}

async function checkOne(
  idea: VideoIdea,
  requirements: BrandRequirements,
  request: BrandCheckRequest,
): Promise<BrandCheckResult> {
  const violations = objectiveViolations(idea, requirements)

  if (!hasBrandData(requirements)) {
    // No assessment attempted, and `null` says so honestly. Spending on a
    // question with no reference answer would buy a confident opinion about
    // nothing.
    return brandVerdictFrom({ requirements, violations, assessment: null })
  }

  const assessment = await assessBrand({
    workspaceId: request.workspaceId,
    idea,
    requirements,
    client: request.client,
    supabase: request.supabase,
    env: request.env,
    now: request.now,
  })

  return brandVerdictFrom({ requirements, violations, assessment })
}

/**
 * The synchronous seam `buildReportSnapshot` consumes.
 *
 * An idea absent from the results gets `not-checked` — the fail-closed answer.
 * That is the right behaviour for the case that matters: a brief added to the
 * list after the checks ran is a brief nobody checked, and it must not inherit
 * a pass from its neighbours.
 */
export function brandCheckSeam(results: BrandCheckResults): (idea: VideoIdea) => CheckVerdict {
  return (idea) => results.get(idea)?.verdict ?? 'not-checked'
}

/** The briefs a person has to look at, with the reason, for the studio. */
export function awaitingHumanReview(
  results: BrandCheckResults,
): readonly { readonly idea: VideoIdea; readonly result: BrandCheckResult }[] {
  return [...results.entries()]
    .filter(([, result]) => result.needsHumanReview)
    .map(([idea, result]) => ({ idea, result }))
}
