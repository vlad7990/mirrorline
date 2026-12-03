/**
 * D166 · the report route, seen rather than assumed.
 *
 * ============================================================================
 * Why this spec exists
 * ============================================================================
 *
 * `read-report-view.test.ts` proves the joins and the build output proves the
 * route exists. **Neither proves anybody has looked at the page**, and
 * `CLAUDE.md`'s verify-every-screen rule is not satisfied by a green suite.
 * D116 is the record of what untested studio routes cost: nineteen specs
 * skipped in CI and two real defects sitting behind them while the build
 * stayed green.
 *
 * ============================================================================
 * The suite runs keyless, and that shapes what is asserted
 * ============================================================================
 *
 * `playwright.config.ts` pins `ANTHROPIC_API_KEY` empty for the server it
 * starts, so the brand check cannot run: `readReportView` supplies no seam and
 * the gate reports `brand-check-not-run`. **That is a property of the suite
 * rather than a limitation** — a keyless environment in which a brief
 * qualified would be exactly the failure D165 was written to prevent, and the
 * snapshot's refusal is asserted directly in `read-report-view.test.ts`.
 *
 * What is asserted *here* about the guarantee is its **absence**. The promise
 * is held until the commercial release is authorised, so the route renders that
 * section as `commercially-held` and the refund clause must appear nowhere on
 * the page. That is the half a unit test cannot observe: a unit test checks a
 * component's state, and this checks the document a client would read.
 *
 * The seeded report therefore carries findings and no briefs: with no key
 * there are no briefs to write, and formats plus cadence plus an honest empty
 * brief list is precisely what a client in this state should see.
 *
 * ============================================================================
 * The screenshots
 * ============================================================================
 *
 * 1440 and 390, the two widths the working rules name, written to
 * `docs/screens-built/` alongside every other reference. They are artefacts
 * for a person to look at rather than assertions — there is no reference PNG
 * for this screen, because it did not exist until now — which is the step a
 * test cannot do for us.
 */

import { mkdirSync } from 'node:fs'
import path from 'node:path'

import { expect, test, type Browser } from '@playwright/test'

import { onlyProject } from './helpers/project-gate'
import {
  createConfirmedUser,
  newRunId,
  seedNicheReport,
  supabaseConfig,
  testEmail,
  testPassword,
  type SupabaseTestConfig,
} from './helpers/test-accounts'

onlyProject('chromium', 'both widths are set inside the test rather than by the project matrix')

/** The same place `screenshots.spec.ts` writes, so a reviewer looks in one folder. */
const SHOTS = path.resolve(__dirname, '..', 'docs', 'screens-built')

async function signedIn(browser: Browser, config: SupabaseTestConfig) {
  const runId = newRunId()
  const email = testEmail(runId, 'report')
  const password = testPassword(runId)

  const user = await createConfirmedUser(config, email, password, `E2E ${runId}`)

  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const page = await context.newPage()

  await page.goto('/sign-in')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/app\//, { timeout: 30_000 })

  return { page, context, runId, userId: user.id }
}

test.beforeAll(() => {
  mkdirSync(SHOTS, { recursive: true })
})

