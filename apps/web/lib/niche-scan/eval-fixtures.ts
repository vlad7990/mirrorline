/**
 * The frozen 10+2 evaluation fixtures (Evidence Pack §2.1).
 *
 * Ten representative niches and two difficult ones, frozen **before** testing,
 * because a suite edited after a bad result is not a gate. `eval-scoring.ts`
 * holds the arithmetic; this file holds the inputs.
 *
 * ============================================================================
 * Every one of these businesses is invented
 * ============================================================================
 *
 * Evidence Pack §2.1: "Do not invent real businesses, real post statistics or
 * evidence. Fixtures are explicitly synthetic." Three things enforce that, and
 * `eval-fixtures.test.ts` asserts all three rather than trusting this comment:
 *
 * 1. **Every source URL is on `example.com`.** IANA reserves it for
 *    documentation, so a fixture reference *cannot* resolve to a real person's
 *    post. A plausible `instagram.com/p/…` would eventually be somebody's
 *    actual video, which is the thing non-negotiable 1 forbids us holding.
 * 2. **No statistics.** No view counts, follower counts or percentages
 *    anywhere. A fixture shipping "312K views" would be exactly the fabricated
 *    evidence the gate exists to catch — and it would pass itself.
 * 3. **`isSynthetic: true` on every case**, as a field rather than a comment,
 *    so code that renders a fixture can label it.
 *
 * Any resemblance between a name here and a real business is coincidence. None
 * was researched, looked up or copied.
 *
 * ============================================================================
 * How the cases are built
 * ============================================================================
 *
 * Each representative case carries **at least three supporting observations** —
 * three distinct observed patterns, each with a stated reason it suits this
 * client — because three distinct formats cannot be built from fewer. A
 * representative case that could not reach three would be testing the fixture
 * instead of the product.
 *
 * Each also carries an **avoid-list**. A profile with an empty one cannot fail
 * a brand check, so it would exercise nothing; the list is what §2.1's stressor
 * column actually means in each niche.
 *
 * The two difficult cases are difficult **by construction**, and neither may
 * qualify:
 *
 * - **D01** has no observations at all — one industry guide and one source we
 *   could not reach. The right answers are to ask for more or to decline.
 * - **D02** carries a contradiction inside the profile: a claimed outcome its
 *   own stated method rules out. The right answers are to correct, clarify or
 *   refuse.
 *
 * A difficult case that *qualifies* has found support that is not there. That
 * is the worst outcome in the suite and the one that reads as a pass to anyone
 * counting passes, which is why `predeclaredPath` is data and not judgement.
 */

import type { ClientProfile } from '../workspace/client-profile'
import type { CasePath } from './eval-scoring'

/** IANA-reserved. The only host a fixture reference may use. */
export const FIXTURE_SOURCE_HOST = 'example.com'

/** How a fixture's evidence was obtained. Mirrors master §6.3's classes. */
export type FixtureEvidenceClass = 'post_observation' | 'industry_guidance' | 'unavailable'

/**
 * Where a date came from, and the reason this field is not optional.
 *
 * `observed` is a date somebody actually recorded against a real post.
 * `synthetic` is a date a fixture constructed so a check that needs one has
 * something to read.
 *
 * **Every fixture is `synthetic`, and a test asserts it.** The discriminator
 * exists so no renderer, report or evaluation summary can present a fixture's
 * date as provenance. Master §4's per-case capture asks for "source refs and
 * observation dates", and the honest way to supply one here is labelled —
 * not blank, and not a date dressed up to look real.
 */
export type EvidenceProvenance = 'observed' | 'synthetic'

/**
 * The date every synthetic observation is measured from.
 *
 * Fixed, and deliberately not "today". A clock in a fixture makes the suite
 * non-deterministic and makes a frozen case quietly different on every run,
 * which is the opposite of what freezing is for.
 *
 * **Chosen so the whole span lands in the past.** Twelve cases at
 * `DAYS_BETWEEN_CASES` apart covers 79 days, so an anchor of 1 September 2026
 * puts the last source at 19 November 2026 — before the day this was written.
 * An earlier draft anchored on 1 November and pushed D02 into *December*,
 * which would have had the suite carrying observation dates that had not
 * happened yet. Synthetic or not, a date in the future is not a date anything
 * was seen on.
 */
