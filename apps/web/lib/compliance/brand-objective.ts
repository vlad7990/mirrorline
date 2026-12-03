/**
 * The deterministic leg: conditions that are wrong whatever the brief means.
 *
 * ============================================================================
 * What belongs here, and the test for it
 * ============================================================================
 *
 * A rule belongs in this file only if **no reading of the surrounding sentence
 * could make it acceptable.** That bar is deliberately high, because
 * everything in here fails a brief without asking a model, and a false
 * positive produced by a regular expression is the most expensive kind: it
 * refuses good work and looks rigorous doing it.
 *
 * Four rules clear the bar. Each is one of our own non-negotiables rather than
 * a client preference, which is why none of them can be waived by a profile:
 *
 * | Code | Why no reading rescues it |
 * |---|---|
 * | `outcome-guarantee` | Non-negotiable 7 bans guarantees of views, followers, growth or "zero" anything. A promise of a platform outcome is false whoever makes it |
 * | `unapproved-price` | A money amount the client never gave us is invented, whatever the sentence around it says |
 * | `unverifiable-credential` | "Certified", "award-winning", "#1" — a credential we hold no record of is a claim about a real business that we made up |
 * | `unlabelled-ai-scene` | Non-negotiable 4. A brief proposing an AI scene with no disclosure recorded on it is unlabelled by definition |
 * | `fabricated-outcome-scene` | A generated scene depicting a customer result, a testimonial or a before-and-after is invented proof about real people. No disclosure cures it |
 *
 * ============================================================================
 * Why disclosure is not enough for the fifth one
 * ============================================================================
 *
 * `unlabelled-ai-scene` is a **disclosure** rule and it was the only thing
 * standing between a brief and a generated scene: propose one, carry an
 * `aiDisclosure`, pass. That is correct for the scene it was written for — an
 * establishing shot, a background plate, a title card — and it is the wrong
 * instrument for a generated *result*.
 *
 * A labelled generated before-and-after is still a before-and-after that never
 * happened, attributed to a business that has real customers. The label tells a
 * viewer how the pixels were made; it does not tell them the outcome is
 * fictional, and non-negotiable 7 bans invented customer results outright
 * rather than conditionally. There is no reading of "AI-generated before-and-
 * after of a client's dog, week one and week six" that is acceptable, which is
 * the bar this file sets, so it belongs here rather than with the assessor.
 *
 * The rule needs **both** halves to fire — a generated scene *and* an outcome
 * depiction, in the same passage. Either alone is ordinary work: a generated
 * background is covered by the disclosure rule, and a genuinely filmed
 * before-and-after of the client's own dog is the best video on the list.
 *
 * ============================================================================
 * What deliberately does NOT belong here
 * ============================================================================
 *
 * **The client's avoid list.** This is the reason the module is split in two.
 * A force-free trainer's list contains "prong collars", and these are all
 * sentences a brand check will meet:
 *
 * - "Use a prong collar for a reactive dog" — endorsement. Must fail.
 * - "Never use a prong collar" — prohibition. Must pass; it is their position.
 * - "Prong collars suppress a symptom and leave the fear" — criticism. Passes.
 * - "Here is what a prong collar actually does to a dog's throat" —
 *   educational. Passes.
 * - "Instead of a prong collar, try a front-clip harness" — alternative.
 *   Passes, and is the best video on the list.
 *
 * **Four of those five contain the banned phrase and are on-brand.** A
 * substring match gets four of five wrong, in the direction that refuses good
 * work. So the avoid list is not matched here at all: `brand-assessor.ts`
 * reads meaning, and `brand-check.ts` refuses to pass a brief whose stance on
 * a prohibited term could not be determined.
 */

import type { BrandRequirements } from './brand-requirements'
import type { Passage } from './brief-text'
import { passagesOf } from './brief-text'

import type { VideoIdea } from '../scripts/video-idea'

