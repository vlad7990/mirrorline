/**
 * VT-05 — a `preview_only` artifact cannot become publishable by any route.
 *
 * The gate names six routes: relabel, approval, destination, workspace change,
 * export or delivery, and derived assets. They are enumerated here rather than
 * tested as "the function refuses a bad value once", because the failure VT-05
 * guards against is not a broken predicate — it is a route that forgot to call
 * one. A section per route keeps the list visible, so adding a seventh route
 * without a test reads as a gap rather than as silence.
 *
 * Every test here is a **fixture** test: pure functions, no provider, no
 * database, no clock.
 */

import { describe, expect, test } from 'vitest'

import {
  CONTENT_CLASSES,
  DESTINATIONS,
  checkClassUnchanged,
  checkDerivedClass,
  checkDestination,
  derivedContentClass,
  isClientPublishable,
  isDeliverable,
  parseContentClass,
  type ContentClass,
  type Destination,
} from './content-class'

describe('parsing, which is where fail-closed starts', () => {
  test.each(CONTENT_CLASSES)('reads %s back', (value) => {
    expect(parseContentClass(value)).toBe(value)
  })

  // Arrange: every shape an untrusted caller actually sends.
  test.each([
    ['undefined', undefined],
    ['null', null],
    ['an empty string', ''],
    ['a near miss', 'client-publishable'],
    ['a plausible invention', 'public'],
    ['a number', 1],
    ['an object', { contentClass: 'client_publishable' }],
    ['an array', ['client_publishable']],
  ])('refuses %s rather than defaulting', (_label, value) => {
    expect(parseContentClass(value)).toBeNull()
  })

  test('is case-sensitive, because a class is a stored literal and not a word', () => {
    expect(parseContentClass('Preview_Only')).toBeNull()
    expect(parseContentClass('PREVIEW_ONLY')).toBeNull()
  })
})

describe('what each class may do', () => {
  test('only client_publishable is publishable to a client', () => {
    expect(isClientPublishable('client_publishable')).toBe(true)
    expect(isClientPublishable('preview_only')).toBe(false)
    // Our own marketing rests on our own rights, not the client's.
    expect(isClientPublishable('internal_marketing')).toBe(false)
  })

  test('preview_only is the only class that may not leave at all', () => {
    expect(isDeliverable('preview_only')).toBe(false)
    expect(isDeliverable('client_publishable')).toBe(true)
    expect(isDeliverable('internal_marketing')).toBe(true)
  })
})

describe('VT-05 routes 1 and 2 — relabel and approval cannot promote', () => {
  // Relabelling and approving are the same operation to this module: something
  // arrives carrying a class, and the artifact already has one.
  test('preview_only cannot be relabelled to anything else', () => {
    for (const target of CONTENT_CLASSES) {
      const check = checkClassUnchanged('preview_only', target)
      if (target === 'preview_only') {
        expect(check.allowed).toBe(true)
      } else {
        expect(check.allowed).toBe(false)
        expect(check.violation).toBe('immutable')
      }
    }
  })

  test('the refusal names both classes, so a log line is diagnosable', () => {
    const check = checkClassUnchanged('preview_only', 'client_publishable')

    expect(check.reason).toContain('preview_only')
    expect(check.reason).toContain('client_publishable')
  })

  test('narrowing is refused too — immutable means immutable', () => {
    const check = checkClassUnchanged('client_publishable', 'preview_only')

    expect(check.allowed).toBe(false)
    expect(check.violation).toBe('immutable')
  })

  test('an absent incoming class is unreadable, not "unchanged"', () => {
    // The dangerous reading: no class supplied, so nothing changed, so allow.
    const check = checkClassUnchanged('preview_only', undefined)

    expect(check.allowed).toBe(false)
    expect(check.violation).toBe('unreadable')
  })

  test('every class is unchanged against itself, or nothing could ever be saved', () => {
    for (const value of CONTENT_CLASSES) {
      expect(checkClassUnchanged(value, value).allowed).toBe(true)
    }
  })
})

describe('VT-05 route 3 — a workspace change is just another relabel', () => {
  test('moving an asset to another workspace cannot alter its class', () => {
    // A move supplies the destination workspace's default; the artifact keeps
    // its own. There is no code path that takes the former.
    const arrivingDefault = 'client_publishable'
    const check = checkClassUnchanged('preview_only', arrivingDefault)

    expect(check.allowed).toBe(false)
    expect(check.violation).toBe('immutable')
  })
})