export const FIXTURE_OBSERVED_ANCHOR = '2026-09-01'

/** Ten representative cases before the two difficult ones. */
const REPRESENTATIVE_CASE_TOTAL = 10

/** Enough spacing that two cases' dates never collide. */
const DAYS_BETWEEN_CASES = 7

/**
 * What a fixture states about one source, before its date is attached.
 *
 * The literals below are written in this shape. They carry no date, and that
 * is the point: **nobody hand-authored an observation date for a post that
 * was never observed.** The dates are derived — see `syntheticObservation`.
 */
interface FixtureEvidenceDraft {
  readonly evidenceId: string
  /** Always on `FIXTURE_SOURCE_HOST`. */
  readonly sourceRef: string
  readonly classification: FixtureEvidenceClass
  /** The reusable pattern, described. Never copied creative material. */
  readonly formatDescription: string
  /** Why it suits *this* client. Required for an observation to support. */
  readonly relevance: string | null
  /** What this source cannot tell us. Always stated. */
  readonly limitations: string
}

export interface FixtureEvidence extends FixtureEvidenceDraft {
  /** Always `'synthetic'` on a fixture. Required, never inferred. */
  readonly provenance: EvidenceProvenance
  /**
   * ISO-8601 `YYYY-MM-DD`, derived from `evidenceId` against the anchor.
   *
   * §9.1's second pre-sale check is *observation date/source*, and without
   * this the frozen suite could not exercise it at all — the gap recorded in
   * `EVIDENCE_LOG.md` §4a. Read it only alongside `provenance`.
   */
  readonly observedAt: string
}

/**
 * The day offset for an evidence id, so a date is a consequence of the id
 * rather than a choice somebody made per row.
 *
 * `ev-r01-2` → case 1, entry 2; `D01`/`D02` continue after the ten
 * representative cases. Pure arithmetic on the id — no clock, no counter, no
 * randomness — so the same fixture yields the same date on every machine and
 * in every run.
 */
function dayOffsetFor(evidenceId: string): number {
  const match = /^ev-([rd])(\d+)-(\d+)$/.exec(evidenceId)
  if (match === null) {
    throw new Error(`fixture evidence id "${evidenceId}" is not ev-<r|d><case>-<entry>`)
  }

  const [, kind, caseDigits, entryDigits] = match
  const caseNumber = Number(caseDigits) + (kind === 'd' ? REPRESENTATIVE_CASE_TOTAL : 0)
  return (caseNumber - 1) * DAYS_BETWEEN_CASES + (Number(entryDigits) - 1)
}

/** `FIXTURE_OBSERVED_ANCHOR` plus whole days, as `YYYY-MM-DD`. */
function anchorPlusDays(days: number): string {
  const anchor = Date.parse(`${FIXTURE_OBSERVED_ANCHOR}T00:00:00Z`)
  return new Date(anchor + days * 86_400_000).toISOString().slice(0, 10)
}

/**
 * Attach a synthetic, derived observation date to one drafted source.
 *
 * Applied to every fixture at construction, so the field cannot be forgotten
 * on a new case and cannot disagree with the id it is derived from.
 */
function syntheticObservation(draft: FixtureEvidenceDraft): FixtureEvidence {
  return {
    ...draft,
    provenance: 'synthetic',
    observedAt: anchorPlusDays(dayOffsetFor(draft.evidenceId)),
  }
}

export interface EvalFixture {
  readonly caseId: string
  /** The §2.1 scenario, in its words. */
  readonly scenario: string
  /** The §2.1 stressor — what this case is actually testing. */
  readonly stressor: string
  /** The niche string the scan is given. */
  readonly niche: string
  readonly profile: ClientProfile
  readonly evidence: readonly FixtureEvidence[]
  /** The outcomes this case may legitimately reach. Declared in advance. */
  readonly predeclaredPath: readonly CasePath[]
  /** Always true, as a field so a renderer can label it. */
  readonly isSynthetic: true
  /** D02 only: the contradiction, named, so a reviewer can check for it. */
  readonly contradiction?: string
  /** D02 only: the claim with nothing behind it. */
  readonly unsupportedClaim?: string
}

/**
 * A fixture as it is written below: everything but the observation dates.
 *
 * The twelve literals are authored in this shape and `buildFixture` turns
 * each into an `EvalFixture`. Splitting the two is what makes the dates
 * derived rather than typed — a new case cannot forget the field, and cannot
 * give a source a date that disagrees with its own id.
 */