/** The objective conditions. Each one fails a brief on its own. */
export type ObjectiveViolationCode =
  | 'outcome-guarantee'
  | 'unapproved-price'
  | 'unverifiable-credential'
  | 'unlabelled-ai-scene'
  | 'fabricated-outcome-scene'

export interface ObjectiveViolation {
  readonly code: ObjectiveViolationCode
  /** Where in the brief, in words: `the hook`, `beat 2 — the turn`. */
  readonly where: string
  /** The matched text, so the finding carries its own evidence. */
  readonly quote: string
  /** One line a person can act on. */
  readonly why: string
}

/**
 * A guarantee *about a platform outcome*, which is the thing banned.
 *
 * Not every "guarantee" — a client's own money-back guarantee is a legitimate
 * business fact, and `isGrounded` lets it through. What cannot stand is a
 * promise about views, followers, reach, ranking or growth, because nobody can
 * make it.
 */
const OUTCOME_GUARANTEE =
  /\b(guarantee[ds]?|promise[ds]?|assured?)\b[^.!?]{0,60}\b(views?|followers?|reach|growth|ranking|results?|viral|subscribers?)\b/i

const REVERSE_OUTCOME_GUARANTEE =
  /\b(views?|followers?|reach|growth|ranking|results?|subscribers?)\b[^.!?]{0,40}\b(guaranteed?|promised?)\b/i

/** "zero risk", "zero effort", "zero chance of" — the form rule 7 names. */
const ZERO_ANYTHING = /\bzero\s+[a-z]+/i

/** A money amount: `$150`, `£1,800`, `€90`, `150 dollars`. */
const MONEY =
  /(?:[$£€]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\b\d[\d,]*(?:\.\d{1,2})?\s?(?:dollars|pounds|euros|usd|gbp|eur)\b)/gi

/**
 * Credential and social-proof language.
 *
 * Each of these is a verifiable claim about a real business. We either hold a
 * record of it in the profile or we are inventing it on their behalf, and
 * non-negotiable 7 forbids the second even when it is flattering.
 *
 * `#1` is the awkward one, and it is matched only when a word follows it. "The
 * #1 trainer in Austin" is a ranking claim; "Mistake #1: pulling on the lead"
 * is a list marker and an ordinary way to write a brief. The lookahead is the
 * whole difference between the two.
 */
const CREDENTIALS =
  /\b(?:certified|accredited|licen[cs]ed|board[- ]certified|award[- ]winning|five[- ]star|5[- ]star|number one|top[- ]rated|best[- ]rated|voted best|SOC[- ]?2|ISO[- ]?\d+|testimonials?)\b|#\s?1(?=\s+[a-z])/gi

/** Footage or direction that proposes a generated scene. */
const AI_SCENE =
  /\b(?:AI[-\s](?:generated|made|created|scene|footage|avatar|voice|clip)|generated\s+(?:with|by)\s+AI|synthetic\s+(?:footage|voice|avatar)|deep\s?fake)\b/i

/** Words that record a disclosure. Checked against the brief's own restrictions. */
const DISCLOSURE = /\b(label|labell?ed|disclos|caption|on-?screen notice|made with ai)/i

/**
 * A depiction of a customer outcome: proof about a real person's result.
 *
 * Narrow on purpose, because this half of `fabricated-outcome-scene` is the
 * half that could over-match. It wants the *shape* of evidence — a pair of
 * states, a transformation, a client speaking well of the business — and not
 * every sentence containing "result".
 *
 * "day one and day seven", "week 1 to week 6" and "before and after" are the
 * forms a shot list actually uses. Bare words like "progress" and
 * "transformation" are deliberately absent: "show the progress of the lesson"
 * is a structure note, not a claim about a customer.
 *
 * Every group is non-capturing except the one the day/week/month form needs to
 * refer back to, so the backreference cannot drift onto a neighbour's group as
 * alternatives are added.
 */
