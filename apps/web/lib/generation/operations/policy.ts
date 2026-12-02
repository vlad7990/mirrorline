/**
 * Which version of the publication policy authorised this operation.
 *
 * ============================================================================
 * What this field is, and the thing it deliberately is not
 * ============================================================================
 *
 * Master §16.3 — "Content classification and publication policy" — is the rule
 * set that decides what a generated scene may ever become: which approval it
 * needs, whether it may be published at all, and what the visible-generated cap
 * is. Those rules live in the master document and, for the part this
 * application enforces, in `content-class.ts`.
 *
 * This module does **not** restate them. It records the *version in force* when
 * an operation was authorised, for one reason that only shows up later: a
 * reservation can outlive a deploy. An operation reserved on Monday under one
 * policy and reconciled on Friday under another must not be advanced by code
 * that no longer knows which rules applied to it. So `reconcile.ts` fails
 * closed on a value this build does not recognise, and a person decides.
 *
 * Two things it is not:
 *
 * 1. **Not a second content-class vocabulary.** The classes are
 *    `preview_only`, `client_publishable` and `internal_marketing`, they come
 *    from master §16.3, and inventing a parallel set of policy names per class
 *    would be exactly the competing vocabulary the architecture lock forbids.
 * 2. **Not the 20% cap.** That is computed against the **finished timeline**
 *    and enforced by VIDEO. Storing a copy of it here would be a second
 *    opinion about a number somebody else owns, and the first time the two
 *    disagreed the generated side would be the one that was wrong.
 */

/**
 * The version string, pointing at the section that holds the rules.
 *
 * Named after the document rather than after a date, because the thing a
 * reconciliation needs to know is *which rules*, not *when*. Bumped when
 * §16.3's substance changes, which makes every operation reserved under the old
 * one visible instead of silently re-interpreted.
 */
export const GENERATION_POLICY_VERSION = 'publication-policy/16.3'

/**
 * Every policy version this build can act on.
 *
 * One entry today. The array exists rather than a bare equality check because
 * the interesting moment is the *second* entry: a deploy that adds a version
 * must keep accepting the previous one for as long as operations reserved under
 * it are still open, and a list makes that a one-line change instead of a
 * rewrite of the check.
 */
export const KNOWN_GENERATION_POLICIES: readonly string[] = [GENERATION_POLICY_VERSION]

/** The type a request carries. A union of one, which is the honest shape. */
export type GenerationPolicy = typeof GENERATION_POLICY_VERSION

/**
 * Is this a policy this build understands.
 *
 * Fail-closed by construction: an unrecognised string is not upgraded, mapped
 * or defaulted. `reconcile.ts` turns a `false` here into "a person decides",
 * never into "proceed as if it were current".
 */
export function isKnownGenerationPolicy(value: unknown): value is GenerationPolicy {
  return typeof value === 'string' && KNOWN_GENERATION_POLICIES.includes(value)
}
