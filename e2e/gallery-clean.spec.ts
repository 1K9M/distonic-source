import { expect, test } from '@playwright/test'

/*
  Block 6: a gallery URL opens its song in a clean profile — no storage,
  no cookie — by direct address and by clicking through from /g, with
  the paste panel closed. Playwright gives each test a fresh context.
*/
const SONG = '/g/PHdY3ydq/hallelujah-leonard-cohen'

async function expectSongOpen(page: import('@playwright/test').Page) {
  await expect(page).toHaveTitle(/Hallelujah/)
  await expect(page.locator('[data-chord-card]').first()).toBeVisible({ timeout: 20_000 })
  expect(await page.locator('[data-chord-card]').count()).toBeGreaterThan(10)
  // The paste panel is not on screen; the song header is.
  const textarea = page.locator('textarea')
  if (await textarea.count()) await expect(textarea.first()).not.toBeVisible()
  await expect(page.locator('[data-header]')).toContainText('Hallelujah')
}

test('direct URL', async ({ page, context }) => {
  expect(await context.cookies()).toHaveLength(0)
  await page.goto(SONG)
  await expectSongOpen(page)
})

test('via the gallery index', async ({ page }) => {
  await page.goto('/g')
  await page.click(`a[href^="${SONG.slice(0, 12)}"]`)
  await expectSongOpen(page)
})

test('a deep link lands on the chord it names', async ({ page }) => {
  await page.goto(SONG + '#at=13')
  await expectSongOpen(page)
  await expect(page.locator('[data-chord-card="13"]')).toBeVisible()
})
