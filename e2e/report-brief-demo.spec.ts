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
  findOwnedWorkspaceId,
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

/** No run id: this string is the report's customer-facing title (RQ-01). */
const DEMO_NICHE = 'independent dog trainers'

/**
 * The designation, on the data rather than bolted onto the chrome (RQ-18).
 *
 * `SampleDataLabel` already exists and renders on `snapshot.isSample`, but the
 * report route hardcodes `isSample: false` and nothing persists it — that needs
 * a column, and a migration is not authorised. So the designation goes where
 * this fixture can legitimately put it: the trading name, which the cover and
 * the print cover both show in their largest metadata slot.
 */
const DEMO_BRAND = 'Maya Torres Coaching — FIXTURE DEMONSTRATION, not a real client'

/**
 * Nine of the eleven §7.1 components. `validation` and `handoff` are minted by
 * the snapshot, so they are absent here by design.
 *
 * The title carries the words "fixture demonstration" so the string is on the
 * screenshot and in the PDF. A reviewer who opens the artefact out of context
 * should not have to be told.
 */
/**
 * One brief, written out rather than generated from a template.
 *
 * RQ-10 and RQ-11: the first version of this fixture built three briefs from
 * one factory, so all three shared their footage, pacing, captions, tone and
 * restrictions, and their objectives came out as "Book more the correction
 * enquiries into a first session." Three concepts that differ only in their
 * title do not demonstrate a product that claims to produce differentiated
 * creative — they demonstrate a loop.
 *
 * So each of the three below differs in topic, hook, audience problem,
 * objective, payoff, structure, shot list, edit and the action it asks for.
 */
interface DemoBrief {
  readonly title: string
  readonly formatName: string
  readonly hook: string
  readonly beats: readonly { readonly label: string; readonly text: string }[]
  readonly footage: readonly string[]
  readonly fact: string
  readonly objective: { readonly goal: string; readonly audience: string }
  readonly evidence: readonly {
    readonly sourceRef: string
    readonly relevance: string
    readonly classification: string
    readonly limitations: string | null
  }[]
  readonly creativeDirection: {
    readonly targetSeconds: number
    readonly pacing: string
    readonly captionStyle: string
    readonly brandTone: string
    readonly bRoll: string | null
  }
  readonly clientFacts: { readonly factRefs: readonly string[]; readonly cta: string }
  readonly restrictions: {
    readonly avoid: readonly string[]
    readonly consent: string
    readonly aiDisclosure: string
  }
}

/** Shared only where sharing is truthful: the same business, the same policy. */
const AVOID = ['Prong collars', 'Any correction-based method'] as const
const AI_DISCLOSURE = 'No AI scenes in this brief. Any added scene is labelled.'

