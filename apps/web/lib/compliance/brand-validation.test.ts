/**
 * The revision binding — what makes one paid call reusable, and what makes it
 * stop being reusable.
 *
 * Every assertion here asks the same question from both sides: **reuse exactly
 * what was assessed, and nothing else.** A binding that is too loose reuses a
 * verdict about different text, which is the failure the identity-keyed seam
 * was built to prevent. One that is too tight invalidates sound assessments and
 * bills again for an answer we already hold.
 *
 * So the tests come in pairs. For each input, one test that changing it
 * invalidates, and one that changing something the assessor never saw does not.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

import { BRAND_SYSTEM } from './brand-assessor'
import {
  APPROVED_FACTS,
  EMPTY_PROFILE,
  FORCE_FREE_TRAINER,
  assessmentWith,
  briefWith,
} from './brand-fixtures'
import { brandRequirementsFor } from './brand-requirements'
import type { StoredBrandAssessment } from './brand-validation'
import {
  BRAND_VALIDATION_POLICY_VERSION,
  brandChecksFromStored,
  brandRevision,
  briefRevision,
  isCurrent,
  revisionFor,
  stalenessOf,
  unvalidatedBriefs,
} from './brand-validation'

const REQUIREMENTS = brandRequirementsFor(FORCE_FREE_TRAINER, APPROVED_FACTS)

function storedFor(
  idea = briefWith(),
  overrides: Partial<StoredBrandAssessment> = {},
): StoredBrandAssessment {
  return { ...revisionFor(idea, REQUIREMENTS), assessment: assessmentWith(), ...overrides }
}

describe('a revision is a digest, not an opinion', () => {
  test('is a sha-256 hex digest, which is what the schema accepts', () => {
    // `brand_validations.brief_revision` carries a `~ '^[0-9a-f]{64}$'` check,
    // so a shape change here would be refused by the database. This fails
    // first, with a sentence.
    expect(briefRevision(briefWith())).toMatch(/^[0-9a-f]{64}$/)
    expect(brandRevision(REQUIREMENTS)).toMatch(/^[0-9a-f]{64}$/)
  })

  test('is stable across calls, so a second render reuses the first answer', () => {
    const idea = briefWith()

    expect(briefRevision(idea)).toBe(briefRevision(idea))
  })

  test('is stable across two equal briefs built separately', () => {
    // The property persistence depends on. Were this identity-based, every
    // request would mint a new revision and nothing would ever be reused.
    expect(briefRevision(briefWith())).toBe(briefRevision(briefWith()))
  })
})

describe('what invalidates an assessment', () => {
  test('editing the brief does', () => {
    const before = briefWith({ hook: 'Your dog ignores you at the park.' })
    const after = briefWith({ hook: 'Your dog ignores you everywhere.' })

    expect(briefRevision(after)).not.toBe(briefRevision(before))
  })

  test('changing the brand profile does', () => {
    const other = brandRequirementsFor(EMPTY_PROFILE, APPROVED_FACTS)

    expect(brandRevision(other)).not.toBe(brandRevision(REQUIREMENTS))
  })

  test('a policy bump does, and names itself', () => {
    const current = revisionFor(briefWith(), REQUIREMENTS)
    const stored = { ...current, policyVersion: '1999-01-01' }

    expect(isCurrent(stored, current)).toBe(false)
    expect(stalenessOf(stored, current)).toEqual(['policy-changed'])
  })

  test('two changes at once are both reported', () => {
    // A reviewer told "the brief changed" when the profile changed too would be
    // acting on half the picture.
    const current = revisionFor(briefWith(), REQUIREMENTS)
    const stored = {
      briefRevision: 'a'.repeat(64),
      brandRevision: 'b'.repeat(64),
      policyVersion: current.policyVersion,
    }

    expect(stalenessOf(stored, current)).toEqual(['brief-edited', 'brand-profile-changed'])
  })
})

describe('what does not invalidate an assessment', () => {
  test('a field the assessor never sees does not', () => {
    // `handoff` is minted at delivery and is not in `briefAsText`. Invalidating
    // on it would bill again for an answer that is still correct.
    const plain = briefWith()
    const withHandoff = briefWith({
      handoff: { briefId: 'brief-7', version: 3, approvalRef: null },
    })

    expect(briefRevision(withHandoff)).toBe(briefRevision(plain))
  })

  test('the policy version is a deliberate label beside a real question', () => {
    // Not a digest of the prompt — that would churn on a comma and invalidate
    // every stored row over a typo fix. This asserts the pairing is deliberate:
    // the constant is a date label and the prompt it labels is substantial.
    // Bumping it is a decision; this is the reminder the two belong together.
    expect(BRAND_VALIDATION_POLICY_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(BRAND_SYSTEM.length).toBeGreaterThan(500)
  })
})

describe('rehydration', () => {
  test('a current record becomes a verdict', () => {
    const idea = briefWith()

    const results = brandChecksFromStored({
      ideas: [idea],
      requirements: REQUIREMENTS,
      stored: [storedFor(idea)],
    })

    expect(results.get(idea)?.verdict).toBe('passed')
  })

  test('a stale record produces no entry at all', () => {
    // Not a downgraded verdict and not a warning — no entry, so the seam's own
    // fail-closed branch is the one that fires.
    const idea = briefWith()

    const results = brandChecksFromStored({
      ideas: [idea],
      requirements: REQUIREMENTS,
      stored: [storedFor(idea, { policyVersion: '1999-01-01' })],
    })

    expect(results.has(idea)).toBe(false)
  })

  test('one brief’s assessment never becomes its neighbour’s', () => {
    const checked = briefWith({ hook: 'The checked opening.' })
    const unchecked = briefWith({ hook: 'The unchecked opening.' })

    const results = brandChecksFromStored({
      ideas: [checked, unchecked],
      requirements: REQUIREMENTS,
      stored: [storedFor(checked)],
    })

    expect(results.has(checked)).toBe(true)
    expect(results.has(unchecked)).toBe(false)
  })

  test('our own rules are recomputed rather than read from the record', () => {
    // The reason no verdict is stored. A brief promising a platform outcome
    // fails the deterministic leg even though the stored assessment was clean —
    // with no paid call and no stored-data rewrite.
    const idea = briefWith({ hook: 'Guaranteed 10,000 views on every post.' })

    const results = brandChecksFromStored({
      ideas: [idea],
      requirements: REQUIREMENTS,
      stored: [storedFor(idea)],
    })

    expect(results.get(idea)?.verdict).not.toBe('passed')
    expect(results.get(idea)?.failures).toContain('objective-violation')
  })
})

describe('what still needs paying for', () => {
  test('a current brief is not in the list', () => {
    const idea = briefWith()

    expect(
      unvalidatedBriefs({ ideas: [idea], requirements: REQUIREMENTS, stored: [storedFor(idea)] }),
    ).toEqual([])
  })

  test('a never-assessed brief is listed with no staleness', () => {
    const idea = briefWith()

    const pending = unvalidatedBriefs({ ideas: [idea], requirements: REQUIREMENTS, stored: [] })

    expect(pending).toHaveLength(1)
    expect(pending[0]?.staleness).toEqual([])
  })

  test('a stale brief is listed with what moved', () => {
    const idea = briefWith()

    const pending = unvalidatedBriefs({
      ideas: [idea],
      requirements: REQUIREMENTS,
      stored: [storedFor(idea, { policyVersion: '1999-01-01' })],
    })

    expect(pending).toHaveLength(1)
    expect(pending[0]?.staleness).toEqual(['policy-changed'])
  })

  test('carries the revision the caller should store against', () => {
    // So the runner does not derive it a second time and risk deriving it
    // differently.
    const idea = briefWith()

    const pending = unvalidatedBriefs({ ideas: [idea], requirements: REQUIREMENTS, stored: [] })

    expect(pending[0]?.revision).toEqual(revisionFor(idea, REQUIREMENTS))
  })
})

/**
 * The code and the schema agree, asserted by reading the schema.
 *
 * `drafts.test.ts` established this: it reads its own migration so `MAX_ATTEMPTS`
 * and the `attempts between 1 and 2` constraint cannot drift apart silently. The
 * same risk exists here in two places — the digest shape and the decision
 * vocabulary — and the symptom of drift would be a write the database refuses at
 * runtime, in production, with a PostgREST error.
 */
