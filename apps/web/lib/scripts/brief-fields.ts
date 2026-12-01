/**
 * The seven §7.1 brief components that had no field, now typed.
 *
 * `brief-contract.ts` named the eleven components master §7.1 requires and
 * reported honestly that seven of them — objective, evidence, creative
 * direction, client facts, restrictions, validation and handoff — had nowhere
 * to live, so `isComplete` was structurally `false` for every brief ever
 * produced. `from-briefs.ts` turned that into the blocking finding: **the $79
 * report is not deliverable until `VideoIdea` carries the missing seven.**
 *
 * This file is those seven fields. It is deliberately a separate module rather
 * than more of `video-idea.ts`, which is already 421 lines and would land near
 * the 800 ceiling with the parsers attached.
 *
 * ============================================================================
 * The split that matters: what a model writes, and what we derive
 * ============================================================================
 *
 * Only **four** of the seven need the script agent to write anything:
 *
 * - `objective` — the business goal and the audience. Nobody but the writer
 *   knows what this particular video is for.
 * - `evidence` — *which* of the observations we handed it supports *this*
 *   format for *this* client.
 * - `creativeDirection` — length, pacing, captions, tone.
 * - `clientFacts` — which approved profile facts the claims rest on, and the
 *   CTA.
 *
 * The other **three are derived, and must be**:
 *
 * - `restrictions` is the profile's own avoid-list plus standing policy. Asking
 *   a model to restate a constraint it is simultaneously being constrained by
 *   invites it to paraphrase the constraint, and a paraphrased avoid-list is a
 *   weaker avoid-list.
 * - `validation` is **our** verdicts. A brief that scores its own validation is
 *   not validated.
 * - `handoff` is an identity we mint. A model-chosen brief ID is a collision
 *   waiting for a second run.
 *
 * That split is also why this change is cheap where it needs to be: three of
 * the seven require **no prompt change at all**, so they cannot move the
 * model's behaviour, which is the thing D134 exists to protect.
 *
 * ============================================================================
 * Every model-written field is nullable, and that is not laxness
 * ============================================================================
 *
 * `parseVideoIdea` must keep parsing the reports already in the database. Ideas
 * stored before today have none of these fields, and making them required would
 * turn every historical report into an unparseable row — a data-loss bug
 * dressed as a schema improvement.
 *
 * So absent parses to `null`, and `briefCompleteness` reports the component
 * absent. The brief is *incomplete*, which is true, rather than *invalid*,
 * which is not. The guarantee gate already fails closed on incomplete, so the
 * safe behaviour is the one that falls out.
 *
 * ============================================================================
 * Evidence references are checked against what we actually found (RD-10)
 * ============================================================================
 *
 * The one field here that could manufacture a lie is `evidence`. A model asked
 * for "the source behind this idea" will happily produce a plausible URL, and a
 * plausible URL in a customer-publishable report is a fabricated citation — the
 * precise thing the predecessor project did and RD-10 forbids.
 *
 * So `sourceRef` is never trusted here. Grounding it against the sources we
 * really hold lives in `brief-grounding.ts`, which drops what it cannot match,
 * exactly as `factIsGrounded` treats a fact that is not in the profile. An idea
 * whose every reference was invented ends up with zero evidence, the gate
 * reports `evidence-missing`, and the report says so. An invented citation can
 * never become a passing one.
 */

import type { CheckVerdict, EvidenceClass } from '../guarantee/gate'

/** §7.1 Objective — "specific business communication goal and audience". */
export interface BriefObjective {
  /** What this video is trying to achieve for the business. */
  readonly goal: string
  /** Who it is addressed to. */
  readonly audience: string
}

/**
 * §7.1 Evidence — one permitted source behind this brief.
 *
 * Shaped to match `BriefEvidence` in the guarantee gate rather than inventing a
 * parallel vocabulary: `sourceRef`, a class and a relevance argument are what
 * the gate already reads, and two shapes for one idea eventually disagree.
 * `limitations` is the §7.1 field the gate has no opinion about but a customer
 * report must show.
 */
export interface BriefEvidenceRef {
  /** The URL or provider reference. Grounded before it is believed. */
  readonly sourceRef: string
  /** Why this source supports *this* format for *this* client. */
  readonly relevance: string
  readonly classification: EvidenceClass
  /** What this source does *not* establish. Null when none was stated. */
  readonly limitations: string | null
}

