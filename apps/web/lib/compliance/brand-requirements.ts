/**
 * What a brief has to respect, assembled from what the client actually told us.
 *
 * ============================================================================
 * Why this is a separate type from `ClientProfile`
 * ============================================================================
 *
 * `ClientProfile` is what the client typed. This is that, read as a set of
 * *requirements* — and the distinction carries the one rule the brand check
 * cannot get wrong: **an empty profile is not a compliant profile.**
 *
 * A checker handed a profile with no method, no avoid list and no services has
 * nothing to check against. The tempting behaviour is to find no problems and
 * return `passed`, which reads identically to a brief that was examined and
 * cleared. `hasBrandData` exists so the caller has to tell those apart, and
 * `brandVerdictFrom` refuses to pass the second case.
 *
 * ============================================================================
 * The claim rules are ours, not the client's
 * ============================================================================
 *
 * Two sources feed a brand verdict:
 *
 * 1. **The client's own boundaries** — `method`, `avoid`, their services and
 *    prices. These vary per account and are the reason a brand check cannot be
 *    a fixed rule list.
 * 2. **Our non-negotiables** (`CLAUDE.md` 4, 5, 7) — no guarantees of views or
 *    followers, no fabricated social proof, AI scenes always labelled. These
 *    apply to every account whatever the profile says, so they are not read
 *    off the profile and cannot be waived by one. They live in
 *    `brand-objective.ts`.
 *
 * That second set is why a profile with no data still gets the deterministic
 * pass: there is always something to check, even when there is nothing
 * client-specific. It is also why that pass alone is never a `passed` verdict.
 */

import type { ClientProfile } from '../workspace/client-profile'

/**
 * The client-specific half of what a brief must respect.
 *
 * Every field is nullable or possibly-empty, because every field is something
 * the client may not have told us. Nothing here is inferred from the niche: a
 * guess about a boundary is worse than a recorded absence, because the absence
 * is what sends the brief to a person.
 */
export interface BrandRequirements {
  /** The trading name, when told. Used to judge whether claims are about them. */
  readonly brandName: string | null
  /** Where they work. A brief promising nationwide service contradicts "Austin". */
  readonly serviceArea: string | null
  /** How they work, in their words. The positioning a brief has to sit inside. */
  readonly method: string | null
  /**
   * What their method rules out.
   *
   * **These are prohibitions on recommending, not on mentioning.** A force-free
   * trainer's list contains "prong collars"; a video explaining why never to
   * use one is the content they most want to make. Nothing in this module
   * treats the presence of one of these strings as a failure — that is the
   * whole reason the context-aware leg exists.
   */
  readonly prohibited: readonly string[]
  /** Service names and prices, as approved. A brief may not invent either. */
  readonly offers: readonly string[]
  /**
   * The facts a claim may rest on. `profileFacts(profile, niche)`.
   *
   * Used by the objective layer to tell a true credential from an invented
   * one: "certified behaviourist" is a violation unless the client said it.
   */
  readonly approvedFacts: readonly string[]
}

/**
 * Build the requirement set.
 *
 * `approvedFacts` is passed in rather than derived here, because the caller
 * already has it — the snapshot re-verifies facts against the same list, and
 * two derivations of the same thing is how they drift apart.
 */
export function brandRequirementsFor(
  profile: ClientProfile,
  approvedFacts: readonly string[],
): BrandRequirements {
  return {
    brandName: nonEmpty(profile.brandName),
    serviceArea: nonEmpty(profile.serviceArea),
    method: nonEmpty(profile.method),
    prohibited: profile.avoid.map((term) => term.trim()).filter((term) => term.length > 0),
    offers: profile.services
      .flatMap((service) => [service.name, service.price])
      .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0),
    approvedFacts: approvedFacts.filter((fact) => fact.trim().length > 0),
  }
}

/**
 * Is there enough here to brand-check a brief against?
 *
 * **The bar is a stated boundary or a stated positioning**, not merely a name.
 * A workspace that has typed only "Maya Torres Coaching" has told us what they
 * are called and nothing about what they stand for; a checker that cleared a
 * brief against that would be certifying an opinion it never formed.
 *
 * `offers` counts because a price list constrains what a brief may promise,
 * which is a real thing to check against.
 */
export function hasBrandData(requirements: BrandRequirements): boolean {
  return (
    requirements.method !== null ||
    requirements.prohibited.length > 0 ||
    requirements.offers.length > 0
  )
}

/** The requirements as the assessor reads them. Absent sections are omitted. */
export function requirementsBrief(requirements: BrandRequirements): string {
  const lines: string[] = []

  if (requirements.brandName !== null) lines.push(`Business name: ${requirements.brandName}`)
  if (requirements.serviceArea !== null) lines.push(`Where they work: ${requirements.serviceArea}`)
  if (requirements.method !== null) {
    lines.push(`Their method and positioning, in their words: ${requirements.method}`)
  }
  if (requirements.prohibited.length > 0) {
    lines.push(
      'They do not recommend these, and a brief must never advocate for them — ' +
        'though explaining, criticising or offering alternatives to them is squarely ' +
        'on-brand: ' +
        requirements.prohibited.join('; '),
    )
  }
  if (requirements.offers.length > 0) {
    lines.push(`Their approved services and prices: ${requirements.offers.join('; ')}`)
  }

  // Omitted rather than sent as "none". A model reads "none" as an instruction
  // about something, and there is nothing here to instruct about.
  return lines.join('\n')
}

function nonEmpty(value: string | null): string | null {
  if (value === null) return null
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}
