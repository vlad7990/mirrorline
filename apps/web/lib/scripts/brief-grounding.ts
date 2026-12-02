/**
 * Where a brief's new components stop being the model's word for it.
 *
 * `brief-fields.ts` parses the seven §7.1 components. Parsing establishes that
 * a field is *well formed* and nothing more: a syntactically perfect citation
 * to a post that does not exist parses cleanly. This file is the half that
 * decides what we are willing to put in front of a paying customer.
 *
 * Three jobs, in the order the pipeline needs them:
 *
 * 1. **Ground what the model claimed** — evidence references against the
 *    sources we actually hold, fact references against the approved profile.
 * 2. **Derive what the model must not write** — restrictions, from the
 *    profile's own avoid-list; validation, from our own verdicts; handoff, from
 *    an identity we mint.
 * 3. Hand the caller a result it can attach to an idea.
 *
 * ============================================================================
 * Why grounding drops rather than flags (RD-10)
 * ============================================================================
 *
 * RD-10: no synthetic evidence, source, observation date, case identifier or
 * fixture artifact may enter a customer-publishable report or PDF. The
 * tempting implementation is to keep an ungrounded reference and mark it
 * `unverified`, because that preserves information.
 *
 * It is the wrong call, for a reason the predecessor project demonstrated: a
 * flagged citation still renders as a citation. It occupies the same row, with
 * the same link, and the flag is one attribute that a PDF template, a summary
 * view or a careless refactor can drop. The only representation that cannot
 * leak is absence.
 *
 * So an invented source is **removed**, and its removal is *counted* —
 * `GroundingReport` carries what was dropped so the run can log it and the
 * report can say "two references were discarded as unverifiable" rather than
 * quietly showing three where the model wrote five. Information about the
 * fabrication is preserved; the fabrication is not.
 *
 * ============================================================================
 * Why the classification is corrected from our record, never the model's
 * ============================================================================
 *
 * The gate counts `post_observation` toward a qualifying brief and treats
 * `industry_guidance` as an opinion. A model that labels a blog post
 * `post_observation` would, unchecked, manufacture a qualifying observation out
 * of a guide.
 *
 * So the class is not taken from the model at all once we have matched the
 * reference: it is read off **our** record of that source (`kind: 'post'` vs
 * `'guide'`). The model's label only ever applied to references we matched
 * nothing for — and those are dropped.
 *
 * ============================================================================
 * No dates are minted here, deliberately
 * ============================================================================
 *
 * Nothing in this file produces an observation date. RD-10 names synthetic
 * observation dates specifically, because `eval-fixtures.ts` now derives
 * plausible ones and a derived date is indistinguishable from a real one once
 * it is a string in a column. A brief's dates can only come from the source
 * row it was grounded against.
 */

import type { ClientProfile } from '../workspace/client-profile'

import type {
  BriefClientFacts,
  BriefEvidenceRef,
  BriefHandoff,
  BriefRestrictions,
  BriefValidation,
} from './brief-fields'
import { factIsGrounded } from './fact-check'

/**
 * A source we really hold, as the grounder needs to see it.
 *
 * Built by the caller from the report's examples and sources, rather than
 * imported from `niche-scan/report.ts`, so the script agents do not take a
 * dependency on the scan's report shape to answer a question about citations.
 */
export interface HeldSource {
  readonly url: string
  /** `post` is an observation we found; `guide` is published advice. */
  readonly kind: 'post' | 'guide'
}

/**
 * A URL reduced to what identifies it.
 *
 * Protocol, a leading `www.`, host case and a trailing slash carry no meaning.
 * **Path and query are kept**: on Instagram and TikTok the path *is* the post,
 * and collapsing queries would let two distinct sources match each other.
 */
export function normaliseSourceRef(ref: string): string {
  const trimmed = ref.trim().toLowerCase()
  if (trimmed.length === 0) return ''

  const withoutProtocol = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
  const withoutWww = withoutProtocol.replace(/^www\./, '')
  const withoutFragment = withoutWww.split('#')[0] ?? ''

  return withoutFragment.replace(/\/+$/, '')
}

/** What grounding kept, and what it refused. */
export interface GroundingReport<T> {
  readonly kept: readonly T[]
  /**
   * What was dropped, verbatim.
   *
   * Kept so a run can log the fabrication and a report can count it. This is
   * the audit record; it is never rendered as a citation.
   */
  readonly dropped: readonly T[]
}

/**
 * Keep only the evidence references pointing at a source we hold, and take the
 * classification from our record rather than the model's claim.
 */
