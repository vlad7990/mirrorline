/**
 * The ready-to-film brief contract (master §7.1), as something checkable.
 *
 * A format is a reusable pattern, a recipe explains how to execute it, and a
 * **brief** applies it to this client's real business. The paid guarantee turns
 * on the third one: three distinct formats, each with a *complete* brief. This
 * module answers what "complete" means, in code rather than in prose.
 *
 * ============================================================================
 * This was a reader before the schema existed. The schema now exists.
 * ============================================================================
 *
 * Seven of master §7.1's eleven components used to have nowhere to live in
 * `VideoIdea` — objective, evidence, creative direction, client facts,
 * restrictions, the full validation set and the handoff reference. While that
 * was true, this module reported honestly that **no brief was complete**, and
 * that was the correct answer rather than a limitation: a gate reading `true`
 * off a brief missing its evidence references would be claiming the one thing
 * the guarantee rests on.
 *
 * The work was split in two because adding fields means the script agent has to
 * fill them, which means changing `IDEA_SCHEMA` and `SCRIPT_SYSTEM` in
 * `first-videos.ts` — one of the seven **D134 gates**, which cannot merge
 * without a live eval only Vlad can run.
 *
 * - **Done, no eval needed:** the contract is named, the four-beat arc is
 *   enforceable, the seven fields exist (`brief-fields.ts`), grounding and
 *   derivation exist (`brief-grounding.ts`), and `briefCompleteness` below
 *   reads all eleven. Three of the seven are derived rather than asked for, so
 *   this half changes no prompt and cannot move the model's behaviour — the
 *   thing D134 exists to protect.
 * - **Still gated:** `first-videos.ts` asking the agent for the four
 *   model-written components. Until that lands, those four parse to `null` on
 *   live output and `isComplete` stays false in production — now because a
 *   component is genuinely absent, not because it had no field.
 *
 * ============================================================================
 * Why the beat arc is derived from the label
 * ============================================================================
 *
 * `SCRIPT_SYSTEM` already asks for "four beats, labelled Hook, Setup, Payoff
 * and Call to action, in that order", and the model already complies — the
 * labels are in every stored row. So the arc can be *read* rather than
 * requested: `beatIntentOf` maps the label the agent already writes onto a
 * typed intent, which makes the order enforceable today, on rows written weeks
 * ago, with no prompt change and no migration.
 *
 * An unrecognised label returns `null` rather than a guess. The alternative —
 * assuming the first beat is the hook — would make an unstructured brief look
 * structured, and telling those apart is the entire point of the check.
 */

import type { VideoBeat, VideoIdea } from './video-idea'

/**
 * The four beats, in the order master §7.1 requires.
 *
 * Named once. This is both the list of required intents and the sequence they
 * must appear in, because they are the same fact and two copies of a fact
 * eventually disagree.
 */
export const FOUR_BEAT_ARC = ['hook', 'setup', 'payoff', 'cta'] as const

export type BeatIntent = (typeof FOUR_BEAT_ARC)[number]

/**
 * How a label is spelled, per intent.
 *
 * Matched against a label normalised to lowercase with punctuation turned to
 * spaces and runs of whitespace collapsed, so `Call-to-action`, `call to
 * action` and `CTA` all land on `cta`. These are the spellings the agent
 * actually produces plus the obvious near-misses; anything else is `null` on
 * purpose.
 */
const LABEL_SPELLINGS: Readonly<Record<BeatIntent, readonly string[]>> = {
  hook: ['hook'],
  setup: ['setup', 'set up'],
  payoff: ['payoff', 'pay off'],
  cta: ['cta', 'call to action'],
}

/** Lowercase, punctuation to spaces, whitespace collapsed. */
function normaliseLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The structural intent this beat label names, or `null` if unrecognised.
 *
 * `null` means "we do not know", never "hook".
 */
export function beatIntentOf(label: string): BeatIntent | null {
  const normalised = normaliseLabel(label)
  if (normalised.length === 0) return null

  const found = FOUR_BEAT_ARC.find((intent) => LABEL_SPELLINGS[intent].includes(normalised))

  return found ?? null
}

export interface BeatArc {
  /** The recognised intents, in the order the beats appeared. */
  readonly intents: readonly BeatIntent[]
  /** Every one of the four is present at least once. */
  readonly hasFullArc: boolean
  /**
   * The recognised intents appear in `FOUR_BEAT_ARC` order.
   *
   * Separate from `hasFullArc` because the two fail differently: a brief can
   * have all four beats in the wrong sequence, which is a reorder, or be
   * missing one, which needs a new beat written. Collapsing both into one
   * number would send the writer to the wrong problem.
   */
  readonly inOrder: boolean
  /** Intents with no beat, in canonical order. */
  readonly missing: readonly BeatIntent[]
  /** Labels we could not read, verbatim, so a writer sees what we saw. */
  readonly unrecognised: readonly string[]
}