/** §7.1 Creative direction — length, pacing, captions, tone, optional B-roll. */
export interface BriefCreativeDirection {
  /** Target length in whole seconds. */
  readonly targetSeconds: number
  readonly pacing: string
  readonly captionStyle: string
  readonly brandTone: string
  /**
   * A permitted illustrative B-roll suggestion, or null.
   *
   * Null is the common and correct answer. §7.1 allows the suggestion "if
   * applicable", and non-negotiable 4 means any AI scene is labelled — so this
   * is a suggestion to the client, never an instruction to a generator.
   */
  readonly bRoll: string | null
}

/**
 * §7.1 Client facts — the references behind the claims, and the approved CTA.
 *
 * `VideoIdea.fact` already carries *one* grounded fact and is required. This is
 * the component master §5.2 asks for and `fact` cannot supply: the set of
 * profile facts every factual claim in the brief traces back to. One fact makes
 * a script specific; a reference list makes it auditable.
 */
export interface BriefClientFacts {
  /** Approved profile facts this brief's claims rest on. Grounded. */
  readonly factRefs: readonly string[]
  /** The call to action, as approved. */
  readonly cta: string
}

/** §7.1 Restrictions — derived from the profile and standing policy. */
export interface BriefRestrictions {
  /** The client's own "never recommend" list, carried onto the brief. */
  readonly avoid: readonly string[]
  /** Rights and consent position. */
  readonly consent: string
  /** The AI-disclosure constraint that applies. */
  readonly aiDisclosure: string
}

/** §7.1 Validation — the four verdicts, ours, never the model's. */
export interface BriefValidation {
  readonly completeness: CheckVerdict
  readonly originality: CheckVerdict
  readonly fact: CheckVerdict
  readonly brand: CheckVerdict
  /** Why an idea was withheld or blocked. Empty when nothing was. */
  readonly withheldReasons: readonly string[]
}

/** §7.1 Handoff — what VIDEO needs to build a manifest after approval. */
export interface BriefHandoff {
  readonly briefId: string
  /** Bumped on every revision, so an approval names a specific version. */
  readonly version: number
  /**
   * The approval that cleared this brief, or null when unapproved.
   *
   * Null is the state every freshly written brief is in. VIDEO builds a
   * manifest "only after plan approval" (§7.1), so a null here is what stops
   * it — the field exists to be checked, not to be filled optimistically.
   */
  readonly approvalRef: string | null
}

/**
 * All seven components, absent. Spread into an idea that carries none.
 *
 * Named rather than written out, so a construction site cannot accidentally
 * supply six nulls and a stray value, and so the *reason* travels with it.
 *
 * Its main user is sample data. RD-10 forbids a fixture artifact entering a
 * customer-publishable report, and the strongest form of that guarantee is
 * structural: a sample idea that carries no components is reported incomplete
 * by `briefCompleteness`, so `checkGuarantee` refuses it with
 * `brief-incomplete` and **no amount of rendering can turn sample data into a
 * delivered guarantee.** Filling these in on a sample to make a screen look
 * finished would remove exactly that protection.
 */
export const UNWRITTEN_BRIEF_COMPONENTS = {
  objective: null,
  evidence: null,
  creativeDirection: null,
  clientFacts: null,
  restrictions: null,
  validation: null,
  handoff: null,
} as const

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length === 0) return null
  return trimmed.slice(0, max)
}

function row(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

/** Strings out of an unknown array, trimmed, capped, nulls dropped. */
function textList(value: unknown, max: number, limit: number): readonly string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((entry) => text(entry, max))
    .filter((entry): entry is string => entry !== null)
    .slice(0, limit)
}

export function parseObjective(value: unknown): BriefObjective | null {
  const source = row(value)
  if (!source) return null

  const goal = text(source.goal, 300)
  const audience = text(source.audience, 200)
  // Half an objective is not an objective: a goal with no audience cannot be
  // checked against the profile, and an audience with no goal says nothing.
  if (!goal || !audience) return null

  return { goal, audience }
}

const KNOWN_CLASSES: readonly EvidenceClass[] = [
  'post_observation',
  'industry_guidance',
  'unavailable',
]

/**
 * The class the model named, or `industry_guidance`.
 *
 * The fallback is deliberately the **weaker** class. `post_observation` is what
 * the gate counts toward a qualifying brief, so an unreadable or absent class
 * must never land there — guessing upward would let a typo manufacture a
 * qualifying observation. Grounding corrects the class from what we actually
 * hold, so this is only the floor.
 */
function parseClass(value: unknown): EvidenceClass {
  const named = text(value, 40)?.toLowerCase().replace(/[\s-]+/g, '_')
  return KNOWN_CLASSES.find((entry) => entry === named) ?? 'industry_guidance'
}