export function groundEvidence(
  refs: readonly BriefEvidenceRef[],
  held: readonly HeldSource[],
): GroundingReport<BriefEvidenceRef> {
  const index = new Map(held.map((source) => [normaliseSourceRef(source.url), source]))

  const kept: BriefEvidenceRef[] = []
  const dropped: BriefEvidenceRef[] = []

  for (const ref of refs) {
    const match = index.get(normaliseSourceRef(ref.sourceRef))
    if (match === undefined) {
      dropped.push(ref)
      continue
    }

    kept.push({
      ...ref,
      // Our record, not the model's label. See the module note.
      classification: match.kind === 'post' ? 'post_observation' : 'industry_guidance',
    })
  }

  return { kept, dropped }
}

/** Grounded client facts, with the references that did not survive. */
export interface GroundedClientFacts extends GroundingReport<string> {
  readonly clientFacts: BriefClientFacts
}

/**
 * Keep only the fact references actually in the approved profile.
 *
 * `factIsGrounded` is reused rather than reimplemented — it is the function
 * D133 fixed after three of a real client's own facts were refused by naive
 * substring containment, and a second notion of "grounded" would reintroduce
 * exactly that bug one field over.
 */
export function groundFactRefs(
  facts: BriefClientFacts,
  approved: readonly string[],
): GroundedClientFacts {
  const kept: string[] = []
  const dropped: string[] = []

  for (const ref of facts.factRefs) {
    if (factIsGrounded(ref, approved)) kept.push(ref)
    else dropped.push(ref)
  }

  return {
    kept,
    dropped,
    clientFacts: { ...facts, factRefs: kept },
  }
}

/**
 * The consent position on a client-filmed brief.
 *
 * Fixed text, because it is a fixed fact: these briefs ask the client to film
 * themselves and their own authorised subjects. Non-negotiables 1 and 5 — only
 * client-owned material, no face swaps, likeness only with a stored consent
 * record.
 */
export const CLIENT_FILMED_CONSENT =
  'The client films their own footage, with people and animals they are authorised to record. No third-party footage, no face swaps, and no voice or likeness cloning.'

/**
 * The AI-disclosure constraint.
 *
 * Non-negotiable 4: AI scenes are always labelled, in the UI and on the
 * platform. Stated on the brief so the obligation travels with the instruction
 * rather than living only in our policy documents.
 */
export const AI_DISCLOSURE_NOTE =
  'Any AI-generated or AI-assisted scene must be labelled as such, both in the studio and on the platform when published.'

/**
 * §7.1 Restrictions, from the profile.
 *
 * Derived, never asked for. The avoid-list is the client's own; the other two
 * lines are standing policy. A model restating a constraint it is being
 * constrained by would paraphrase it, and a paraphrased avoid-list is weaker
 * than the one the client wrote.
 */
export function restrictionsFor(profile: ClientProfile): BriefRestrictions {
  return {
    avoid: profile.avoid,
    consent: CLIENT_FILMED_CONSENT,
    aiDisclosure: AI_DISCLOSURE_NOTE,
  }
}

/** The verdicts a brief's validation record is assembled from. */
export interface ValidationInput {
  readonly completeness: BriefValidation['completeness']
  readonly originality: BriefValidation['originality']
  readonly fact: BriefValidation['fact']
  readonly brand: BriefValidation['brand']
  readonly withheldReasons?: readonly string[]
}

/**
 * §7.1 Validation, from our checks.
 *
 * A pass-through rather than a computation, on purpose: every verdict here is
 * decided by the gate that owns it, and this function's only job is to put the
 * four in one record. Deciding any of them here would be a second opinion that
 * could disagree with the first.
 */
export function validationFor(input: ValidationInput): BriefValidation {
  return {
    completeness: input.completeness,
    originality: input.originality,
    fact: input.fact,
    brand: input.brand,
    withheldReasons: input.withheldReasons ?? [],
  }
}

/** The first version of any brief. Bumped by a revision, never by a rerun. */
export const FIRST_BRIEF_VERSION = 1

/**
 * §7.1 Handoff, minted from the report it belongs to.
 *
 * `reportId:index` rather than a random identifier: it is stable across a
 * re-read of the same report, which is what makes an approval reference mean
 * something later, and it needs no new storage to stay unique.
 *
 * `approvalRef` is null. VIDEO builds a manifest "only after plan approval",
 * and a freshly written brief has none — filling this at creation time would
 * hand VIDEO its own permission.
 */
export function handoffFor(reportId: string, index: number): BriefHandoff {
  return {
    briefId: `${reportId}:${index}`,
    version: FIRST_BRIEF_VERSION,
    approvalRef: null,
  }
}