const DEMO_BRIEFS: readonly DemoBrief[] = [
  {
    title: 'The recall correction (fixture demonstration)',
    formatName: 'The correction',
    hook: 'You are not calling your dog wrong. You are calling them too late.',
    beats: [
      { label: 'Hook', text: 'You are not calling your dog wrong. You are calling them too late.' },
      { label: 'Setup', text: 'Most owners call once, get ignored, then call louder.' },
      { label: 'Payoff', text: 'Reward the head turn, not the arrival. The turn is the decision.' },
      { label: 'Call to action', text: 'Try it on one walk this week and watch the turn.' },
    ],
    footage: [
      'Wide at the park, phone on a fence post, dog off-lead in frame',
      'Close on the lead going slack as the dog turns',
      'Piece to camera, shoulders square, no dog in shot',
    ],
    fact: 'Private reactive-dog sessions, $150 per session',
    objective: {
      goal: 'Turn recall frustration into a first private session booking.',
      audience: 'Owners whose dog ignores them off-lead and who blame themselves.',
    },
    evidence: [
      {
        sourceRef: 'https://example.test/guides/recall-timing',
        relevance: 'Published advice on marking the turn rather than the arrival.',
        classification: 'industry_guidance',
        limitations: 'Guidance, not an observed post. It does not establish reach.',
      },
    ],
    creativeDirection: {
      targetSeconds: 20,
      pacing: 'Hook on screen before the first second ends, then one idea per beat.',
      captionStyle: 'Burned in, sentence case, two lines maximum.',
      brandTone: 'Calm and specific. Never scolding the owner.',
      bRoll: null,
    },
    clientFacts: {
      factRefs: ['Force-free method', 'Private reactive-dog sessions'],
      cta: 'Book a first private session.',
    },
    restrictions: {
      avoid: [...AVOID],
      consent: 'Only the client and the client\'s own dog appear.',
      aiDisclosure: AI_DISCLOSURE,
    },
  },
  {
    title: 'Prong collars and recall (fixture demonstration)',
    formatName: 'The myth',
    hook: 'A prong collar will not teach your dog to come back.',
    beats: [
      { label: 'Hook', text: 'A prong collar will not teach your dog to come back.' },
      { label: 'Setup', text: 'It is sold as a recall fix, and pressure only interrupts a behaviour.' },
      { label: 'Payoff', text: 'Pay the recall better than the environment does.' },
      { label: 'Call to action', text: 'Ask me what I would use instead for your dog.' },
    ],
    footage: [
      'Static table top, collar placed down and pushed out of frame',
      'Piece to camera, mid-shot, hands visible and still',
    ],
    fact: 'Force-free method, no aversive equipment used in any session',
    objective: {
      goal: 'Reach owners researching equipment and move them to a method conversation.',
      audience: 'Owners being advised in forums to buy a correction collar.',
    },
    evidence: [
      {
        sourceRef: 'https://example.test/guides/aversive-equipment',
        relevance: 'Published position on correction equipment and recall training.',
        classification: 'industry_guidance',
        limitations: 'An industry position, not a measurement of outcomes.',
      },
    ],
    creativeDirection: {
      targetSeconds: 18,
      pacing: 'Hard cut after the claim. No music under the correction beat.',
      captionStyle: 'Burned in, one line, the claim struck through on screen.',
      brandTone: 'Direct about the method, never about the owner.',
      bRoll: null,
    },
    clientFacts: {
      factRefs: ['Force-free method'],
      cta: 'Send a message describing your dog.',
    },
    restrictions: {
      avoid: [...AVOID],
      consent: 'No other trainer, brand or person is named or shown.',
      aiDisclosure: AI_DISCLOSURE,
    },
  },
  {
    title: 'Teaching settle, three steps (fixture demonstration)',
    formatName: 'The walkthrough',
    hook: 'Settle is a skill you pay for, not an order you give.',
    beats: [
      { label: 'Hook', text: 'Settle is a skill you pay for, not an order you give.' },
      { label: 'Setup', text: 'Mat down, no cue, pay any weight that drops onto it.' },
      { label: 'Payoff', text: 'Add the word once the behaviour is already happening.' },
      { label: 'Call to action', text: 'Save this and film your dog on day one and day seven.' },
    ],
    footage: [
      'Indoors, fixed tripod, mat centre frame, dog entering from the left',
      'Overhead of the hand placing a treat without the dog rising',
      'Same angle, later session, dog already down — the before-and-after pair',
    ],
    fact: 'Private reactive-dog sessions, $150 per session',
    objective: {
      goal: 'Show the method working slowly, so a sceptical owner sees the mechanism.',
      audience: 'Owners who have tried obedience classes and found them too fast.',
    },
    evidence: [
      {
        sourceRef: 'https://example.test/guides/settle-protocol',
        relevance: 'Published protocol for mat settling in three stages.',
        classification: 'industry_guidance',
        limitations: 'Describes the protocol. It does not establish how it performs on video.',
      },
    ],
    creativeDirection: {
      targetSeconds: 45,
      pacing: 'Slower than the other two on purpose: one step per ten seconds, no hard cuts.',
      captionStyle: 'Burned in, numbered step labels held for the whole step.',
      brandTone: 'Patient and procedural. The pace is the message.',
      bRoll: 'The day-one and day-seven pair, side by side, if both were filmed.',
    },
    clientFacts: {
      factRefs: ['Force-free method', 'Private reactive-dog sessions'],
      cta: 'Book a session to get the plan for your dog.',
    },
    restrictions: {
      avoid: [...AVOID],
      consent: 'Only the client\'s own dog. No client dogs without written consent.',
      aiDisclosure: AI_DISCLOSURE,
    },
  },
]

