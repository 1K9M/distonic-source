import { expect, test, type Page } from '@playwright/test'

/*
  Chord flight and the gallery cards, in a real browser against the node
  adapter (flags from wrangler.toml: flight, gallery.cards). What jsdom
  cannot say: covers are painted, one preview flies at a time, and the
  song view's flight runs, pauses, seeks and keeps its frame.
*/
const SONG = '/g/PHdY3ydq/hallelujah-leonard-cohen'

test('the gallery is cards with covers drawn from each song, one preview at a time', async ({ page }) => {
  await page.goto('/g')
  await expect(page.locator('li.card').first()).toBeVisible()
  await expect.poll(() => page.locator('li.card.ready').count(), { timeout: 30_000 }).toBeGreaterThan(5)
  await expect(page.locator('li.card').first().locator('button.preview')).toBeVisible()
  await page.locator('li.card').nth(0).locator('button.preview').click()
  await expect(page.locator('li.card.live')).toHaveCount(1)
  await page.locator('li.card').nth(1).locator('button.preview').click()
  await expect(page.locator('li.card.live')).toHaveCount(1)
  await expect(page.locator('li.card').nth(1)).toHaveClass(/live/)
  // The cover is the link: it opens the song.
  await page.locator('li.card').nth(2).locator('a.card-main').click()
  await expect(page).toHaveURL(/\/g\/[A-Za-z0-9]{8}\//)
})

async function openFlight(page: Page, format: 'portrait' | 'square' = 'portrait') {
  // Once: a reload must find what the page itself saved.
  await page.addInitScript((f) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('harmony.prefs.v1', JSON.stringify({ flight: true, flightFormat: f }))
    }
  }, format)
  await page.goto(SONG)
  await expect(page.locator('[data-flight-stage] canvas[data-world]')).toBeVisible({ timeout: 30_000 })
}

test('the song’s chord flight: remembered, labelled as a demonstration, pauses and seeks', async ({ page }) => {
  await openFlight(page)
  await expect(page.getByRole('radio', { name: 'Flight' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('[data-flight-timing="demo"]')).toContainText('Not synchronised with any recording')
  const play = page.locator('[data-flight-play]')
  if ((await play.getAttribute('aria-pressed')) === 'true') await play.click()
  const at = await page.locator('[data-flight-time]').textContent()
  await page.waitForTimeout(600)
  await expect(page.locator('[data-flight-time]')).toHaveText(at!)
  await page.locator('[data-flight-chip="3"]').click()
  await expect(page.locator('[data-flight-chip="3"]')).toHaveAttribute('aria-current', 'true')
  await page.getByRole('radio', { name: 'Square 1:1' }).click()
  await expect(page.locator('[data-flight]')).toHaveAttribute('data-flight-format', 'square')
  const box = await page.locator('[data-flight-stage]').boundingBox()
  expect(Math.abs(box!.width - box!.height)).toBeLessThan(2)
  // Remembered: a reload comes back to the flight, square.
  await page.reload()
  await expect(page.locator('[data-flight]')).toHaveAttribute('data-flight-format', 'square', { timeout: 30_000 })
  await page.getByRole('radio', { name: 'Map' }).click()
  await expect(page.locator('[data-flight]')).toHaveCount(0)
})

test('portrait is 9:16', async ({ page }) => {
  await openFlight(page, 'portrait')
  const box = await page.locator('[data-flight-stage]').boundingBox()
  expect(box!.height / box!.width).toBeCloseTo(16 / 9, 1)
})

test('the section loop drives the flight: Play takes it to the section’s first chord, each bar re-anchors it, Stop stops it', async ({ page }) => {
  await openFlight(page)
  const play = page.locator('[data-flight-play]')
  if ((await play.getAttribute('aria-pressed')) === 'true') await play.click()
  await page.locator('[data-flight-chip="5"]').click() // somewhere in the first section, paused
  const seek = page.locator('[data-flight-seek]')
  const pos = async () => Number(await seek.inputValue())
  const toolbar = page.locator('[data-play]').first()
  await toolbar.click() // the section loop starts: sound, and the flight with it
  await expect(play).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(pos).toBeLessThan(0.5) // back to the section's first bar
  await page.waitForTimeout(3200) // past the first bar line at 90 BPM (2.67 s)
  const bar = (4 * 60) / 90
  expect(await pos()).toBeGreaterThan(bar)
  expect(await pos()).toBeLessThan(2 * bar)
  await expect(page.locator('[data-flight-chip="1"]')).toHaveAttribute('aria-current', 'true')
  // Stop and Play again mid-bar: the flight goes back to the top with it.
  await toolbar.click()
  await expect(play).toHaveAttribute('aria-pressed', 'false')
  const stopped = await pos()
  await page.waitForTimeout(500)
  expect(await pos()).toBe(stopped)
  await toolbar.click()
  await expect.poll(pos).toBeLessThan(0.5)
  await toolbar.click()
  await expect(play).toHaveAttribute('aria-pressed', 'false')
})