describe('the migration and this module agree', () => {
  const MIGRATION = readFileSync(
    path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../../../supabase/migrations/20261201150000_brand_validations.sql',
    ),
    'utf8',
  )

  test('the migration was found, so a clean result means something', () => {
    expect(MIGRATION).toContain('create table if not exists public.brand_validations')
  })

  test('accepts the digest shape this module produces', () => {
    // Both columns carry the same check, and a digest that failed it would be
    // refused at insert time rather than here.
    const constraint = /brief_revision text not null check \(brief_revision ~ '\^\[0-9a-f\]\{64\}\$'\)/
    expect(MIGRATION).toMatch(constraint)
    expect(briefRevision(briefWith())).toMatch(/^[0-9a-f]{64}$/)
  })

  test('keys idempotency on the whole revision, not on the brief alone', () => {
    // A unique constraint on fewer columns would make a policy bump unstorable;
    // on more, it would never deduplicate.
    expect(MIGRATION).toContain(
      'unique (report_id, brief_revision, brand_revision, policy_version)',
    )
  })

  test('binds a review to the validation it reviewed', () => {
    // The composite foreign key is what makes approval revision-bound by
    // construction. Losing it would let an approval outlive an edit.
    expect(MIGRATION).toContain('constraint brand_reviews_needs_its_validation')
    expect(MIGRATION).toContain('references public.brand_validations')
  })

  test('refuses to store a failed assessment', () => {
    // `not null` is what makes "a stored failure" unrepresentable rather than
    // merely discouraged.
    expect(MIGRATION).toContain('assessment jsonb not null')
  })
})
