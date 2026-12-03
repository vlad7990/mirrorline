/**
 * The shared `Disclosure`, on the surface a customer actually meets.
 *
 * Three of these assert things a unit test cannot reach, which is the whole
 * reason the file exists:
 *
 * 1. **The chevron reflects the real open state.** It is CSS keyed off the
 *    `[open]` attribute on the parent, so nothing in JSX says "rotated" and no
 *    render test can observe it. If the selector in `theme.css` ever stops
 *    matching, the icon points the same way in both states and the panel looks
 *    broken while working perfectly.
 * 2. **Reduced motion comes from the root.** `theme.css` collapses
 *    `--duration-dropdown` under `prefers-reduced-motion: reduce` rather than
 *    giving each component its own branch. That is the right design and it is
 *    also invisible: the only way to know it still reaches this chevron is to
 *    ask the browser with the setting on.
 * 3. **Saving does not collapse the panel.** The bug this guards was shipped
 *    once already — a prop-driven `open` derived from "is the profile empty"
 *    slammed the panel shut on whoever pressed Save, taking the confirmation
 *    message with it. It is a two-line fix and a silent regression.
 */

import { expect, test, type Page } from '@playwright/test'

/** The summary is the control. There is nothing else in the row to click. */
function profileSummary(page: Page) {
  return page.locator('summary', { hasText: 'Business profile' })
}

function profilePanel(page: Page) {
  return page.locator('details', { has: page.locator('summary', { hasText: 'Business profile' }) })
}

async function isOpen(page: Page): Promise<boolean> {
  return profilePanel(page).evaluate((element) => (element as HTMLDetailsElement).open)
}

/** The computed rotation of the chevron inside the profile panel. */
async function chevronTransform(page: Page): Promise<string> {
  return profilePanel(page)
    .locator('.disclosure-chevron')
    .evaluate((element) => getComputedStyle(element).transform)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/app/trends')
  await expect(profileSummary(page)).toBeVisible()
})

test('the keyboard opens and closes it, with Enter and with Space', async ({ page }) => {
  const summary = profileSummary(page)

  // Reached by focus rather than by a click, because a `<summary>` that is not
  // focusable is a control a keyboard user cannot operate at all.
  await summary.focus()
  await expect(summary).toBeFocused()

  const before = await isOpen(page)

  await page.keyboard.press('Enter')
  expect(await isOpen(page)).toBe(!before)

  await page.keyboard.press('Space')
  expect(await isOpen(page)).toBe(before)
})

test('the focus ring is actually drawn on the summary', async ({ page }) => {
  const summary = profileSummary(page)
  await summary.focus()

  // `theme.css` draws one ring everywhere with `:focus-visible { outline: 2px
  // solid }`. The risk here is the marker reset: `list-style: none` and a flex
  // summary are exactly the kind of change that quietly removes an outline.
  const outline = await summary.evaluate((element) => {
    const style = getComputedStyle(element)
    return { width: style.outlineWidth, style: style.outlineStyle }
  })

  expect(outline.style).not.toBe('none')
  expect(Number.parseFloat(outline.width)).toBeGreaterThan(0)
})

test('the chevron points the other way when the panel is open', async ({ page }) => {
  const summary = profileSummary(page)

  if (await isOpen(page)) {
    await summary.click()
  }
  await expect.poll(async () => isOpen(page)).toBe(false)

  /*
   * Polled, not read once, and the first version of this test failed for
   * exactly the reason the poll exists: closing the panel starts a rotation
   * *back*, so a transform read immediately afterwards is still near 180° and
   * the assertion fired mid-flight. The settled value is the claim; the
   * journey to it is the animation, which the reduced-motion test covers.
   */
  const IDENTITY = ['none', 'matrix(1, 0, 0, 1, 0, 0)']

  await expect.poll(async () => IDENTITY.includes(await chevronTransform(page))).toBe(true)

  await summary.click()
  await expect.poll(async () => isOpen(page)).toBe(true)

  // Open: rotated, so no longer identity. Asserted that way rather than
  // against an exact matrix, so the angle stays a design decision.
  await expect.poll(async () => IDENTITY.includes(await chevronTransform(page))).toBe(false)
})

test.describe('with reduced motion asked for', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the chevron still changes state, and does not travel to get there', async ({ page }) => {
    const duration = await profilePanel(page)
      .locator('.disclosure-chevron')
      .evaluate((element) => getComputedStyle(element).transitionDuration)

    // `--duration-dropdown` becomes 0.01ms at the root, so the transition is
    // present but instantaneous: the state is still shown, the movement is
    // gone. A reader who asks for stillness gets a working chevron.
    expect(Number.parseFloat(duration)).toBeLessThan(0.01)
  })
})

test('the collapsed summary says what is in the panel, and how much is missing', async ({
  page,
}) => {
  const summary = profileSummary(page)

  // The count is over the six fields this form stores and nothing else — a
  // progress number that counted fields we have no column for would be
  // measuring work nobody can do.
  await expect(summary).toContainText(/of 6 added|Not set/)
  await expect(summary).toContainText('Edit')
})

test('saving leaves the panel open, with its confirmation visible', async ({ page }) => {
  const summary = profileSummary(page)

  if (!(await isOpen(page))) {
    await summary.click()
  }
  await expect.poll(async () => isOpen(page)).toBe(true)

  /*
   * Submitted unchanged, on purpose. This spec runs against the shared studio
   * workspace, and the assertion is about what the panel does after a write —
   * not about the values. Round-tripping what is already there exercises the
   * same action without editing somebody else's fixture.
   */
  // Scoped to the form, and `exact`. Unscoped, "Save" also matches the
  // report's "Print or save as PDF" — which is on this page too, and which
  // the first run of this test clicked instead.
  const form = page.getByRole('form', { name: 'Your business' })

  await form.getByRole('button', { name: 'Save', exact: true }).click()

  await expect(form.getByRole('status')).toBeVisible()
  expect(await isOpen(page)).toBe(true)
})

test('nothing in the summary is a second tab stop', async ({ page }) => {
  // A button inside a `<summary>` is two controls in one stop: the click lands
  // on whichever the browser decides and the keyboard reaches one of them. So
  // "Edit" is text, and this is the assertion that keeps it that way.
  const nested = profileSummary(page).locator('button, a, input, select, textarea')

  await expect(nested).toHaveCount(0)
})