/** Read the four-beat arc off a list of beats. */
export function beatArc(beats: readonly VideoBeat[]): BeatArc {
  const read = beats.map((beat) => ({ label: beat.label, intent: beatIntentOf(beat.label) }))

  const intents = read
    .map((entry) => entry.intent)
    .filter((intent): intent is BeatIntent => intent !== null)

  const unrecognised = read.filter((entry) => entry.intent === null).map((entry) => entry.label)

  const missing = FOUR_BEAT_ARC.filter((intent) => !intents.includes(intent))

  // Compared against the canonical order filtered to what is actually present,
  // so a brief missing its CTA is not *also* reported as out of order for it.
  // Duplicates collapse to first appearance: two hooks is one hook, in the
  // position the first one took.
  const expected = FOUR_BEAT_ARC.filter((intent) => intents.includes(intent))
  const firstAppearances = intents.filter((intent, index) => intents.indexOf(intent) === index)
  const inOrder = firstAppearances.join('>') === expected.join('>')

  return {
    intents,
    hasFullArc: missing.length === 0,
    inOrder,
    missing,
    unrecognised,
  }
}

/**
 * The eleven components of master §7.1, in its order.
 *
 * Codes rather than sentences: safe to store and to log, and the prose a writer
 * reads is built from them elsewhere, so the audit record and the UI copy
 * cannot drift apart.
 */
export const BRIEF_COMPONENTS = [
  'identity',
  'objective',
  'evidence',
  'hook',
  'four-beats',
  'shot-list',
  'creative-direction',
  'client-facts',
  'restrictions',
  'validation',
  'handoff',
] as const

export type BriefComponent = (typeof BRIEF_COMPONENTS)[number]

export interface BriefCompleteness {
  /**
   * Every component present.
   *
   * **Capable of `true` since the schema grew the other seven.** It was
   * structurally false for every brief that had ever been produced; it is now
   * false only when a component is genuinely missing, which is the difference
   * between a gate that cannot pass and a gate that has not passed.
   */
  readonly isComplete: boolean
  /** Components this brief carries, in canonical order. */
  readonly present: readonly BriefComponent[]
  /** Components it does not, in canonical order. */
  readonly absent: readonly BriefComponent[]
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * Which §7.1 components this idea carries.
 *
 * The four the current schema can hold:
 *
 * - **identity** — `formatName`, which is what the guarantee gate counts
 *   distinctness on, plus a title. The workspace and report IDs come from the
 *   row's context rather than from the idea, so they are not checked here.
 * - **hook** — `hook`.
 * - **four-beats** — the full arc, in order. A count of beats is not an arc.
 * - **shot-list** — `footage`, the plain filming instructions.
 *
 * And the seven it can now, since `brief-fields.ts` gave them somewhere to
 * live. Each is nullable, so each is checked for presence rather than assumed:
 *
 * - **objective** — `objective`, a goal *and* an audience. The parser refuses
 *   half an objective, so a non-null value is both.
 * - **evidence** — `evidence`, with **at least one entry**. An empty array is
 *   the honest outcome of grounding having dropped every reference the model
 *   invented, and it is not evidence. This is the component "evidence-backed"
 *   actually depends on.
 * - **creative-direction** — `creativeDirection`: length, pacing, captions,
 *   tone.
 * - **client-facts** — `clientFacts`, with **at least one surviving
 *   `factRef`** as well as a CTA. `fact` carries one grounded fact and always
 *   did; master §5.2 asks for the traceable reference set, and a brief whose
 *   every reference failed grounding has not supplied it.
 * - **restrictions** — `restrictions`, derived from the profile.
 * - **validation** — `validation`, all four verdicts in one record. The
 *   component is *present* once the record exists; whether the verdicts
 *   **pass** is the guarantee gate's question, not this function's. Conflating
 *   the two would have a failed fact check report as a missing field and send
 *   somebody looking for the wrong bug.
 * - **handoff** — `handoff`, a brief ID and version for VIDEO.
 */
export function briefCompleteness(idea: VideoIdea): BriefCompleteness {
  const arc = beatArc(idea.beats)

  const carried: Readonly<Record<BriefComponent, boolean>> = {
    identity: hasText(idea.formatName) && hasText(idea.title),
    objective: idea.objective !== null,
    // Non-null *and* non-empty: grounding can legitimately empty this, and an
    // empty citation list is not a cited brief.
    evidence: idea.evidence !== null && idea.evidence.length > 0,
    hook: hasText(idea.hook),
    'four-beats': arc.hasFullArc && arc.inOrder,
    'shot-list': idea.footage.length > 0,
    'creative-direction': idea.creativeDirection !== null,
    'client-facts': idea.clientFacts !== null && idea.clientFacts.factRefs.length > 0,
    restrictions: idea.restrictions !== null,
    validation: idea.validation !== null,
    handoff: idea.handoff !== null,
  }

  const present = BRIEF_COMPONENTS.filter((component) => carried[component])
  const absent = BRIEF_COMPONENTS.filter((component) => !carried[component])

  return {
    isComplete: absent.length === 0,
    present,
    absent,
  }
}