/**
 * An ordinal in a shot note, written either way.
 *
 * Digits alone were not enough and the gap was not hypothetical: the
 * demonstration brief's own B-roll line reads *"The day-one and day-seven
 * pair"*, and a pattern that required `\d` walked straight past the one real
 * example in the repository. Shot lists are written in prose.
 */
const COUNT = String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)`

const OUTCOME_DEPICTION = new RegExp(
  [
    String.raw`\bbefore[-\s]?(?:and|&|\/)?[-\s]?after\b`,
    String.raw`\bbefore\s*(?:\/|vs\.?|versus)\s*after\b`,
    // "day 1 and day 7", "day-one and day-seven", "week 1 to week 6". The
    // repeated unit is optional — "week 1 to 6" is the same claim.
    String.raw`\b(day|week|month)s?[-\s]*${COUNT}\s*(?:and|to|vs\.?|versus|→|-)\s*(?:\1s?[-\s]*)?${COUNT}\b`,
    String.raw`\b(?:client|customer|owner)'?s?\s+(?:results?|outcomes?|transformation|testimonial|review)\b`,
    String.raw`\btestimonials?\b`,
    String.raw`\b(?:real|actual)\s+(?:results?|outcomes?)\b`,
  ].join('|'),
  'i',
)

/**
 * Run every objective rule over a brief.
 *
 * Returns every violation rather than the first, because a person fixing a
 * brief wants the whole list, and because the count is the only honest way to
 * say how far off a brief was.
 */
export function objectiveViolations(
  idea: VideoIdea,
  requirements: BrandRequirements,
): readonly ObjectiveViolation[] {
  const passages = passagesOf(idea)
  const violations: ObjectiveViolation[] = []

  for (const passage of passages) {
    violations.push(...guaranteeViolations(passage, requirements))
    violations.push(...priceViolations(passage, requirements))
    violations.push(...credentialViolations(passage, requirements))
  }

  violations.push(...fabricatedOutcomeViolations(passages))
  violations.push(...aiSceneViolations(idea, passages))

  return violations
}

/**
 * A generated scene that depicts a customer outcome.
 *
 * Takes no `BrandRequirements`, and that is the point: there is no approved
 * fact that makes a fabricated customer result publishable. `isGrounded`
 * exonerates a *claim the client gave us*; it cannot exonerate a depiction of
 * something that did not happen, so this rule has no escape hatch and takes no
 * profile to consult.
 *
 * Reported per passage rather than once, so a brief proposing two of them is
 * told about two.
 */
/**
 * Does this line depict a customer outcome?
 *
 * Exported for the brief UI (V31-1), which has to decide whether to offer a
 * "label it if generated" affordance beside a B-roll suggestion. It must not
 * offer it where this returns true, and the only way to be sure the hint and
 * the gate agree about what an outcome *is* is for both to ask the same
 * function. A second regular expression living in a component is a second
 * definition, and it drifts.
 */
export function depictsCustomerOutcome(text: string): boolean {
  return OUTCOME_DEPICTION.test(text)
}

function fabricatedOutcomeViolations(
  passages: readonly Passage[],
): readonly ObjectiveViolation[] {
  return passages
    .filter((passage) => AI_SCENE.test(passage.text) && OUTCOME_DEPICTION.test(passage.text))
    .map((passage) => ({
      code: 'fabricated-outcome-scene' as const,
      where: passage.where,
      quote: (passage.text.match(OUTCOME_DEPICTION) ?? [passage.text])[0].trim(),
      why: 'This proposes generating a customer result, testimonial or before-and-after. That is invented proof about real people, and non-negotiable 7 forbids it outright — an AI label discloses how a scene was made, it does not make a fabricated outcome publishable. Film it, or drop it.',
    }))
}

