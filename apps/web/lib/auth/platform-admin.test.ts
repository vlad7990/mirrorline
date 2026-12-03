/**
 * P0's authorization regression tests.
 *
 * Two properties, and the first is the whole packet:
 *
 * 1. **Nobody is a platform administrator.** Not an anonymous caller, not an
 *    ordinary customer, not an owner — because the predicate consults nothing
 *    about the caller at all. A test that signed somebody in to check would be
 *    asserting less than this one does: there is no input that changes the
 *    answer, and that is the claim worth locking down.
 * 2. **`requirePlatformAdmin` refuses with a 404.** Specifically `notFound()`
 *    and not a redirect or a thrown 403 — a 403 would confirm an
 *    administrative surface is there, and a redirect to `/sign-in` would imply
 *    that signing in is the missing piece. It is not.
 *
 * `next/navigation` is mocked because `notFound()` throws a framework-private
 * digest error that only a Next render can interpret. The mock asserts *that it
 * was called*, which is the decision this module makes; what Next then does
 * with it is Next's own well-tested behaviour.
 */

import { beforeEach, describe, expect, test, vi } from 'vitest'

const notFound = vi.fn(() => {
  // The real one throws, and the throw is load-bearing: a `requirePlatformAdmin`
  // that called `notFound()` without it returning `never` would carry on and
  // render the page. Throwing here keeps the mock honest about that.
  throw new Error('NEXT_NOT_FOUND')
})

vi.mock('next/navigation', () => ({ notFound }))

const { isPlatformAdmin, requirePlatformAdmin } = await import('./platform-admin')

beforeEach(() => {
  notFound.mockClear()
})

describe('isPlatformAdmin', () => {
  test('is false, and is false for every caller', async () => {
    // Arrange / Act — there is no argument, which is the point: no session, no
    // header and no claim can change this answer before Packet 2.
    await expect(isPlatformAdmin()).resolves.toBe(false)
  })

  test('is false on repeat calls, so nothing is memoised into a yes', async () => {
    await expect(isPlatformAdmin()).resolves.toBe(false)
    await expect(isPlatformAdmin()).resolves.toBe(false)
    await expect(isPlatformAdmin()).resolves.toBe(false)
  })

  /**
   * The escalation test from the assessment's §8 table, at the only layer that
   * can carry it today.
   *
   * There is no `platform_admins` table yet, so "a member cannot insert
   * themselves into it" is Packet 2's live-database test. What *can* be
   * asserted now is that this predicate reads nothing a user can write: no
   * environment variable, no metadata, no email list. The body is a constant,
   * so there is no input to forge.
   */
  test('consults nothing a user could influence', async () => {
    process.env.PLATFORM_ADMIN_EMAILS = 'attacker@example.org'
    process.env.IS_PLATFORM_ADMIN = 'true'
    process.env.SUPER_ADMIN = '1'

    await expect(isPlatformAdmin()).resolves.toBe(false)

    delete process.env.PLATFORM_ADMIN_EMAILS
    delete process.env.IS_PLATFORM_ADMIN
    delete process.env.SUPER_ADMIN
  })
})

describe('requirePlatformAdmin', () => {
  test('refuses, and refuses by not-found rather than by forbidden', async () => {
    await expect(requirePlatformAdmin()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(notFound).toHaveBeenCalledOnce()
  })

  test('refuses every time, not only the first', async () => {
    await expect(requirePlatformAdmin()).rejects.toThrow('NEXT_NOT_FOUND')
    await expect(requirePlatformAdmin()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(notFound).toHaveBeenCalledTimes(2)
  })
})