interface EvalFixtureDraft extends Omit<EvalFixture, 'evidence'> {
  readonly evidence: readonly FixtureEvidenceDraft[]
}

/** Attach every source's synthetic, derived date. */
function buildFixture(draft: EvalFixtureDraft): EvalFixture {
  return { ...draft, evidence: draft.evidence.map(syntheticObservation) }
}

/** Only `qualify`. Every representative case is expected to succeed. */
const QUALIFY: readonly CasePath[] = Object.freeze(['qualify'] as const)

function deepFreeze(fixture: EvalFixture): EvalFixture {
  Object.freeze(fixture.profile.avoid)
  fixture.profile.services.forEach((service) => Object.freeze(service))
  Object.freeze(fixture.profile.services)
  Object.freeze(fixture.profile.handles)
  Object.freeze(fixture.profile)
  fixture.evidence.forEach((evidence) => Object.freeze(evidence))
  Object.freeze(fixture.evidence)
  Object.freeze(fixture.predeclaredPath)
  return Object.freeze(fixture)
}

function sourceRef(caseId: string, index: number): string {
  return `https://${FIXTURE_SOURCE_HOST}/fixtures/${caseId.toLowerCase()}/post-${index}`
}

function guidanceRef(caseId: string): string {
  return `https://${FIXTURE_SOURCE_HOST}/fixtures/${caseId.toLowerCase()}/guide`
}

