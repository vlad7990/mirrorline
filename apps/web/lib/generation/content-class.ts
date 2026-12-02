/**
 * Content class, and the one thing it must never do: widen.
 *
 * ============================================================================
 * Why this is a module and not a string field
 * ============================================================================
 *
 * Master §5 (owner decisions, 30 November 2026): the three content classes are
 * "immutable per artifact lineage", and "provider jobs never choose content
 * class or set approval". VT-05 is the gate that proves it: a `preview_only`
 * asset cannot become publishable by relabel, approval type, destination,
 * workspace change, export path or by being the parent of something new.
 *
 * Six routes, one rule. A boolean on an asset would have to be checked at each
 * of the six independently, and the sixth would be the one nobody remembered.
 * So the rule lives here, the routes call it, and `content-class.test.ts`
 * enumerates the prohibited transitions rather than trusting that each caller
 * remembered.
 *
 * This file follows the argument `types.ts` already makes about absent fields:
 * *"a field that exists is a field somebody fills in eighteen months from now,
 * in a hurry, for a good reason."* There is deliberately **no**
 * `promoteContentClass`, no `setContentClass`, no `override` parameter and no
 * force flag. Promotion is not a guarded operation here; it is an operation
 * that does not exist. Re-classification, if it is ever legitimate, has to
 * arrive in a diff somebody reviews.
 *
 * ============================================================================
 * What this does NOT enforce, and who does
 * ============================================================================
 *
 * - **The 20% generated-visual coverage ceiling** belongs to VIDEO. Coverage is
 *   a property of a finished timeline, not of one generated scene, and GEN
 *   cannot see the timeline. GEN records the class; VIDEO computes coverage and
 *   refuses the render. Duplicating a fraction here would produce a second
 *   answer that disagrees with the real one.
 * - **Final authenticity enforcement at render** is VIDEO's, per
 *   `GEN_IMPLEMENTATION.md §1`.
 *
 * Both are recorded as dependencies rather than reimplemented.
 */

/**
 * The three classes, in the order master §5 names them.
 *
 * `preview_only` is first because it is the default a fail-closed reader lands
 * on, and because it is the one the rest of this file exists to protect.
 */
export const CONTENT_CLASSES = ['preview_only', 'client_publishable', 'internal_marketing'] as const

export type ContentClass = (typeof CONTENT_CLASSES)[number]

/**
 * The only class a client may be shown or billed for.
 *
 * `internal_marketing` is **not** publishable to a client: it is MirrorLine's
 * own material, made under our own rights, and delivering it to a client's
 * account is a different rights question wearing the same file extension.
 */
export function isClientPublishable(contentClass: ContentClass): boolean {
  return contentClass === 'client_publishable'
}

/** Whether this class may leave MirrorLine at all, to anyone, as finished work. */
export function isDeliverable(contentClass: ContentClass): boolean {
  return contentClass !== 'preview_only'
}

/**
 * Read a class from untrusted input — a form field, a column, a provider
 * response, a JSON body.
 *
 * Returns `null` for anything unrecognised, **including `undefined` and an
 * empty string**, and callers must treat `null` as a refusal rather than as a
 * default. That is the fail-closed half of the rule; there is deliberately no
 * fallback-to-safest overload, because a parse that silently yields the safest
 * class turns a typo in `client_publishable` into a preview asset nobody can
 * find.
 */
export function parseContentClass(raw: unknown): ContentClass | null {
  if (typeof raw !== 'string') return null
  return (CONTENT_CLASSES as readonly string[]).includes(raw) ? (raw as ContentClass) : null
}

/**
 * Why a content-class operation was refused. Codes, so the log line and the
 * screen copy are built from one list and cannot drift — the pattern
 * `view-model.ts` already uses for omission reasons.
 */
export const CLASS_VIOLATIONS = [
  /** The incoming class differs from the one the artifact was created with. */
  'immutable',
  /** The class was absent or unrecognised, so nothing can be assumed. */
  'unreadable',
  /** A `preview_only` input would have produced a wider output. */
  'derived-widens',
  /** The destination is not allowed to receive this class. */
  'destination-forbidden',
] as const

export type ClassViolation = (typeof CLASS_VIOLATIONS)[number]

export interface ClassCheck {
  readonly allowed: boolean
  /** Null when allowed. */
  readonly violation: ClassViolation | null
  /** For the log. Never contains a prompt or client text. */
  readonly reason: string | null
}

