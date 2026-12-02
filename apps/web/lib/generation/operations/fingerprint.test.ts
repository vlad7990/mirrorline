/**
 * Two requests are the same piece of work, or they are not.
 *
 * Every test here is about one of two failures, and they pull in opposite
 * directions:
 *
 * - **Too coarse** — two different requests hashing alike, so the second is
 *   silently handed the first one's operation and a client gets a scene they
 *   did not ask for.
 * - **Too fine** — one request hashing differently on a retry, so a duplicate
 *   is not recognised and the work is bought twice.
 *
 * So the field-by-field cases are not padding. Each asserts which side of that
 * line one field falls on, and the two "these are the same" cases assert the
 * other side.
 */

import { describe, expect, test } from 'vitest'

import { fixtureAuthority, OTHER_FIXTURE_WORKSPACE_ID } from '../authority-fixtures'
import { promptRef } from '../prompt-ref'
import type { BrandKit, GenerationRequest } from '../types'
import { requestFingerprint } from './fingerprint'
import { GENERATION_POLICY_VERSION } from './policy'

const BRAND: BrandKit = {
  brandName: 'Pawsitive Steps',
  look: 'muted sage and warm cream',
  captionStyle: 'bold lower-third',
  avoid: ['choke chains', 'prong collars'],
}

const WORKSPACE = await fixtureAuthority()
const OTHER_WORKSPACE = await fixtureAuthority(OTHER_FIXTURE_WORKSPACE_ID)

const PROMPT = 'A worn tennis ball on wet grass, shallow depth of field'

const REQUEST: GenerationRequest = {
  workspace: WORKSPACE,
  idempotencyKey: 'fingerprint-fixture-key',
  generationPolicy: GENERATION_POLICY_VERSION,
  beat: { ideaTitle: 'Three leash mistakes', label: 'Hook' },
  prompt: PROMPT,
  brand: BRAND,
  kind: 'clip',
  aspectRatio: '9:16',
  seconds: 4,
  resolution: '720p',
  contentClass: 'preview_only',
  maxSpendUsd: 0.5,
}

describe('the shape of the digest', () => {
  test('is sixty-four lowercase hex characters', () => {
    expect(requestFingerprint(REQUEST)).toMatch(/^[0-9a-f]{64}$/)
  })

  test('matches the column constraint the migration enforces', () => {
    // `generation_operations_fingerprint_check` is `^[0-9a-f]{64}$`. A digest
    // this function produced must be insertable, or the first reservation
    // fails on a constraint nobody was testing against.
    expect(requestFingerprint(REQUEST)).toHaveLength(64)
  })

  test('is stable across calls', () => {
    expect(requestFingerprint(REQUEST)).toBe(requestFingerprint(REQUEST))
  })
})

describe('what counts as the same piece of work', () => {
  test('the idempotency key itself is not part of the identity', () => {
    // It must not be. The whole point of the fingerprint is to be compared
    // *against a row found by that key*, so including it would make every
    // comparison trivially equal and the conflict case unreachable.
    const other = requestFingerprint({ ...REQUEST, idempotencyKey: 'a-completely-different-key' })

    expect(other).toBe(requestFingerprint(REQUEST))
  })

  test('the order of the avoid list does not matter', () => {
    const reversed = requestFingerprint({
      ...REQUEST,
      brand: { ...BRAND, avoid: ['prong collars', 'choke chains'] },
    })

    // A client's "never show" list is a set. Two profiles naming the same two
    // things in a different order are one request, and a fingerprint that
    // disagreed would turn a retry into a second bill.
    expect(reversed).toBe(requestFingerprint(REQUEST))
  })
})

describe('what makes it a different piece of work', () => {
  const changes: readonly [string, Partial<GenerationRequest>][] = [
    ['another workspace', { workspace: OTHER_WORKSPACE }],
    ['a still instead of a clip', { kind: 'image' }],
    ['a different shape', { aspectRatio: '1:1' }],
    ['a different resolution', { resolution: '480p' }],
    ['a different duration', { seconds: 5 }],
    ['no duration at all', { seconds: undefined }],
    ['a different content class', { contentClass: 'client_publishable' }],
    ['a different authorised ceiling', { maxSpendUsd: 0.25 }],
    ['a different beat', { beat: { ideaTitle: 'Three leash mistakes', label: 'Payoff' } }],
    ['a different idea', { beat: { ideaTitle: 'Morning bake', label: 'Hook' } }],
    ['a different prompt', { prompt: 'A quiet kitchen at dawn' }],
    ['a different brand name', { brand: { ...BRAND, brandName: 'Someone Else' } }],
    ['a different look', { brand: { ...BRAND, look: 'high contrast, hard light' } }],
    ['a different caption style', { brand: { ...BRAND, captionStyle: 'centred karaoke' } }],
    [
      'one more thing to avoid',
      { brand: { ...BRAND, avoid: [...BRAND.avoid, 'retractable leads'] } },
    ],
  ]

  test.each(changes)('%s changes the digest', (_label, change) => {
    expect(requestFingerprint({ ...REQUEST, ...change })).not.toBe(requestFingerprint(REQUEST))
  })

  test('a null field is distinguishable from an empty one', () => {
    // The separator-and-absent-marker case. Without a distinct marker for
    // `null`, a brand with no look and a brand whose look is `''` would hash
    // alike — and so would several other pairs, by shifting fields across the
    // delimiter.
    const absent = requestFingerprint({ ...REQUEST, brand: { ...BRAND, look: null } })
    const empty = requestFingerprint({ ...REQUEST, brand: { ...BRAND, look: '' } })

    expect(absent).not.toBe(empty)
  })

  test('fields cannot be shifted across the separator', () => {
    // The classic delimiter problem: if the separator were a comma, a brand
    // name ending in one could absorb the next field. The unit separator cannot
    // appear in any value these fields hold, and this asserts the property
    // rather than the implementation.
    const shifted = requestFingerprint({
      ...REQUEST,
      brand: { ...BRAND, brandName: 'Paws', look: 'itive Steps,muted sage and warm cream' },
    })

    expect(shifted).not.toBe(requestFingerprint(REQUEST))
  })
})

describe('what the digest does not carry', () => {
  test('two prompts with one reference hash alike', () => {
    // `promptRef` normalises case and whitespace, so these are one prompt by
    // design — and the fingerprint inherits that, which is the right
    // inheritance: a stray double space is not a new request.
    const spaced = { ...REQUEST, prompt: `  ${PROMPT.toUpperCase()}  ` }

    expect(promptRef(spaced.prompt)).toBe(promptRef(REQUEST.prompt))
    expect(requestFingerprint(spaced)).toBe(requestFingerprint(REQUEST))
  })

  test('an unauthorised workspace cannot be fingerprinted at all', () => {
    const forged = { workspaceId: OTHER_FIXTURE_WORKSPACE_ID } as unknown as typeof WORKSPACE

    // The fail-closed check lands before the first durable write rather than
    // after it: there is no digest to insert, so there is no row to insert it
    // into.
    expect(() => requestFingerprint({ ...REQUEST, workspace: forged })).toThrow(
      'not an authorised workspace',
    )
  })
})
