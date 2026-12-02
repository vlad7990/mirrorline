/**
 * What a request *means*, as sixty-four hex characters.
 *
 * ============================================================================
 * Why an idempotency key is not enough on its own
 * ============================================================================
 *
 * A key answers "have I seen this before". It cannot answer "is this the same
 * thing", and the difference is a real failure: a caller that retries with the
 * same key but a changed prompt, duration or resolution is asking for different
 * work under an old receipt. Handing back the first operation would deliver the
 * wrong scene and report success; reserving again would bill twice for one key.
 *
 * So the key is accompanied by a fingerprint, and a mismatch is a **conflict**
 * — its own refusal, with its own SQLSTATE, which neither of the other two
 * answers can be mistaken for.
 *
 * ============================================================================
 * The prompt is not in it, and the hash is still cryptographic
 * ============================================================================
 *
 * `promptRef` is what represents the prompt here, for `agent_runs.reason`'s
 * rule: the client's text does not travel next to an identifier. The
 * fingerprint therefore covers the prompt's *reference*, which changes whenever
 * the prompt does and reveals nothing.
 *
 * SHA-256 rather than `promptRef`'s FNV-1a, and the reasoning is the inverse of
 * that module's. `prompt-ref.ts` chose a weak hash deliberately — *"this is an
 * identifier, not a security boundary… reaching for a cryptographic hash here
 * would suggest it was protecting something"*. This one **is** load-bearing: a
 * collision would let one request pass as another under a key it does not own,
 * which is a conflict silently accepted. Sixty-four bits of FNV is not the
 * thing to put between those two outcomes.
 *
 * That is also why this file is `server-only` and `prompt-ref.ts` is not:
 * `node:crypto` must stay off the client side of the import graph, and
 * `server-only.test.ts` walks that graph to prove it.
 */

import 'server-only'

import { createHash } from 'node:crypto'

import { promptRef } from '../prompt-ref'
import type { GenerationRequest } from '../types'
import { workspaceIdOf } from '../workspace-authority'

/**
 * The delimiters, built from char codes rather than written as characters.
 *
 * The first draft of this file embedded the real control bytes. The result:
 * `file(1)` reported the source as `data`, `grep` treated it as binary and
 * printed nothing, and a reviewer would have seen a diff full of replacement
 * glyphs. A delimiter nobody can grep for is a delimiter nobody can review, so
 * the source stays plain ASCII and the bytes are produced at runtime.
 *
 * The choice of character is the usual one. Unit separator (31) cannot appear
 * in a prompt reference, a resolution, a UUID or a number, so no field can
 * smuggle the separator into its own value — which is what makes
 * `['a,b', 'c']` and `['a', 'b,c']` serialise differently, as they must.
 */
const SEPARATOR = String.fromCharCode(31)

/** Record separator (30), one level down, for the list joined before the fields. */
const LIST_SEPARATOR = String.fromCharCode(30)

/** NUL (0) for an absent field, so `null` cannot collide with `''`. */
const ABSENT = String.fromCharCode(0)

/**
 * The fields that make two requests the same piece of work.
 *
 * An **allow-list**, written out field by field rather than a spread of the
 * request, and that is the whole design of this function. Hashing the object
 * would mean any field added later silently joins the identity — so a new
 * optional parameter nobody thought about would make a retry look like a
 * different request and reserve a second time. A list has to be edited on
 * purpose.
 *
 * Ordered, because the serialisation below is positional: a canonical form
 * whose order depended on key insertion would produce two digests for one
 * request depending on how the object was built.
 */
function canonicalForm(request: GenerationRequest): readonly (string | number | null)[] {
  return [
    // Through `workspaceIdOf`, so a request whose workspace was never
    // authorised cannot even be fingerprinted — the fail-closed check lands
    // before the first durable write rather than after it.
    workspaceIdOf(request.workspace),
    request.kind,
    request.aspectRatio,
    request.resolution,
    request.seconds ?? null,
    request.contentClass,
    request.generationPolicy,
    // Part of the identity, not metadata about it. A caller that retries the
    // same scene while authorising a different ceiling has changed what it
    // asked for, and the reservation it gets should be a new one.
    request.maxSpendUsd,
    request.beat.ideaTitle,
    request.beat.label,
    // The reference, never the prompt.
    promptRef(request.prompt),
    request.brand.brandName,
    request.brand.look,
    request.brand.captionStyle,
    // Sorted, because a client's "never show" list is a set. Two profiles
    // listing the same two things in a different order are one request, and a
    // fingerprint that disagreed would turn a retry into a second bill.
    [...request.brand.avoid].sort().join(LIST_SEPARATOR),
  ]
}

/**
 * Sixty-four lowercase hex characters, stable across processes and deploys.
 *
 * Stable matters more than it sounds: the fingerprint is compared against one
 * stored days earlier by a different process, so anything environment-dependent
 * in here — a locale, a clock, an object key order — would turn a legitimate
 * retry into a conflict nobody can explain.
 */
export function requestFingerprint(request: GenerationRequest): string {
  const canonical = canonicalForm(request)
    .map((value) => (value === null ? ABSENT : String(value)))
    .join(SEPARATOR)

  return createHash('sha256').update(canonical, 'utf8').digest('hex')
}