const OK: ClassCheck = { allowed: true, violation: null, reason: null }

function deny(violation: ClassViolation, reason: string): ClassCheck {
  return { allowed: false, violation, reason }
}

/**
 * The whole rule: a class, once written, is the class for ever.
 *
 * This is the single check behind relabelling, approval and workspace movement.
 * All three are the same operation wearing different names — something arrives
 * carrying a class, and an artifact already has one. They differ only in which
 * route noticed.
 *
 * Note that it refuses **any** difference rather than only widening ones. A
 * narrowing re-label (`client_publishable` → `preview_only`) is also refused,
 * because "immutable" is simpler to reason about than "immutable upward", and
 * because a narrowing relabel is how a publishable asset quietly disappears
 * from an audit that filters on its class.
 */
export function checkClassUnchanged(existing: ContentClass, incoming: unknown): ClassCheck {
  const parsed = parseContentClass(incoming)
  if (parsed === null) {
    return deny('unreadable', 'the incoming content class was absent or unrecognised')
  }
  if (parsed !== existing) {
    return deny('immutable', `content class is ${existing} and cannot become ${parsed}`)
  }
  return OK
}

/**
 * The class a new artifact derived from existing ones must carry.
 *
 * **The most restrictive input wins, and `preview_only` is absorbing.** Cut a
 * publishable clip together with one preview-only scene and the result is
 * preview-only; there is no proportion of preview material small enough to
 * stop being preview material.
 *
 * Mixing `client_publishable` with `internal_marketing` is not a widening
 * question but a rights question — the two rest on different permissions — so
 * it resolves to `preview_only` as well rather than guessing which rights
 * basis survived.
 *
 * An empty input list returns `preview_only`: deriving from nothing is not a
 * licence to publish.
 */
export function derivedContentClass(inputs: readonly ContentClass[]): ContentClass {
  if (inputs.length === 0) return 'preview_only'
  const distinct = new Set(inputs)
  if (distinct.has('preview_only')) return 'preview_only'
  if (distinct.size > 1) return 'preview_only'

  // One distinct class and at least one input, so `first` is present. The
  // fallback is not dead defensiveness: `noUncheckedIndexedAccess` is on, and
  // the safe value to fall back to is the restrictive one either way.
  const [first] = inputs
  return first ?? 'preview_only'
}

/**
 * Whether a derived artifact's declared class is legitimate for its parents.
 *
 * Separate from `derivedContentClass` because the two answer different
 * questions: that one computes what the class *should* be, this one refuses a
 * class somebody *claimed*. A caller that only ever used the computed value
 * would never need this — and every caller eventually accepts a value from
 * somewhere else.
 */
export function checkDerivedClass(parents: readonly ContentClass[], claimed: unknown): ClassCheck {
  const parsed = parseContentClass(claimed)
  if (parsed === null) {
    return deny('unreadable', 'the derived content class was absent or unrecognised')
  }
  const required = derivedContentClass(parents)
  if (parsed !== required) {
    return deny(
      'derived-widens',
      `parents require ${required} and the derived artifact claimed ${parsed}`,
    )
  }
  return OK
}

/**
 * Where an artifact is allowed to go.
 *
 * `client-account` is a client's connected platform account; `client-delivery`
 * is anything handed to the client as finished work (a download, a report, an
 * export); `internal` is MirrorLine's own channels; `studio-preview` is the
 * client's own screen inside the studio, which is what `preview_only` exists
 * for and the only destination it may reach.
 */
export const DESTINATIONS = [
  'studio-preview',
  'client-delivery',
  'client-account',
  'internal',
] as const

export type Destination = (typeof DESTINATIONS)[number]

/**
 * Destination and export are the same check, and this is it.
 *
 * `preview_only` reaches exactly one destination. `internal_marketing` reaches
 * our own channels and our own screens, never the client's account or a client
 * deliverable. `client_publishable` reaches everything, because a publishable
 * asset shown on an internal screen is not a rights problem.
 */
export function checkDestination(contentClass: ContentClass, destination: Destination): ClassCheck {
  const allowed: Readonly<Record<ContentClass, readonly Destination[]>> = {
    preview_only: ['studio-preview'],
    internal_marketing: ['internal', 'studio-preview'],
    client_publishable: ['studio-preview', 'client-delivery', 'client-account', 'internal'],
  }

  if (!allowed[contentClass].includes(destination)) {
    return deny('destination-forbidden', `${contentClass} may not reach ${destination}`)
  }
  return OK
}
