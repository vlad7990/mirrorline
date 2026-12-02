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
    const document = page.locator('#main')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(report.niche)
    await expect(
      document.getByText('Maya Torres Coaching').filter({ visible: true }),
    ).toBeVisible()

    // The research counts, with their definitions beside them.
    await expect(page.getByRole('heading', { name: 'The research behind this' })).toBeVisible()

    // The format card and its fit sentence, from the seeded findings.
    await expect(page.getByRole('heading', { name: 'The correction' })).toBeVisible()
    await expect(page.getByText('Force-free, and matches her stated method.')).toBeVisible()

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

test('the review panel lists the brief, unchecked, and names the cost', async ({ browser }) => {
  // D168's screen. The server under test has no `ANTHROPIC_API_KEY`, and the
  // store starts empty, so the honest state of a seeded brief is "not checked"
  // — which is exactly the state a reviewer has to be able to see and act on.
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context, runId, userId } = await signedIn(browser, config)

  try {
    const report = await seedNicheReport(config, { userId, runId, withBrief: true })
    if (report === null) return

    await page.goto(`/app/report/${report.id}`)

    const panel = page.getByRole('region', { name: 'What a person still has to read' })
    await expect(panel).toBeVisible()

    // The brief is listed, and listed as unchecked rather than as passed. A
    // keyless environment showing a clean verdict is the failure the whole
    // fail-closed design exists to prevent.
    await expect(panel.getByText('The recall correction')).toBeVisible()
    await expect(panel.getByText('Not checked')).toBeVisible()
    await expect(panel.getByText(/has not been brand-checked yet/)).toBeVisible()

    // The cost is on the page before the button, not after it.
    await expect(panel.getByText(/Running the check costs money/)).toBeVisible()

    // The client-facing document above it must not have inherited a verdict.
    const body = (await page.textContent('body')) ?? ''
    expect(body).not.toContain('refund your $79')

    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-review--1440--light.png'),
    })

    await page.setViewportSize({ width: 390, height: 1400 })
    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-review--390--light.png'),
    })
  } finally {
    await context.close()
  }
})

test('pressing the check with no key refuses, and spends nothing', async ({ browser }) => {
  // The negative half, end to end: the paid path is reachable only by pressing
  // the button, and pressing it in a keyless environment says so plainly rather
  // than failing silently or pretending to have checked.
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context, runId, userId } = await signedIn(browser, config)

  try {
    const report = await seedNicheReport(config, { userId, runId, withBrief: true })
    if (report === null) return

    await page.goto(`/app/report/${report.id}`)

    const panel = page.getByRole('region', { name: 'What a person still has to read' })
    await panel.getByRole('button', { name: /^Check/ }).click()

    await expect(panel.getByText(/no API key in this environment/)).toBeVisible()

    // Still unchecked afterwards. A refusal that left the brief looking checked
    // would be the worst of both outcomes.
    await expect(panel.getByText('Not checked')).toBeVisible()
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
