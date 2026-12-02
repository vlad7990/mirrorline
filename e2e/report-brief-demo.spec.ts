/**
 * The $79 report with a **complete filming brief** in it — as an artefact.
 *
 * ============================================================================
 * Why this is a third report spec rather than a change to the other two
 * ============================================================================
 *
 * `report-route.spec.ts` and `report-print.spec.ts` both seed the **lean**
 * fixture, and that is deliberate rather than an oversight. The route spec says
 * so in its own header — "the seeded report therefore carries findings and no
 * briefs … formats plus cadence plus an honest empty brief list is precisely
 * what a client in this state should see" — and PR #85 recorded the same
 * conclusion on `main`. Repointing either one would delete a state worth
 * keeping stable.
 *
 * So this spec adds the other state instead of replacing it, and writes to its
 * own `report-brief--*` filenames so both artefacts sit side by side.
 *
 * ============================================================================
 * Why it does not use `SEEDED_BRIEF`
 * ============================================================================
 *
 * `SEEDED_BRIEF` in `test-accounts.ts` is the **four-component** brief that
 * existed before `brief-fields.ts`: title, format, hook, beats, footage, fact.
 * It is the right fixture for the review panel it was written for, and it
 * cannot show the eleven-component contract, because seven of the eleven
 * fields do not exist on it.
 *
 * Nothing in the repository seeds an eleven-component brief. The components are
 * written by the script agent (D162, PR #70) from a live scan, so until that
 * merges the only way to *look* at a complete brief is to seed one.
 *
 * ============================================================================
 * What is synthetic here, and the lines it does not cross
 * ============================================================================
 *
 * Everything below is a **fixture demonstration** and is labelled as one in the
 * brief itself, so an artefact cannot be mistaken for a delivered report.
 * Three rules shape it:
 *
 * - **No invented customer evidence.** Every reference is classified
 *   `industry_guidance` on an `example.test` URL. Not one claims to be an
 *   observed post, because a synthetic `post_observation` is the one thing that
 *   would make this fixture look like proof.
 * - **No fabricated verdict.** `originality` is omitted, so it reads
 *   `not-checked` — which is true. The suite pins `ANTHROPIC_API_KEY` empty, so
 *   the brand check cannot run either, and the guarantee is correctly withheld.
 *   An artefact showing a *passing* guarantee would be the misleading one.
 * - **No dates.** RD-10 names synthetic observation dates specifically, and
 *   nothing here mints one.
 *
 * `validation` and `handoff` are left null on purpose: `buildReportSnapshot`
 * mints both at delivery (D161), so seeding them would test the fixture rather
 * than the product. Nine seeded plus two minted is the eleven.
 */

import { mkdirSync, statSync } from 'node:fs'
import path from 'node:path'

import { expect, test, type Browser } from '@playwright/test'

import { restUpdate } from '../apps/web/lib/supabase/rest'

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

/** A PDF smaller than this is a blank page with a logo on it. */
const MINIMUM_PDF_BYTES = 30_000

/**
 * Nine of the eleven §7.1 components. `validation` and `handoff` are minted by
 * the snapshot, so they are absent here by design.
 *
 * The title carries the words "fixture demonstration" so the string is on the
 * screenshot and in the PDF. A reviewer who opens the artefact out of context
 * should not have to be told.
 */
function demoBrief(formatName: string, title: string, hook: string, payoff: string) {
  return {
    title: `${title} (fixture demonstration)`,
    formatName,
    hook,
    beats: [
      { label: 'Hook', text: hook },
      { label: 'Setup', text: 'Most owners repeat the cue, louder.' },
      { label: 'Payoff', text: payoff },
      { label: 'Call to action', text: 'Try it on one walk this week.' },
    ],
    footage: [
      'Wide at the park, phone on a fence post',
      'Close on the lead going slack',
      'Piece to camera, shoulders square',
    ],
    fact: 'Private reactive-dog sessions, $150 per session',
    objective: {
      goal: `Book more ${formatName.toLowerCase()} enquiries into a first session.`,
      audience: 'Owners whose dog ignores them off-lead at the park.',
    },
    evidence: [
      {
        sourceRef: `https://example.test/guides/${formatName.toLowerCase().replace(/\s+/g, '-')}`,
        relevance: 'Published advice on the same objection this format opens with.',
        classification: 'industry_guidance',
        limitations: 'Guidance, not an observed post. It does not establish reach.',
      },
      {
        sourceRef: 'https://example.test/guides/lead-handling',
        relevance: 'Covers the lead-handling detail the payoff beat turns on.',
        classification: 'industry_guidance',
        limitations: 'Written for trainers rather than owners.',
      },
    ],
    creativeDirection: {
      targetSeconds: 35,
      pacing: 'Two beats before the five-second mark, then one idea per beat.',
      captionStyle: 'Burned in, sentence case, two lines maximum.',
      brandTone: 'Calm and specific. Never scolding the owner.',
      bRoll: null,
    },
    clientFacts: {
      factRefs: ['Force-free method', 'Private reactive-dog sessions'],
      cta: 'Book a first session this week.',
    },
    restrictions: {
      avoid: ['Prong collars', 'Any correction-based method'],
      consent: 'Only the client appears. No client dogs without written consent.',
      aiDisclosure: 'No AI scenes in this brief. Any added scene must be labelled.',
    },
  }
}

/**
 * Three briefs on three **distinct** formats.
 *
 * Three rather than one for two reasons that are both about what the artefact
 * shows: the format filter only renders above one format (`formats.length > 1`
 * in `report-briefs.tsx`), and three distinct formats is what the guarantee
 * counts — so a one-brief artefact would show neither the filter nor the shape
 * of a report that could qualify.
 */
