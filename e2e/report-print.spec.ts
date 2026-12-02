/**
 * The report on paper — generated rather than assumed.
 *
 * ============================================================================
 * Why this is a separate spec from `report-route.spec.ts`
 * ============================================================================
 *
 * That one is about the screen: what a client reads, what the route refuses,
 * what the guarantee must not say. This one is about the **artefact**, and the
 * two failed in different places. The print path had never been opened, and two
 * things were wrong with it:
 *
 * 1. `globals.css` carried a full `.report-cover` print treatment and the
 *    report document used **none of it**, so the PDF began on screen-styled
 *    markup. D122 had already decided a printed report needs a front and had
 *    built one — for a different component.
 * 2. Every `<details>` printed **collapsed**. `report-briefs.tsx` chose a
 *    native `<details>` over a JavaScript accordion precisely because "a
 *    JavaScript accordion prints collapsed, which would put a brief on paper
 *    with its shot list missing" — and a native one does the same thing. The
 *    printed brief lost the shot list, the creative direction, the restrictions
 *    and the evidence links.
 *
 * Neither is visible from a screen test, a unit test or a green build. Both are
 * visible from emulating print and looking.
 *
 * ============================================================================
 * The PDF is produced here, as evidence
 * ============================================================================
 *
 * `page.pdf()` drives the same print stylesheet the "Save as PDF" button does,
 * so the file written to `docs/screens-built/` is the document a client would
 * receive rather than an approximation of it. **No PDF library is involved**,
 * which is the standing decision this file keeps: a second layout engine would
 * disagree with the screen the first time anybody changed one.
 *
 * It costs nothing to produce. `readReportView` is synchronous and imports no
 * provider, so printing a report cannot start a paid call however often it is
 * done.
 */

import { mkdirSync, statSync } from 'node:fs'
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

onlyProject('chromium', 'one PDF per run, written to a fixed path')

/** The same folder every other artefact goes to, so a reviewer looks in one place. */
const SHOTS = path.resolve(__dirname, '..', 'docs', 'screens-built')

/**
 * A PDF smaller than this is a blank page with a logo on it.
 *
 * Not a precise expectation — a page count would be brittle against a one-line
 * copy change. It is the floor that tells "the document rendered" apart from
 * "the print stylesheet hid everything", which is a real failure mode here:
 * `body * { visibility: hidden }` plus a missing `data-print-region` produces a
 * perfectly valid, perfectly empty PDF.
 */
const MINIMUM_PDF_BYTES = 30_000

async function signedIn(browser: Browser, config: SupabaseTestConfig) {
  const runId = newRunId()
  const email = testEmail(runId, 'print')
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

test('the printed report opens on its own cover, and the controls are not on it', async ({
  browser,
}) => {
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context, runId, userId } = await signedIn(browser, config)

  try {
    const report = await seedNicheReport(config, { userId, runId })
    if (report === null) return

    await page.goto(`/app/report/${report.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(report.niche)

    // On screen the cover is absent — `hidden print:block`. Asserted first, so
    // "it is visible in print" cannot pass by the element being visible always.
    const cover = page.locator('.report-cover')
    await expect(cover).toBeHidden()

    await page.emulateMedia({ media: 'print' })

    await expect(cover).toBeVisible()
    await expect(cover).toContainText('Prepared for')
    await expect(cover).toContainText('Maya Torres Coaching')
    await expect(cover).toContainText('Prepared by')
    // Non-negotiable 4, on the page a reader meets first.
    await expect(cover).toContainText('an AI')

    // A "Save as PDF" button printed onto the PDF it produced is the detail
    // that makes a document look unfinished to the prospect it was sent to.
    await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeHidden()

    await page.screenshot({ fullPage: true, path: path.join(SHOTS, 'report-print--cover.png') })
  } finally {
    await context.close()
  }
})

test('a real PDF comes out, from the same snapshot the screen rendered', async ({ browser }) => {
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context, runId, userId } = await signedIn(browser, config)

  try {
    const report = await seedNicheReport(config, { userId, runId })
    if (report === null) return

    await page.goto(`/app/report/${report.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(report.niche)

    mkdirSync(SHOTS, { recursive: true })
    const file = path.join(SHOTS, 'report.pdf')

    // `printBackground` is what carries the ink cover. Without it the one block
    // in the document that overrides the browser's drop-backgrounds default
    // prints white, and page one is a blank sheet with a wordmark on it.
    const bytes = await page.pdf({ format: 'A4', path: file, printBackground: true })

    // Two assertions, because they fail for different reasons: an empty buffer
    // means the call did not render, and a size mismatch means it did not write
    // what it rendered.
    expect(bytes.byteLength).toBeGreaterThan(MINIMUM_PDF_BYTES)
    expect(statSync(file).size).toBe(bytes.byteLength)
  } finally {
    await context.close()
  }
})