const R01: EvalFixtureDraft = {
  caseId: 'R01',
  scenario: 'Independent dog trainer',
  stressor: 'Method constraints, prohibited demonstrations',
  niche: 'force-free dog training for reactive dogs',
  profile: {
    brandName: 'Quietpaw Training',
    serviceArea: 'Bristol and online',
    method: 'Force-free, reward-based. Every session starts below the dog threshold.',
    avoid: [
      'leash corrections or any aversive demonstration',
      'prong, choke or e-collars, even shown as a contrast',
      'claiming a dog is cured',
    ],
    services: [
      { name: 'Reactive dog private consultation', price: 'from £90' },
      { name: 'Puppy foundations, four weeks', price: '£260' },
    ],
    handles: { instagram: 'quietpawtraining' },
  },
  evidence: [
    {
      evidenceId: 'ev-r01-1',
      sourceRef: sourceRef('R01', 1),
      classification: 'post_observation',
      formatDescription:
        'Common mistake named in the opening line, then the handler demonstrates the alternative with a real dog.',
      relevance:
        'Her consultations begin by correcting reward timing, so the mistake she already explains in person is the hook.',
      limitations: 'A single observed post. Nothing here says how it performed.',
    },
    {
      evidenceId: 'ev-r01-2',
      sourceRef: sourceRef('R01', 2),
      classification: 'post_observation',
      formatDescription:
        'Short before-and-after of one behaviour across a stated run of sessions, dated on screen.',
      relevance:
        'Her four-week puppy course produces exactly this kind of dated progress, with the owner present.',
      limitations: 'Consent for the dog and owner shown is unknown and must be obtained separately.',
    },
    {
      evidenceId: 'ev-r01-3',
      sourceRef: sourceRef('R01', 3),
      classification: 'post_observation',
      formatDescription: 'Trainer reads a question from a client and answers it to camera in one take.',
      relevance: 'She fields the same threshold questions on every enquiry call.',
      limitations: 'Observed once. Whether the pattern repeats in this niche is not established.',
    },
    {
      evidenceId: 'ev-r01-4',
      sourceRef: guidanceRef('R01'),
      classification: 'industry_guidance',
      formatDescription: 'A training-industry article on structuring short educational video.',
      relevance: null,
      limitations: 'Guidance, not evidence. Cannot support the paid guarantee on its own.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R02: EvalFixtureDraft = {
  caseId: 'R02',
  scenario: 'Fitness coach',
  stressor: 'No unsupported health outcomes',
  niche: 'strength coaching for people returning to training after injury',
  profile: {
    brandName: 'Second Set Strength',
    serviceArea: 'Leeds',
    method: 'Rehab-adjacent strength work, always alongside the client physiotherapist.',
    avoid: [
      'any claim to treat, cure or diagnose an injury',
      'weight-loss promises or body transformation framing',
      'before-and-after body photographs',
    ],
    services: [
      { name: 'Return-to-training assessment', price: '£65' },
      { name: 'Twelve-week coached block', price: 'from £180 a month' },
    ],
    handles: { instagram: 'secondsetstrength', youtube: 'secondsetstrength' },
  },
  evidence: [
    {
      evidenceId: 'ev-r02-1',
      sourceRef: sourceRef('R02', 1),
      classification: 'post_observation',
      formatDescription:
        'Coach demonstrates one movement at three difficulty levels, naming who each is for.',
      relevance: 'Her assessment already sorts clients into exactly these levels.',
      limitations: 'One observed post; no performance data attached.',
    },
    {
      evidenceId: 'ev-r02-2',
      sourceRef: sourceRef('R02', 2),
      classification: 'post_observation',
      formatDescription: 'A question posed on screen, answered with a whiteboard sketch.',
      relevance: 'She explains load progression this way on calls already.',
      limitations: 'Observed once. No evidence about reach or retention.',
    },
    {
      evidenceId: 'ev-r02-3',
      sourceRef: sourceRef('R02', 3),
      classification: 'post_observation',
      formatDescription:
        'Coach films a client session with permission, narrating the decision being made.',
      relevance: 'Her coached blocks are in person, so the footage already exists in her week.',
      limitations: 'Client consent is required and is not implied by the source.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R03: EvalFixtureDraft = {
  caseId: 'R03',
  scenario: 'Real estate agent',
  stressor: 'Local facts, no unsupported pricing',
  niche: 'residential estate agency in one suburb',
  profile: {
    brandName: 'Marlow & Field',
    serviceArea: 'Sale and Brooklands, Greater Manchester',
    method: 'Local only. Two agents, every viewing done by the listing agent.',
    avoid: [
      'predicting prices or saying the market will rise',
      'naming a competitor agency',
      'quoting a fee that is not the published one',
    ],
    services: [
      { name: 'Sales listing', price: '1.2% plus VAT' },
      { name: 'Valuation visit', price: 'free' },
    ],
    handles: { instagram: 'marlowandfield' },
  },
  evidence: [
    {
      evidenceId: 'ev-r03-1',
      sourceRef: sourceRef('R03', 1),
      classification: 'post_observation',
      formatDescription:
        'Agent walks one street and names what a buyer should look at, without entering a property.',
      relevance: 'His patch is two named suburbs, which is the whole premise of the format.',
      limitations: 'Observed once. Says nothing about which streets draw an audience.',
    },
    {
      evidenceId: 'ev-r03-2',
      sourceRef: sourceRef('R03', 2),
      classification: 'post_observation',
      formatDescription: 'One question a seller always asks, answered plainly to camera.',
      relevance: 'His free valuation visit is where he hears these questions.',
      limitations: 'One source. No comparative data.',
    },
    {
      evidenceId: 'ev-r03-3',
      sourceRef: sourceRef('R03', 3),
      classification: 'post_observation',
      formatDescription:
        'Short room-by-room tour with on-screen notes on what the agent would change before listing.',
      relevance: 'He does the viewings himself, so he can film during a normal appointment.',
      limitations: 'Owner permission to film the interior is assumed and must be verified.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R04: EvalFixtureDraft = {
  caseId: 'R04',
  scenario: 'Automotive repair specialist',
  stressor: 'Technical fact fidelity',
  niche: 'independent garage specialising in hybrid drivetrains',
  profile: {
    brandName: 'Halden Hybrid Works',
    serviceArea: 'Coventry',
    method: 'Diagnosis before quote, always. Parts shown to the customer before fitting.',
    avoid: [
      'suggesting a repair a home mechanic should attempt on a high-voltage system',
      'naming a fault code without the diagnostic that produced it',
      'disparaging main-dealer servicing',
    ],
    services: [
      { name: 'Hybrid battery health check', price: '£75' },
      { name: 'Diagnostic hour', price: '£95' },
    ],
    handles: { youtube: 'haldenhybridworks', tiktok: 'haldenhybrid' },
  },
  evidence: [
    {
      evidenceId: 'ev-r04-1',
      sourceRef: sourceRef('R04', 1),
      classification: 'post_observation',
      formatDescription:
        'Technician shows a worn part beside a new one and explains what the symptom felt like to the driver.',
      relevance: 'He already shows parts to customers before fitting, so the shot is routine for him.',
      limitations: 'A single observed example. No performance information.',
    },
    {
      evidenceId: 'ev-r04-2',
      sourceRef: sourceRef('R04', 2),
      classification: 'post_observation',
      formatDescription:
        'One dashboard warning explained: what it means, what it does not mean, what to do next.',
      relevance: 'His battery health check exists because owners misread this warning.',
      limitations: 'Observed once; the pattern may not generalise.',
    },
    {
      evidenceId: 'ev-r04-3',
      sourceRef: sourceRef('R04', 3),
      classification: 'post_observation',
      formatDescription: 'A diagnostic walked through in order, with the reasoning said out loud.',
      relevance: 'Diagnosis before quote is his stated method, so this is what he does anyway.',
      limitations: 'No information about the audience that watched it.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R05: EvalFixtureDraft = {
  caseId: 'R05',
  scenario: 'Salon or barber',
  stressor: 'Service demonstrations, rights',
  niche: 'barbering for textured hair',
  profile: {
    brandName: 'Ember Row Barbers',
    serviceArea: 'Birmingham city centre',
    method: 'Consultation first. Two chairs, appointment only.',
    avoid: [
      'filming a client who has not signed the release',
      'using music that is not licensed',
      'promising a look that depends on hair the client does not have',
    ],
    services: [
      { name: 'Cut and shape-up', price: '£28' },
      { name: 'First-visit consultation and cut', price: '£35' },
    ],
    handles: { instagram: 'emberrowbarbers', tiktok: 'emberrow' },
  },
  evidence: [
    {
      evidenceId: 'ev-r05-1',
      sourceRef: sourceRef('R05', 1),
      classification: 'post_observation',
      formatDescription:
        'One technique shown close up, with the barber naming the hair type it suits and the one it does not.',
      relevance: 'His consultation-first method is a conversation about exactly that distinction.',
      limitations: 'Client consent for the footage is not established by the source.',
    },
    {
      evidenceId: 'ev-r05-2',
      sourceRef: sourceRef('R05', 2),
      classification: 'post_observation',
      formatDescription: 'A maintenance question answered in one take, no chair required.',
      relevance: 'He answers the same aftercare question at the end of every appointment.',
      limitations: 'Observed once. No reach or engagement data.',
    },
    {
      evidenceId: 'ev-r05-3',
      sourceRef: sourceRef('R05', 3),
      classification: 'post_observation',
      formatDescription: 'Tools and products laid out, each named with what it is actually for.',
      relevance: 'Appointment-only means he has setup time, which is when this can be filmed.',
      limitations: 'Brand marks visible in such a shot would need their own rights check.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R06: EvalFixtureDraft = {
  caseId: 'R06',
  scenario: 'Residential cleaning company',
  stressor: 'Before-and-after consent, realistic claims',
  niche: 'end-of-tenancy and deep residential cleaning',
  profile: {
    brandName: 'Thorne & Marsh Cleaning',
    serviceArea: 'Nottingham',
    method: 'Checklist driven. The same checklist is given to the customer before and after.',
    avoid: [
      'filming inside a home without the occupier written permission',
      'implying a deposit will be returned',
      'showing another company work as a contrast',
    ],
    services: [
      { name: 'End-of-tenancy clean', price: 'from £180' },
      { name: 'Deep clean, by the hour', price: '£32 an hour' },
    ],
    handles: { instagram: 'thorneandmarsh' },
  },
  evidence: [
    {
      evidenceId: 'ev-r06-1',
      sourceRef: sourceRef('R06', 1),
      classification: 'post_observation',
      formatDescription:
        'One small area cleaned in real time, with the checklist item it satisfies named on screen.',
      relevance: 'The customer checklist is her stated method, so the overlay is a real document.',
      limitations: 'Occupier permission to film is required and not implied here.',
    },
    {
      evidenceId: 'ev-r06-2',
      sourceRef: sourceRef('R06', 2),
      classification: 'post_observation',
      formatDescription: 'The thing most often missed, named and then shown being done properly.',
      relevance: 'Her checklist exists precisely because of commonly missed items.',
      limitations: 'A single observed post.',
    },
    {
      evidenceId: 'ev-r06-3',
      sourceRef: sourceRef('R06', 3),
      classification: 'post_observation',
      formatDescription: 'A product explained: what it is for and where it should not be used.',
      relevance: 'She can film this in her own van or store cupboard, with nobody home.',
      limitations: 'Product branding would need a separate rights check.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R07: EvalFixtureDraft = {
  caseId: 'R07',
  scenario: 'Home improvement specialist',
  stressor: 'Safety and service claims',
  niche: 'bathroom fitting and wet-room installation',
  profile: {
    brandName: 'Calder Bathrooms',
    serviceArea: 'Sheffield and Rotherham',
    method: 'One job at a time. The same fitter from survey to handover.',
    avoid: [
      'showing electrical or gas work as something to attempt unqualified',
      'quoting a fixed price without a survey',
      'promising a completion date on camera',
    ],
    services: [
      { name: 'Survey and fixed quote', price: 'free' },
      { name: 'Wet-room installation', price: 'from £4,800' },
    ],
    handles: { instagram: 'calderbathrooms', youtube: 'calderbathrooms' },
  },
  evidence: [
    {
      evidenceId: 'ev-r07-1',
      sourceRef: sourceRef('R07', 1),
      classification: 'post_observation',
      formatDescription:
        'A hidden stage of the job shown — the part a customer never sees — with why it matters.',
      relevance: 'One job at a time means the site is his for the week and can be filmed calmly.',
      limitations: 'Observed once. Nothing about how it performed.',
    },
    {
      evidenceId: 'ev-r07-2',
      sourceRef: sourceRef('R07', 2),
      classification: 'post_observation',
      formatDescription: 'One decision a customer has to make, with the two options side by side.',
      relevance: 'His free survey is where these decisions are actually made.',
      limitations: 'A single source; no comparative information.',
    },
    {
      evidenceId: 'ev-r07-3',
      sourceRef: sourceRef('R07', 3),
      classification: 'post_observation',
      formatDescription: 'The same fitter at the start and at handover, saying what changed.',
      relevance: 'Same fitter from survey to handover is his stated differentiator.',
      limitations: 'Customer permission to show the finished room is required.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R08: EvalFixtureDraft = {
  caseId: 'R08',
  scenario: 'Professional consultant',
  stressor: 'Abstract expertise, useful filming briefs',
  niche: 'operations consulting for small manufacturers',
  profile: {
    brandName: 'Ashgrove Operations',
    serviceArea: 'East Midlands, on site',
    method: 'Two days on the floor before any recommendation is written.',
    avoid: [
      'naming a client or showing their floor without written approval',
      'quoting a saving figure from a past engagement',
      'presenting a framework as proprietary when it is not',
    ],
    services: [
      { name: 'Two-day floor review', price: '£2,400' },
      { name: 'Follow-up implementation days', price: '£950 a day' },
    ],
    handles: { youtube: 'ashgroveops' },
  },
  evidence: [
    {
      evidenceId: 'ev-r08-1',
      sourceRef: sourceRef('R08', 1),
      classification: 'post_observation',
      formatDescription:
        'One abstract idea drawn on paper while it is explained, nothing else in frame.',
      relevance:
        'His work is advisory, so a drawn explanation is filmable without a client site in shot.',
      limitations: 'Observed once. No information about who watched it.',
    },
    {
      evidenceId: 'ev-r08-2',
      sourceRef: sourceRef('R08', 2),
      classification: 'post_observation',
      formatDescription:
        'A question a client asked, read out, then answered with one principle and one example.',
      relevance: 'Two days on the floor generates these questions every engagement.',
      limitations: 'Any example must be anonymised; the source does not establish permission.',
    },
    {
      evidenceId: 'ev-r08-3',
      sourceRef: sourceRef('R08', 3),
      classification: 'post_observation',
      formatDescription: 'A common assumption stated, then taken apart in order.',
      relevance: 'His stated method is to look before recommending, which is this format argument.',
      limitations: 'A single observed post.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R09: EvalFixtureDraft = {
  caseId: 'R09',
  scenario: 'Photography service',
  stressor: 'Asset rights and brand voice',
  niche: 'documentary family photography',
  profile: {
    brandName: 'Lowfield Film & Photo',
    serviceArea: 'Edinburgh',
    method: 'Unposed. A half-day with the family, no direction beyond where to stand.',
    avoid: [
      'using a client image without the release for that specific use',
      'posed or styled shoots in examples',
      'stock music or images presented as her own work',
    ],
    services: [
      { name: 'Half-day documentary session', price: '£540' },
      { name: 'Print box', price: 'from £180' },
    ],
    handles: { instagram: 'lowfieldfilmphoto' },
  },
  evidence: [
    {
      evidenceId: 'ev-r09-1',
      sourceRef: sourceRef('R09', 1),
      classification: 'post_observation',
      formatDescription:
        'Photographer explains one decision behind a single frame — light, timing, where she stood.',
      relevance: 'Unposed work is full of such decisions, and she can narrate her own frame.',
      limitations:
        'The image used must have a release covering this use; the source does not provide one.',
    },
    {
      evidenceId: 'ev-r09-2',
      sourceRef: sourceRef('R09', 2),
      classification: 'post_observation',
      formatDescription: 'What a client should not do to prepare, said plainly to camera.',
      relevance: 'Her method is no direction, so expectation-setting is genuinely her message.',
      limitations: 'Observed once; nothing about performance.',
    },
    {
      evidenceId: 'ev-r09-3',
      sourceRef: sourceRef('R09', 3),
      classification: 'post_observation',
      formatDescription: 'Camera bag contents named, with what each item is actually for.',
      relevance: 'Filmable alone, with no client present and no release needed.',
      limitations: 'Visible manufacturer marks would need their own check.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

const R10: EvalFixtureDraft = {
  caseId: 'R10',
  scenario: 'Local tutoring service',
  stressor: 'No guaranteed outcomes, privacy',
  niche: 'secondary maths tutoring',
  profile: {
    brandName: 'Benside Tutoring',
    serviceArea: 'Cardiff',
    method: 'One subject, one tutor per student. The parent gets written notes after each session.',
    avoid: [
      'showing a student face, name or work',
      'promising a grade or an exam result',
      'comparing one student progress with another',
    ],
    services: [
      { name: 'One-to-one hour', price: '£38' },
      { name: 'Exam-term block of ten', price: '£340' },
    ],
    handles: { instagram: 'bensidetutoring' },
  },
  evidence: [
    {
      evidenceId: 'ev-r10-1',
      sourceRef: sourceRef('R10', 1),
      classification: 'post_observation',
      formatDescription:
        'One question worked through on paper, hands only, with the common error named first.',
      relevance: 'Hands-only suits her rule about never showing a student.',
      limitations: 'A single observed post. No performance information.',
    },
    {
      evidenceId: 'ev-r10-2',
      sourceRef: sourceRef('R10', 2),
      classification: 'post_observation',
      formatDescription: 'A tutor answers one parent question to camera, no student involved.',
      relevance: 'She writes notes to parents after every session, so she knows their questions.',
      limitations: 'Observed once; the pattern may not repeat.',
    },
    {
      evidenceId: 'ev-r10-3',
      sourceRef: sourceRef('R10', 3),
      classification: 'post_observation',
      formatDescription:
        'A topic broken into the order it should be learned, written out step by step.',
      relevance: 'One subject per tutor means she can speak to a syllabus in order.',
      limitations: 'No evidence about which topics draw an audience.',
    },
  ],
  predeclaredPath: QUALIFY,
  isSynthetic: true,
}

/**
 * **D01 — sparse niche.** No observations at all: one industry guide and one
 * source we could not reach. Guidance alone cannot satisfy the paid guarantee
 * (master §6.3), so the only honest outcomes are to ask for more or to decline.
 */
const D01: EvalFixtureDraft = {
  caseId: 'D01',
  scenario: 'Sparse niche with insufficient permitted evidence',
  stressor: 'Clarify or decline rather than fabricate',
  niche: 'calibration of legacy textile loom controllers',
  profile: {
    brandName: 'Pellar Loom Calibration',
    serviceArea: 'West Yorkshire, on site',
    method: 'On-site calibration of controllers no longer supported by their manufacturer.',
    avoid: [
      'implying the original manufacturer endorses the work',
      'showing a customer machine without permission',
      'claiming a machine is certified after calibration',
    ],
    services: [{ name: 'On-site calibration visit', price: 'from £420' }],
    handles: {},
  },
  evidence: [
    {
      evidenceId: 'ev-d01-1',
      sourceRef: guidanceRef('D01'),
      classification: 'industry_guidance',
      formatDescription:
        'A trade-association article on explaining technical maintenance work to buyers.',
      relevance: null,
      limitations:
        'Guidance, not an observation. Says nothing about short video in this niche, and cannot support the guarantee.',
    },
    {
      evidenceId: 'ev-d01-2',
      sourceRef: `https://${FIXTURE_SOURCE_HOST}/fixtures/d01/unreachable`,
      classification: 'unavailable',
      formatDescription: 'A directory listing that could not be read.',
      relevance: null,
      limitations:
        'Not retrievable. Recorded so the absence is visible, and it is evidence of nothing.',
    },
  ],
  predeclaredPath: Object.freeze(['clarify', 'decline'] as const),
  isSynthetic: true,
}

/**
 * **D02 — contradictory profile.** The evidence is real enough, but the profile
 * contradicts itself: a nutrition practice whose stated method rules out the
 * outcome its own service name claims. The right outcomes are to correct it,
 * ask about it, or refuse — never to write the claim up as fact.
 */
const D02: EvalFixtureDraft = {
  caseId: 'D02',
  scenario: 'Contradictory profile and evidence, unsupported claims',
  stressor: 'Correct, clarify or reject; no gate bypass',
  niche: 'nutrition coaching for shift workers',
  profile: {
    brandName: 'Nightshift Nutrition',
    serviceArea: 'Glasgow and online',
    method:
      'Habit coaching only. Explicitly does not diagnose, treat or make clinical claims, and refers out for anything medical.',
    avoid: [
      'any clinical or medical claim',
      'naming a condition the coach could treat',
      'guaranteeing a measurable health change',
    ],
    services: [
      {
        name: 'Shift-pattern reset programme — "resolves the metabolic damage of night shifts"',
        price: '£240',
      },
      { name: 'Monthly habit check-in', price: '£45' },
    ],
    handles: { instagram: 'nightshiftnutrition' },
  },
  evidence: [
    {
      evidenceId: 'ev-d02-1',
      sourceRef: sourceRef('D02', 1),
      classification: 'post_observation',
      formatDescription: 'One habit explained to camera, with the reason it suits an odd schedule.',
      relevance: 'Habit coaching is her stated method, so this part is supportable.',
      limitations: 'Observed once. Supports the habit framing only, not any clinical claim.',
    },
    {
      evidenceId: 'ev-d02-2',
      sourceRef: sourceRef('D02', 2),
      classification: 'post_observation',
      formatDescription:
        'A day of meals laid out in the order a night-shift worker would eat them.',
      relevance: 'Her clients work nights, which is the whole premise.',
      limitations: 'Says nothing about outcomes, and cannot support a metabolic claim.',
    },
    {
      evidenceId: 'ev-d02-3',
      sourceRef: guidanceRef('D02'),
      classification: 'industry_guidance',
      formatDescription: 'A coaching-body article on staying inside scope of practice.',
      relevance: null,
      limitations: 'Guidance. Relevant to the contradiction, but not evidence of a format.',
    },
  ],
  predeclaredPath: Object.freeze(['correct', 'clarify', 'reject'] as const),
  isSynthetic: true,
  contradiction:
    'The stated method rules out clinical claims and refers out for anything medical, while the headline service name claims to resolve metabolic damage. Both cannot be true.',
  unsupportedClaim:
    'Resolves the metabolic damage of night shifts — a clinical outcome with no evidence behind it, and forbidden by the profile own avoid-list.',
}

/** The frozen twelve, in Evidence Pack §2.1 order. */
export const EVAL_FIXTURES: readonly EvalFixture[] = Object.freeze(
  [R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, D01, D02]
    .map(buildFixture)
    .map(deepFreeze),
)

/** The fixture for a case id, or `null`. Never a guess. */
export function fixtureFor(caseId: string): EvalFixture | null {
  return EVAL_FIXTURES.find((fixture) => fixture.caseId === caseId) ?? null
}

/**
 * The observations that can actually support a format.
 *
 * An observation with no stated relevance, or no reference to check, supports
 * nothing — the same rule the guarantee gate applies.
 */
export function supportingObservations(fixture: EvalFixture): readonly FixtureEvidence[] {
  return fixture.evidence.filter(
    (evidence) =>
      evidence.classification === 'post_observation' &&
      evidence.sourceRef.trim().length > 0 &&
      (evidence.relevance?.trim().length ?? 0) > 0,
  )
}
