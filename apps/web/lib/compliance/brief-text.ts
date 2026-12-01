/**
 * A brief, flattened into the passages a brand check reads.
 *
 * ============================================================================
 * Why passages rather than one string
 * ============================================================================
 *
 * Both legs of the brand check need to say *where* a problem is. "This brief
 * promises guaranteed results" is an assertion; "the hook says 'guaranteed
 * results in 30 days'" is evidence, and evidence is what has to exist before a
 * verdict is recorded.
 *
 * So the brief is flattened into labelled passages, and every finding carries
 * the passage it came from. That also keeps the two legs honest with each
 * other: the deterministic layer and the assessor read exactly the same text,
 * so a disagreement between them is a disagreement about meaning rather than
 * about which half of the brief was examined.
 *
 * ============================================================================
 * What is deliberately not in here
 * ============================================================================
 *
 * - **`evidence[].sourceRef`** — URLs. They are grounded elsewhere (D162) and
 *   including them would let a domain name trip a keyword rule for reasons
 *   that have nothing to do with the brief's message.
 * - **`restrictions`** — our own derived constraints, not the client-facing
 *   message. Scanning them would flag every brief that correctly carries the
 *   client's avoid list, which is the exact false positive this module exists
 *   to avoid.
 * - **`handoff` and `validation`** — internal identifiers and verdicts, minted
 *   at delivery. There is no client-facing claim in either.
 */

import type { VideoIdea } from '../scripts/video-idea'

/** Where a passage came from, in words a person would use. */
export type PassageField =
  | 'title'
  | 'hook'
  | 'beat'
  | 'footage'
  | 'fact'
  | 'objective'
  | 'creative-direction'
  | 'call-to-action'
  | 'evidence-relevance'

export interface Passage {
  readonly field: PassageField
  /** A human label for the exact spot: `beat 2 — the turn`, `footage 1`. */
  readonly where: string
  readonly text: string
}

/**
 * Flatten a brief into its client-facing passages, in reading order.
 *
 * Empty and whitespace-only strings are dropped: a passage with no text cannot
 * carry a claim, and keeping it would put empty quotes in the evidence.
 */
export function passagesOf(idea: VideoIdea): readonly Passage[] {
  const passages: Passage[] = [
    { field: 'title', where: 'the title', text: idea.title },
    { field: 'hook', where: 'the hook', text: idea.hook },
  ]

  idea.beats.forEach((beat, index) => {
    passages.push({ field: 'beat', where: `beat ${index + 1} — ${beat.label}`, text: beat.text })
  })

  idea.footage.forEach((line, index) => {
    passages.push({ field: 'footage', where: `footage ${index + 1}`, text: line })
  })

  passages.push({ field: 'fact', where: 'the fact it rests on', text: idea.fact })

  if (idea.objective !== null) {
    passages.push({ field: 'objective', where: 'the objective', text: idea.objective.goal })
    passages.push({ field: 'objective', where: 'the audience', text: idea.objective.audience })
  }

  if (idea.creativeDirection !== null) {
    const direction = idea.creativeDirection
    passages.push({
      field: 'creative-direction',
      where: 'the brand tone',
      text: direction.brandTone,
    })
    passages.push({ field: 'creative-direction', where: 'the pacing', text: direction.pacing })
    passages.push({
      field: 'creative-direction',
      where: 'the caption style',
      text: direction.captionStyle,
    })
    if (direction.bRoll !== null) {
      // In scope on purpose. A B-roll suggestion is the one place an AI scene
      // can be proposed, and non-negotiable 4 applies to it.
      passages.push({ field: 'creative-direction', where: 'the B-roll', text: direction.bRoll })
    }
  }

  if (idea.clientFacts !== null) {
    passages.push({
      field: 'call-to-action',
      where: 'the call to action',
      text: idea.clientFacts.cta,
    })
  }

  if (idea.evidence !== null) {
    idea.evidence.forEach((entry, index) => {
      // The relevance argument, not the URL. It is prose the model wrote about
      // this client, so it can carry a claim; the `sourceRef` cannot.
      passages.push({
        field: 'evidence-relevance',
        where: `evidence ${index + 1} — why it is relevant`,
        text: entry.relevance,
      })
    })
  }

  return passages.filter((passage) => passage.text.trim().length > 0)
}

/** The whole client-facing brief as one block, for the assessor's prompt. */
export function briefAsText(idea: VideoIdea): string {
  return passagesOf(idea)
    .map((passage) => `[${passage.where}] ${passage.text}`)
    .join('\n')
}