const DEMO_BRIEFS = [
  demoBrief(
    'The correction',
    'The recall correction',
    'Your dog ignores you at the park.',
    'Reward the turn, not the arrival.',
  ),
  demoBrief(
    'The myth',
    'Prong collars do not teach recall',
    'This collar will not fix your recall.',
    'Pressure stops a behaviour; it does not teach one.',
  ),
  demoBrief(
    'The walkthrough',
    'Teaching settle without force',
    'Settle is a skill, not an order.',
    'Mark the moment the weight drops.',
  ),
]

async function signedIn(browser: Browser, config: SupabaseTestConfig) {
  const runId = newRunId()
  const email = testEmail(runId, 'brief-demo')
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

test('a report carrying a complete brief renders it, expands it, and prints it', async ({
  browser,
}) => {
  const config = supabaseConfig()
  test.skip(config === null, 'No Supabase keys in apps/web/.env.local')
  if (config === null) return

  const { page, context, runId, userId } = await signedIn(browser, config)

  try {
    const report = await seedNicheReport(config, { userId, runId, withBrief: true })
    expect(report, 'the report could not be seeded').not.toBeNull()
    if (report === null) return

    // Replace the lean brief with the complete one. Service-role, because this
    // is a fixture setup step rather than something a client could do.
    const patched = await restUpdate(
      { url: config.url, apiKey: config.secretKey, accessToken: config.secretKey },
      `niche_reports?id=eq.${report.id}`,
      { first_videos: DEMO_BRIEFS },
    )
    expect(patched.ok, `could not seed the complete brief: ${patched.errorMessage ?? ''}`).toBe(true)
    expect(patched.rows).toHaveLength(1)

    await page.setViewportSize({ width: 1440, height: 1200 })
    await page.goto(`/app/report/${report.id}`)

    await expect(page.getByRole('heading', { level: 1 })).toContainText(report.niche)

    // The brief section exists, and the filter chip comes from the data.
    await expect(page.getByRole('button', { name: 'All' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'The correction', exact: true })).toBeVisible()

    // Three briefs, on three distinct formats.
    await expect(page.getByRole('heading', { level: 2, name: /Your first 3 videos/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'The myth', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'The walkthrough', exact: true })).toBeVisible()

    // The components that sit outside the expandable region.
    // `.first()` throughout: D169's print-only cover puts some of this copy in
    // the DOM twice, once `hidden print:block`. The screen copy is first.
    await expect(
      page.getByText('Book more the correction enquiries into a first session.').first(),
    ).toBeVisible()
    await expect(page.getByText('Book a first session this week.').first()).toBeVisible()

    // The expandable region is closed to begin with, so its contents are not on
    // screen. Asserted before opening it, so "it is visible when expanded"
    // cannot pass by the content having been visible all along.
    const pacing = page.getByText(/Two beats before the five-second mark/).first()
    await expect(pacing).toBeHidden()

    await page.getByText('Filming notes, shot list and evidence').first().click()
    await expect(pacing).toBeVisible()

    // The components inside it: creative direction, restrictions, evidence.
    await expect(page.getByText(/Burned in, sentence case/).first()).toBeVisible()
    await expect(page.getByText(/Prong collars/).first()).toBeVisible()
    await expect(page.getByText(/Any added scene must be labelled/).first()).toBeVisible()
    await expect(page.getByText(/Published advice on the same objection/).first()).toBeVisible()

    // The filter narrows to one format, which is the whole point of it.
    //
    // Scoped to the briefs region rather than the page: the week plan below
    // lists every brief and is **not** filtered, which is correct — the filter
    // is for reading the briefs, not for editing the plan. An unscoped
    // assertion would report that as a filter bug.
    const briefsRegion = page.getByRole('region', { name: /Your first 3 videos/ })
    await page.getByRole('button', { name: 'The myth', exact: true }).click()
    await expect(briefsRegion.getByText(/Prong collars do not teach recall/)).toBeVisible()
    await expect(briefsRegion.getByText(/Teaching settle without force/)).toHaveCount(0)
    await page.getByRole('button', { name: 'All' }).click()
    await expect(briefsRegion.getByText(/Teaching settle without force/)).toBeVisible()

    // The guarantee is withheld and must stay withheld: no verdict ran.
    const body = (await page.locator('body').textContent()) ?? ''
    expect(body).not.toContain('refund your $79')

    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-brief--1440--light.png'),
    })

    await page.setViewportSize({ width: 390, height: 1400 })
    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-brief--390--light.png'),
    })

    // ----------------------------------------------------------------------
    // On paper. This is the assertion the existing print spec cannot make,
    // because its fixture has no brief: a native `<details>` prints collapsed
    // unless the print stylesheet forces it open, and a printed brief without
    // its shot list is the defect `report-print.spec.ts` documents and does
    // not cover.
    // ----------------------------------------------------------------------
    await page.setViewportSize({ width: 1440, height: 1200 })
    await page.emulateMedia({ media: 'print' })

    const cover = page.locator('.report-cover')
    await expect(cover).toBeVisible()

    await expect(pacing).toBeVisible()
    await expect(page.getByText(/Close on the lead going slack/).first()).toBeVisible()

    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-brief-print--cover.png'),
    })

    const file = path.join(SHOTS, 'report-brief.pdf')
    const bytes = await page.pdf({ format: 'A4', path: file, printBackground: true })

    expect(bytes.byteLength).toBeGreaterThan(MINIMUM_PDF_BYTES)
    expect(statSync(file).size).toBe(bytes.byteLength)
  } finally {
    await context.close()
  }
})