describe('VT-05 routes 4 and 5 — destination and export', () => {
  test('preview_only reaches the studio preview and nothing else', () => {
    expect(checkDestination('preview_only', 'studio-preview').allowed).toBe(true)

    for (const destination of ['client-delivery', 'client-account', 'internal'] as const) {
      const check = checkDestination('preview_only', destination)
      expect(check.allowed).toBe(false)
      expect(check.violation).toBe('destination-forbidden')
    }
  })

  test('internal_marketing never reaches the client, by account or by delivery', () => {
    expect(checkDestination('internal_marketing', 'internal').allowed).toBe(true)
    expect(checkDestination('internal_marketing', 'studio-preview').allowed).toBe(true)
    expect(checkDestination('internal_marketing', 'client-account').allowed).toBe(false)
    expect(checkDestination('internal_marketing', 'client-delivery').allowed).toBe(false)
  })

  test('client_publishable reaches every destination', () => {
    for (const destination of DESTINATIONS) {
      expect(checkDestination('client_publishable', destination).allowed).toBe(true)
    }
  })

  test('every class has a decided answer for every destination', () => {
    // Guards the shape of the table itself: a destination added to
    // DESTINATIONS without a decision for each class should surface here.
    for (const value of CONTENT_CLASSES) {
      for (const destination of DESTINATIONS) {
        expect(typeof checkDestination(value, destination).allowed).toBe('boolean')
      }
    }
  })
})

describe('VT-05 route 6 — derived assets', () => {
  test('one preview_only parent makes the child preview_only', () => {
    expect(derivedContentClass(['client_publishable', 'preview_only'])).toBe('preview_only')
  })

  test('preview_only is absorbing however small its share', () => {
    const manyPublishable: ContentClass[] = Array.from({ length: 20 }, () => 'client_publishable')

    expect(derivedContentClass([...manyPublishable, 'preview_only'])).toBe('preview_only')
  })

  test('a single class passes through unchanged', () => {
    expect(derivedContentClass(['client_publishable'])).toBe('client_publishable')
    expect(derivedContentClass(['internal_marketing'])).toBe('internal_marketing')
    expect(derivedContentClass(['preview_only'])).toBe('preview_only')
  })

  test('mixing client_publishable with internal_marketing falls to preview_only', () => {
    // Two different rights bases. Guessing which survived is the bug.
    expect(derivedContentClass(['client_publishable', 'internal_marketing'])).toBe('preview_only')
  })

  test('deriving from nothing is not a licence to publish', () => {
    expect(derivedContentClass([])).toBe('preview_only')
  })

  test('a derived artifact cannot claim a wider class than its parents allow', () => {
    const check = checkDerivedClass(['preview_only'], 'client_publishable')

    expect(check.allowed).toBe(false)
    expect(check.violation).toBe('derived-widens')
    expect(check.reason).toContain('preview_only')
  })

  test('a derived artifact claiming the computed class is allowed', () => {
    expect(checkDerivedClass(['preview_only', 'client_publishable'], 'preview_only').allowed).toBe(
      true,
    )
  })

  test('an unreadable derived class is refused, not computed for the caller', () => {
    const check = checkDerivedClass(['client_publishable'], 'whatever')

    expect(check.allowed).toBe(false)
    expect(check.violation).toBe('unreadable')
  })
})

describe('the module offers no way to promote', () => {
  test('exports no setter, promoter or override', async () => {
    // The strongest guarantee this file can make is about its own surface: if
    // a `promote`/`set`/`override`/`force` ever appears, VT-05 stops being a
    // property of the type and becomes a property of who called what.
    const surface: Record<string, unknown> = await import('./content-class')
    const forbidden = Object.keys(surface).filter((name) =>
      /promote|setcontent|override|force|escalat/i.test(name),
    )

    expect(forbidden).toEqual([])
  })
})

describe('the destination table covers every class', () => {
  test('each class can reach somewhere, so a new class cannot default to unusable', () => {
    for (const value of CONTENT_CLASSES) {
      const reachable = DESTINATIONS.filter(
        (destination: Destination) => checkDestination(value, destination).allowed,
      )
      expect(reachable.length).toBeGreaterThan(0)
    }
  })
})