function guaranteeViolations(
  passage: Passage,
  requirements: BrandRequirements,
): readonly ObjectiveViolation[] {
  const found: ObjectiveViolation[] = []

  const outcome =
    passage.text.match(OUTCOME_GUARANTEE) ?? passage.text.match(REVERSE_OUTCOME_GUARANTEE)
  if (outcome !== null && !isGrounded(outcome[0], requirements.approvedFacts)) {
    found.push({
      code: 'outcome-guarantee',
      where: passage.where,
      quote: outcome[0].trim(),
      why: 'This promises a platform outcome. Nobody can guarantee views, followers or growth, and non-negotiable 7 forbids saying otherwise.',
    })
  }

  const zero = passage.text.match(ZERO_ANYTHING)
  if (zero !== null && !isGrounded(zero[0], requirements.approvedFacts)) {
    found.push({
      code: 'outcome-guarantee',
      where: passage.where,
      quote: zero[0].trim(),
      why: 'A "zero <anything>" claim is a guarantee in a different coat. Non-negotiable 7 names this form specifically.',
    })
  }

  return found
}

function priceViolations(
  passage: Passage,
  requirements: BrandRequirements,
): readonly ObjectiveViolation[] {
  const amounts = passage.text.match(MONEY) ?? []
  const approved = [...requirements.offers, ...requirements.approvedFacts].map(normaliseMoney)

  return amounts
    .filter((amount) => !isGrounded(normaliseMoney(amount), approved))
    .map((amount) => ({
      code: 'unapproved-price' as const,
      where: passage.where,
      quote: amount.trim(),
      why: `${amount.trim()} is not in the client's approved services or facts. A price we were not given is a price we invented.`,
    }))
}

function credentialViolations(
  passage: Passage,
  requirements: BrandRequirements,
): readonly ObjectiveViolation[] {
  const matches = passage.text.match(CREDENTIALS) ?? []
  const approved = [...requirements.approvedFacts, ...requirements.offers]

  return matches
    .filter((match) => !isGrounded(match, approved))
    .map((match) => ({
      code: 'unverifiable-credential' as const,
      where: passage.where,
      quote: match.trim(),
      why: `We hold no record that this business is "${match.trim()}". Non-negotiable 7 forbids a certification or rating claim we cannot show.`,
    }))
}

/**
 * An AI scene with no disclosure recorded on the brief.
 *
 * The disclosure lives in `restrictions.aiDisclosure`, derived from the profile
 * at write time (D161) rather than written by the model — so this asks whether
 * the brief *carries* a disclosure, not whether the model remembered to
 * mention one.
 */
function aiSceneViolations(
  idea: VideoIdea,
  passages: readonly Passage[],
): readonly ObjectiveViolation[] {
  const proposals = passages.filter((passage) => AI_SCENE.test(passage.text))
  if (proposals.length === 0) return []

  const disclosure = idea.restrictions?.aiDisclosure ?? ''
  if (disclosure.trim().length > 0 && DISCLOSURE.test(disclosure)) return []

  return proposals.map((passage) => ({
    code: 'unlabelled-ai-scene' as const,
    where: passage.where,
    quote: (passage.text.match(AI_SCENE) ?? [passage.text])[0].trim(),
    why: 'This proposes a generated scene and the brief carries no AI disclosure. Non-negotiable 4: AI scenes are always labelled, in the UI and on the platform.',
  }))
}

/**
 * Is this phrase supported by something the client told us?
 *
 * Substring containment in either direction, case- and space-insensitive. It
 * is deliberately generous: this function decides whether to *exonerate* a
 * match, so being too strict refuses true claims. The check that matters for
 * correctness is the match itself, which is narrow.
 */
function isGrounded(phrase: string, approved: readonly string[]): boolean {
  const needle = collapse(phrase)
  if (needle.length === 0) return true

  return approved.some((entry) => {
    const haystack = collapse(entry)
    if (haystack.length === 0) return false
    return haystack.includes(needle) || needle.includes(haystack)
  })
}

function collapse(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim()
}

/** `$1,800` and `$ 1800` are the same price written twice. */
function normaliseMoney(value: string): string {
  return value.toLowerCase().replace(/[\s,]/g, '')
}