test('a stored report renders as a document, and says what it does not claim', async ({
  browser,
}) => {
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context, runId, userId } = await signedIn(browser, config)

  try {
    const report = await seedNicheReport(config, { userId, runId })
    expect(report, 'the report could not be seeded').not.toBeNull()
    if (report === null) return

    await page.setViewportSize({ width: 1440, height: 1200 })
    await page.goto(`/app/report/${report.id}`)

    // The cover names the client's niche and their trading name, never the
    // workspace label (D131).
    //
    // Scoped to `#main`: the studio chrome also shows the trading name in the
    // workspace switcher, which is D131 working rather than a duplicate — the
    // sidebar prefers the brand name over the workspace label too. An unscoped
    // locator matches three elements and says nothing about the cover.
    // `visible: true` is load-bearing rather than defensive. D169 added a
    // print-only cover that carries the trading name too, so inside `#main`
    // the name is in the DOM twice: once hidden for screen (`hidden
    // print:block`) and once on the page. An unfiltered locator matches both
    // and trips strict mode — which is the gate working, and is how the
    // duplicate was found.
    //
    // Filtering to the visible one keeps the assertion saying what it always
    // said: the client reads their trading name on the cover. `.first()` would
    // have "fixed" it by asserting the *hidden* element, which is the version
    // that passes and proves nothing.
    // Narrowed again, to the cover's own definition list rather than to all of
    // `#main`. The executive summary (RQ-16) addresses the client by name —
    // "…carries a stated reason for suiting Maya Torres Coaching" — so an
    // `#main`-wide locator matches the summary item as well and trips strict
    // mode. That is the summary working as designed, not a duplicate cover, so
    // the assertion narrows to the row it was always about. `visible: true`
    // still earns its place: D169's print-only cover repeats the name hidden.
    const document = page.locator('#main')
    const coverMeta = document.locator('dl[data-print-hide]')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(report.niche)
    await expect(
      coverMeta.getByText('Maya Torres Coaching').filter({ visible: true }),
    ).toBeVisible()

    // The research counts, with their definitions beside them.
    await expect(page.getByRole('heading', { name: 'The research behind this' })).toBeVisible()

    // The format card and its fit sentence, from the seeded findings. Scoped to
    // the formats section for the same reason as the cover row above: the
    // summary quotes up to two fit reasons verbatim, so the sentence is on the
    // page twice and both copies are correct.
    // V31-2. The heading is evidence-dependent now, and this fixture seeds no
    // examples at all — so "What is working" would be a performance claim over
    // zero observed posts. `What we recommend, decoded` is the guidance
    // wording. Named exactly rather than matched loosely: if the standing ever
    // computes wrong, this fails instead of quietly matching a regex.
    const formats = page.getByRole('region', { name: 'What we recommend, decoded' })
    await expect(page.getByRole('heading', { name: 'The correction' })).toBeVisible()
    await expect(formats.getByText('Force-free, and matches her stated method.')).toBeVisible()

    // The cadence is a finding; the week under it is a suggestion that says so
    // rather than impersonating the Calendar.
    await expect(page.getByRole('heading', { name: 'When to post' })).toBeVisible()

    // D164's omissions, disclosed once, in the client's words.
    await expect(
      page.getByRole('heading', { name: 'What this report does not claim' }),
    ).toBeVisible()
    await expect(page.getByText(/no per-account table/)).toBeVisible()
    await expect(page.getByText(/needs your own numbers connected first/)).toBeVisible()

    // "Not published yet" is about our price list rather than this research,
    // so it is recorded internally and never shown.
    await expect(page.getByText('Not published yet.')).toHaveCount(0)

    // No invented quantity anywhere on the page.
    const body = (await page.locator('body').textContent()) ?? ''
    expect(body).not.toContain('Opportunity score')
    expect(body).not.toContain('top quartile')

    await page.screenshot({ fullPage: true, path: path.join(SHOTS, 'report--1440--light.png') })

    await page.setViewportSize({ width: 390, height: 1400 })
    await page.screenshot({ fullPage: true, path: path.join(SHOTS, 'report--390--light.png') })
  } finally {
    await context.close()
  }
})

test('the refund promise is nowhere on the rendered report', async ({ browser }) => {
  // The assertion that can be made nowhere else: not that the component is
  // omitted — a unit test proves that — but that the sentence is absent from
  // the document a client would read, print or forward.
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context, runId, userId } = await signedIn(browser, config)

  try {
    const report = await seedNicheReport(config, { userId, runId })
    if (report === null) return

    await page.goto(`/app/report/${report.id}`)

    // The page did load — otherwise the absences below are vacuous.
    await expect(page.getByRole('heading', { level: 1 })).toContainText(report.niche)

    await expect(
      page.getByRole('heading', { name: 'What this report promises' }),
    ).toHaveCount(0)

    const body = (await page.textContent('body')) ?? ''

    // The refund clause, in any wording. Checked against the whole body rather
    // than a section, because the failure mode is a *new* surface printing it.
    expect(body).not.toContain('refund your $79')
    expect(body).not.toContain('$79')

    // And the hold is not announced. `commercially-held` is excluded from the
    // material omissions, so the client is told nothing about our release
    // schedule — an absence that explained itself would be a roadmap.
    expect(body).not.toContain('Not published yet.')
  } finally {
    await context.close()
  }
})

test('a report id this workspace may not see is a 404, not a permission error', async ({
  browser,
}) => {
  // RLS scopes the row, so the reader cannot see it and the route cannot tell
  // "does not exist" from "not yours" — which is the point. Telling them apart
  // would confirm another workspace's report exists.
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context } = await signedIn(browser, config)

  try {
    const response = await page.goto('/app/report/00000000-0000-4000-8000-00000000dead')

    expect(response?.status()).toBe(404)
  } finally {
    await context.close()
  }
})