export function parseEvidenceRef(value: unknown): BriefEvidenceRef | null {
  const source = row(value)
  if (!source) return null

  const sourceRef = text(source.sourceRef ?? source.source_ref, 500)
  const relevance = text(source.relevance, 400)
  // A reference with no argument is a bare link, which the gate rejects anyway
  // (`evidence-not-relevant`). Dropped here so it never reaches a report.
  if (!sourceRef || !relevance) return null

  return {
    sourceRef,
    relevance,
    classification: parseClass(source.classification ?? source.evidenceClass),
    limitations: text(source.limitations, 300),
  }
}

/** Cap on evidence rows per brief. Enough to argue a format; not a dump. */
const MAX_EVIDENCE = 6

export function parseEvidenceRefs(value: unknown): readonly BriefEvidenceRef[] {
  if (!Array.isArray(value)) return []
  return value
    .map(parseEvidenceRef)
    .filter((entry): entry is BriefEvidenceRef => entry !== null)
    .slice(0, MAX_EVIDENCE)
}

/**
 * Shortest and longest a short we would brief. Outside this is a parse failure
 * rather than a clamp: a model that asked for a 4-second or 7-minute "short"
 * has misunderstood the task, and silently rewriting it to 30 would hide that.
 */
const MIN_TARGET_SECONDS = 5
const MAX_TARGET_SECONDS = 180

export function parseCreativeDirection(value: unknown): BriefCreativeDirection | null {
  const source = row(value)
  if (!source) return null

  const raw = source.targetSeconds ?? source.target_seconds
  const seconds = typeof raw === 'number' ? Math.round(raw) : Number.NaN
  if (!Number.isFinite(seconds) || seconds < MIN_TARGET_SECONDS || seconds > MAX_TARGET_SECONDS) {
    return null
  }

  const pacing = text(source.pacing, 200)
  const captionStyle = text(source.captionStyle ?? source.caption_style, 200)
  const brandTone = text(source.brandTone ?? source.brand_tone, 200)
  if (!pacing || !captionStyle || !brandTone) return null

  return {
    targetSeconds: seconds,
    pacing,
    captionStyle,
    brandTone,
    bRoll: text(source.bRoll ?? source.b_roll, 300),
  }
}

/** Cap on fact references per brief. */
const MAX_FACT_REFS = 8

export function parseClientFacts(value: unknown): BriefClientFacts | null {
  const source = row(value)
  if (!source) return null

  const cta = text(source.cta, 200)
  if (!cta) return null

  // An empty reference list is kept rather than refused. Grounding is what
  // empties it when the model cited facts we do not hold, and a brief whose
  // references were all ungrounded must survive to be reported as incomplete —
  // not vanish and be counted as a parse failure.
  return {
    factRefs: textList(source.factRefs ?? source.fact_refs, 240, MAX_FACT_REFS),
    cta,
  }
}

/** Cap on avoid-list entries carried onto a brief. */
const MAX_AVOID = 12

export function parseRestrictions(value: unknown): BriefRestrictions | null {
  const source = row(value)
  if (!source) return null

  const consent = text(source.consent, 300)
  const aiDisclosure = text(source.aiDisclosure ?? source.ai_disclosure, 300)
  if (!consent || !aiDisclosure) return null

  return {
    avoid: textList(source.avoid, 200, MAX_AVOID),
    consent,
    aiDisclosure,
  }
}

function verdict(value: unknown): CheckVerdict {
  const named = text(value, 20)
  if (named === 'passed' || named === 'failed') return named
  // Anything unreadable is `not-checked`, which the gate fails with its own
  // code. There is no fourth value meaning "probably fine" (D126).
  return 'not-checked'
}

/** Cap on withheld reasons recorded per brief. */
const MAX_WITHHELD = 8

export function parseValidation(value: unknown): BriefValidation | null {
  const source = row(value)
  if (!source) return null

  return {
    completeness: verdict(source.completeness),
    originality: verdict(source.originality),
    fact: verdict(source.fact),
    brand: verdict(source.brand),
    withheldReasons: textList(
      source.withheldReasons ?? source.withheld_reasons,
      300,
      MAX_WITHHELD,
    ),
  }
}

export function parseHandoff(value: unknown): BriefHandoff | null {
  const source = row(value)
  if (!source) return null

  const briefId = text(source.briefId ?? source.brief_id, 120)
  if (!briefId) return null

  const raw = source.version
  const version = typeof raw === 'number' && Number.isFinite(raw) ? Math.trunc(raw) : 1
  // Version 0 or negative is a malformed identity, not a first draft.
  if (version < 1) return null

  return {
    briefId,
    version,
    approvalRef: text(source.approvalRef ?? source.approval_ref, 120),
  }
}