/**
 * Three format records, one per brief (RQ-04).
 *
 * The seed ships a single format, so three briefs pointed at three format
 * names of which only one was analysed anywhere in the report. A reader could
 * not look up "The myth" after reading a brief built on it.
 *
 * `lengths` is widened to cover all three briefs (RQ-08): the seed said
 * 15–22s while a brief asked for 35, with nothing explaining the gap.
 */
const DEMO_FORMATS = [
  {
    name: 'The correction',
    whyItWorks: 'It names the mistake in the first second, before the viewer can scroll.',
    beats: ['Name the mistake', 'Explain why it fails', 'Show the fix', 'Call to action'],
    fit: 9,
    fitReason: 'Force-free, and it matches the method stated in her profile.',
  },
  {
    name: 'The myth',
    whyItWorks: 'It answers a question owners are already typing into a search box.',
    beats: ['State the claim', 'Say what it really does', 'Offer the alternative', 'Invite a reply'],
    fit: 8,
    fitReason: 'She already declines this equipment, so the position is hers rather than borrowed.',
  },
  {
    name: 'The walkthrough',
    whyItWorks: 'It shows a method working rather than asserting that it does.',
    beats: ['Step one', 'Step two', 'Step three', 'What to film next'],
    fit: 7,
    fitReason: 'Slower than the niche norm, which suits a method she describes as patient.',
  },
]

/**
 * The sources the briefs actually cite, so the count matches the citations.
 *
 * The fixture patched three briefs, each citing its own `example.test` guide,
 * and left `sources_used` at the seed's single entry. The artefact therefore
 * printed "1" under *Sources consulted* with three distinct guide URLs quoted
 * in the evidence blocks a few pages later — a reader can count to three, and
 * the one number on the page that was supposed to be a count was wrong.
 *
 * In a live scan `withNoteSources` derives `sourcesUsed` from the research
 * notes, so the two agree by construction. A fixture that patches the briefs
 * without patching the sources breaks that invariant by hand, which is what
 * this constant exists to stop. The seed's own source is kept and kept first:
 * it is the niche-level guide the formats rest on, and the three below are the
 * per-brief ones.
 */
const DEMO_SOURCES = [
  {
    title: 'A published guide to reactive-dog content',
    url: 'https://example-guide.test/reactive-dog-shorts',
    domain: 'example-guide.test',
    kind: 'guide',
  },
  {
    title: 'Published advice on recall timing',
    url: 'https://example.test/guides/recall-timing',
    domain: 'example.test',
    kind: 'guide',
  },
  {
    title: 'A published position on aversive equipment',
    url: 'https://example.test/guides/aversive-equipment',
    domain: 'example.test',
    kind: 'guide',
  },
  {
    title: 'A published mat-settling protocol',
    url: 'https://example.test/guides/settle-protocol',
    domain: 'example.test',
    kind: 'guide',
  },
]

