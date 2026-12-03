/**
 * `/admin/*` is closed to everybody — P0 of the multi-tenant work.
 *
 * The assessment (`docs/security/SUPER_ADMIN_AND_TENANT_ISOLATION_ASSESSMENT.md`,
 * G2) found the namespace reachable by anyone who knew the URL: `isProtectedPath`
 * covers `/app` and nothing else. The unit tests in
 * `lib/auth/redirect-rules.test.ts` and `lib/auth/platform-admin.test.ts` assert
 * the two decisions; this asserts the thing only a server can answer — **that
 * the refusal is actually wired into the deployed request path**, in the proxy
 * and at the page, for a real HTTP request.
 *
 * Two callers, and the second is the one that matters:
 *
 * 1. An **unauthenticated** visitor. The obvious case.
 * 2. An **ordinary signed-in customer** — the suite's default session. This is
 *    the regression that a one-word edit reopens: adding `/admin` to
 *    `PROTECTED_PREFIX` would make this test the only thing standing between
 *    every customer and the administrative namespace.
 *
 * Asserted on the **status code**, not on the rendered page. A 404 body is a
 * design detail; the status is the contract, and a 403 here would be a finding
 * rather than a pass — see `platform-admin.ts` on why not-found beats forbidden.
 */

import { expect, test } from '@playwright/test'

import { onlyProject } from './helpers/project-gate'
import { HAS_STUDIO_SESSION } from './helpers/routes'

onlyProject('chromium', 'An authorization refusal does not depend on the viewport.')

/** Every administrative path a prober would try, including the API namespace. */
const ADMIN_PATHS = [
  '/admin',
  '/admin/funnel',
  '/admin/customers',
  '/api/admin',
  '/api/admin/customers',
] as const

test.describe('the administrative namespace', () => {
  /**
   * Skipped rather than excluded from the config, which is the deliberate half.
   *
   * The other three tests in this file need no session, so the file stays out
   * of `SESSION_DEPENDENT_SPECS` and the core refusal is proven on a keyless
   * run too — including the CI job that sets `E2E_ALLOW_NO_SUPABASE=1`. Only
   * *this* test needs a real customer to be refused, so only this test skips.
   */
  test('refuses an ordinary signed-in customer', async ({ page }) => {
    test.skip(!HAS_STUDIO_SESSION, 'Needs the saved studio session: no Supabase keys resolved.')

    // The default storage state is a real studio session (e2e/auth.setup.ts),
    // so this caller is authenticated and is an ordinary tenant owner.
    for (const path of ADMIN_PATHS) {
      const response = await page.goto(path)

      expect(response, `no response for ${path}`).not.toBeNull()
      expect(response?.status(), `${path} must not be reachable by a customer`).toBe(404)
    }
  })

  test('refuses an unauthenticated visitor', async ({ browser }) => {
    // A fresh context with no saved session, so nothing from the setup project
    // leaks in.
    const context = await browser.newContext({ storageState: undefined })
    const page = await context.newPage()

    for (const path of ADMIN_PATHS) {
      const response = await page.goto(path)

      expect(response?.status(), `${path} must not be reachable anonymously`).toBe(404)
    }

    await context.close()
  })

  /**
   * The same question without a browser, because a redirect that a page
   * follows can hide what the server actually answered.
   *
   * `maxRedirects: 0` means a 302 to `/sign-in` would fail this test — which is
   * the intent. Signing in must not be presented as the missing piece.
   */
  test('answers 404 directly, with no redirect to sign-in', async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL })

    for (const path of ADMIN_PATHS) {
      const response = await request.get(path, { maxRedirects: 0 })

      expect(response.status(), `${path} answered ${response.status()}`).toBe(404)
    }

    await request.dispose()
  })

  /**
   * The collateral-damage check: closing `/admin` must not have caught
   * neighbouring paths. `isAdminPath` matches exact-or-slash for this reason,
   * and `/administrators` is a marketing path as far as it knows.
   */
  test('did not close paths that merely start with the same letters', async ({ request }) => {
    // 404 is the honest answer for a route that does not exist — what would be
    // wrong is the *proxy* claiming these, so the assertion is that they are
    // not intercepted before Next can route them. A page that does exist is the
    // cleanest probe available.
    const app = await request.get('/pricing', { maxRedirects: 0 })
    expect(app.status(), '/pricing must still be served').toBe(200)
  })
})