const DEMO_LENGTHS = [
  { secondsMin: 15, secondsMax: 22, note: 'Hook-led single point.', basis: 'guidance' },
  { secondsMin: 40, secondsMax: 60, note: 'Step-by-step demonstrations run longer.', basis: 'guidance' },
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
      {
        // RQ-01. `seedNicheReport` appends the run id to the niche so parallel
        // runs cannot collide. That is right for isolation and wrong for an
        // artefact: it put "mx5hpnlk4za9" in the customer-facing title.
        niche: DEMO_NICHE,
        first_videos: DEMO_BRIEFS,
        // RQ-04. Three briefs pointed at three format names, of which the seed
        // analysed one. A reader could not look up the format a brief was
        // built on.
        top_formats: DEMO_FORMATS,
        // RQ-08. The seed said 15-22s while a brief asked for 35, unexplained.
        lengths: DEMO_LENGTHS,
        // The citations and the count have to agree. See `DEMO_SOURCES`.
        sources_used: DEMO_SOURCES,
        // Internally consistent evidence (RQ-03, §17): this fixture observes
        // no posts, so no claim may say it came from one. Changed to guidance
        // rather than given a fabricated observation.
        top_hooks: [
          { text: 'Lead with the mistake, not the method', basis: 'guidance', brandRisk: null },
        ],
        topics: [{ text: 'Reward timing', basis: 'guidance', brandRisk: null }],
      },
    )
    expect(patched.ok, `could not seed the complete brief: ${patched.errorMessage ?? ''}`).toBe(true)
    expect(patched.rows).toHaveLength(1)

    const workspaceId = await findOwnedWorkspaceId(config, userId)
    expect(workspaceId, 'no workspace for the seeded report').not.toBeNull()
    const branded = await restUpdate(
      { url: config.url, apiKey: config.secretKey, accessToken: config.secretKey },
      `client_profiles?workspace_id=eq.${workspaceId}`,
      { brand_name: DEMO_BRAND },
    )
    expect(branded.ok, `could not designate the fixture: ${branded.errorMessage ?? ''}`).toBe(true)

    await page.setViewportSize({ width: 1440, height: 1200 })
    await page.goto(`/app/report/${report.id}`)

    await expect(page.getByRole('heading', { level: 1 })).toContainText(DEMO_NICHE)

    // The brief section exists, and the filter chip comes from the data.
    await expect(page.getByRole('button', { name: 'All' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'The correction', exact: true })).toBeVisible()

    // Three briefs, on three distinct formats.
    await expect(page.getByRole('heading', { level: 2, name: /Your first 3 videos/ })).toBeVisible()

    // RQ-18: the designation is on the cover, where a reader meets it first.
    // `.filter({ visible: true })` rather than `.first()`: D169's print-only
    // cover carries the trading name too, and the first match is the hidden
    // one. `.first()` would have "passed" by asserting an invisible element.
    await expect(
      page.getByText(/FIXTURE DEMONSTRATION, not a real client/).filter({ visible: true }).first(),
    ).toBeVisible()

    // RQ-02 completeness: the briefs must actually be complete, and the
    // header's wording must come from the validator rather than the count.
    await expect(page.getByText(/3 complete briefs/)).toBeVisible()
    await expect(page.getByText(/Still to be filled in on this brief/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'The myth', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'The walkthrough', exact: true })).toBeVisible()

    // The components that sit outside the expandable region.
    // `.first()` throughout: D169's print-only cover puts some of this copy in
    // the DOM twice, once `hidden print:block`. The screen copy is first.
    await expect(
      page.getByText('Turn recall frustration into a first private session booking.').first(),
    ).toBeVisible()
    await expect(page.getByText('Book a first private session.').first()).toBeVisible()

    // The expandable region is closed to begin with, so its contents are not on
    // screen. Asserted before opening it, so "it is visible when expanded"
    // cannot pass by the content having been visible all along.
    const pacing = page.getByText(/Hook on screen before the first second ends/).first()
    await expect(pacing).toBeHidden()

    await page.getByText('Filming notes, shot list and evidence').first().click()
    await expect(pacing).toBeVisible()

    // The components inside it: creative direction, restrictions, evidence.
    await expect(page.getByText(/Burned in, sentence case/).first()).toBeVisible()
    await expect(page.getByText(/Prong collars/).first()).toBeVisible()
    await expect(page.getByText(/Any added scene is labelled/).first()).toBeVisible()
    await expect(page.getByText(/Published advice on marking the turn/).first()).toBeVisible()

    // The filter narrows to one format, which is the whole point of it.
    //
    // Scoped to the briefs region rather than the page: the week plan below
    // lists every brief and is **not** filtered, which is correct — the filter
    // is for reading the briefs, not for editing the plan. An unscoped
    // assertion would report that as a filter bug.
    const briefsRegion = page.getByRole('region', { name: /Your first 3 videos/ })
    await page.getByRole('button', { name: 'The myth', exact: true }).click()
    await expect(briefsRegion.getByText(/Prong collars and recall/)).toBeVisible()
    await expect(briefsRegion.getByText(/Teaching settle, three steps/)).toHaveCount(0)
    await page.getByRole('button', { name: 'All' }).click()
    await expect(briefsRegion.getByText(/Teaching settle, three steps/)).toBeVisible()

    // The guarantee is withheld and must stay withheld: no verdict ran.
    const body = (await page.locator('body').textContent()) ?? ''
    expect(body).not.toContain('refund your $79')

    // ----------------------------------------------------------------------
    // Research attribution. This fixture observes no posts, so nothing on the
    // page may read as measured performance — and these four were each a place
    // where it did. Asserted against the rendered body rather than by locator
    // because what matters is that the string is nowhere on the artefact.
    // ----------------------------------------------------------------------

    // No scored fit. Not "9 / 10" relabelled — no number out of ten at all.
    expect(body).not.toMatch(/Fit\s*\d+\s*\/\s*10/)
    await expect(page.getByText('Suits this business well').first()).toBeVisible()

    // The executive summary says "recommended", because no post was observed.
    expect(body).toContain('recommended for this niche')
    expect(body).not.toContain('formats are working in this niche')

    // The cover states the basis, and does not claim posts were read.
    expect(body).toContain('no observed posts')
    expect(body).not.toContain('was read from public posts')

    // The limitations note no longer claims posts were examined.
    expect(body).not.toContain('We looked at individual posts')

    // The count of sources matches the number of distinct sources cited in the
    // briefs' evidence blocks. Scoped to the metrics section, so the assertion
    // is about the printed count rather than about the digit appearing
    // somewhere on a long page.
    const metrics = page.getByRole('region', { name: /The research behind this/ })
    await expect(metrics.getByText(String(DEMO_SOURCES.length), { exact: true })).toBeVisible()
    await expect(metrics.getByText('0', { exact: true })).toBeVisible()

    // ----------------------------------------------------------------------
    // V31-1/2/3 — the owner's delivery-acceptance items, on the artefact.
    // ----------------------------------------------------------------------

    // V31-1. Generated outcomes are prohibited, and the prohibition is the
    // *only* instruction beside an outcome-depicting B-roll line. The third
    // brief's B-roll is "The day-one and day-seven pair" — an outcome — so
    // "Label it if generated" must not sit next to it: offering a way to
    // label it contradicts never generating it, and the permissive
    // instruction is the one a reader acts on.
    expect(body).toContain('may never be generated')
    const settleBrief = page
      .getByRole('region', { name: /Your first 3 videos/ })
      .locator('article')
      .filter({ hasText: 'Teaching settle, three steps' })
    await expect(settleBrief.getByText('Label it if generated')).toHaveCount(0)

    // V31-2. This fixture observes no posts, so neither the printed title nor
    // the formats heading may claim that anything is working.
    await expect(page.getByRole('heading', { name: 'What we recommend, decoded' })).toBeVisible()
    expect(body).toContain(`What we recommend for ${DEMO_NICHE}`)
    // Scoped to `#main` rather than asserted against `body.textContent`. The
    // route's static `<meta name="description">` — "What is working in your
    // niche, and the videos to film first" — is embedded in the RSC payload in
    // a `<script>` at the end of `<body>`, so a whole-body check matches it and
    // fails on a string that is nowhere on the page. `#main` is the document a
    // client reads, which is what this assertion is about.
    await expect(page.locator('#main').getByText('What is working')).toHaveCount(0)

    // V31-3. Every source counted is a source named, so the printed count is
    // checkable and a finding can be traced back to where it came from.
    await expect(metrics.getByRole('listitem')).toHaveCount(DEMO_SOURCES.length)
    for (const source of DEMO_SOURCES) {
      await expect(metrics.getByRole('link', { name: source.title })).toHaveAttribute(
        'href',
        source.url,
      )
    }

    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-brief-v3--1440--light.png'),
    })

    await page.setViewportSize({ width: 390, height: 1400 })
    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-brief-v3--390--light.png'),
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

    // The heading cannot be stranded at a page foot with its fields overleaf.
    // Asserted as the computed property under print emulation rather than by
    // reading a raster: a screenshot review cannot tell a heading that happens
    // to sit mid-page from one that is *prevented* from splitting, and only the
    // second survives a content change.
    const cutBlock = page
      .locator('div', { has: page.getByText('How to cut it', { exact: true }) })
      .last()
    await expect(cutBlock).toHaveCSS('break-inside', 'avoid')

    await page.screenshot({
      fullPage: true,
      path: path.join(SHOTS, 'report-brief-v3-print--cover.png'),
    })

    const file = path.join(SHOTS, 'report-brief-v3.pdf')
    const bytes = await page.pdf({ format: 'A4', path: file, printBackground: true })

    expect(bytes.byteLength).toBeGreaterThan(MINIMUM_PDF_BYTES)
    expect(statSync(file).size).toBe(bytes.byteLength)
  } finally {
    await context.close()
  }
})
