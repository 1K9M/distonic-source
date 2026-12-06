import { expect, test } from '@playwright/test'

/*
  The song-view remodel's acceptance criteria, in a real browser — which is
  the only place they can be checked, because every one of them is about
  geometry and jsdom has no layout engine.

  1440 × 900 is the size the mock was drawn at.
*/
test.use({ viewport: { width: 1440, height: 900 } })

const SHEET = `[Verse]
Gm   Bb   C    Gm
Gm   Bb   F    C

[Chorus]
Eb   Bb   Gm   C
Eb   Bb   C    Gm`

async function song(page: import('@playwright/test').Page) {
  await page.goto('/')
  await page.getByLabel(/paste your chords/i).click()
  await page.getByLabel(/paste your chords/i).fill(SHEET)
  await page.getByRole('button', { name: /^analyse$/i }).click()
  await page.locator('[data-chord-card]').first().waitFor({ state: 'visible', timeout: 20_000 })
}

test('the piano and the explanation of the first chord are both on screen from the start (D395)', async ({ page }) => {
  await song(page)
  const panel = page.locator('[data-stage-aside] [data-chord-drawer]')
  await expect(panel).toBeVisible()
  await expect(panel.locator('[data-detail-title]')).toHaveText('Gm')
  const box = (await page.locator('[data-stage-piano] svg').boundingBox())!
  const rail = (await page.locator('[data-stage-aside]').boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(800)
  expect(box.height).toBeGreaterThanOrEqual(200)
  expect(box.x + box.width).toBeLessThanOrEqual(rail.x)
  expect(rail.width).toBeCloseTo(480, 0)
})

test('exactly two rows sit above the stage', async ({ page }) => {
  await song(page)
  const stage = (await page.locator('[data-stage]').boundingBox())!
  const header = (await page.locator('[data-header]').boundingBox())!
  const strip = (await page.locator('[data-context-strip]').boundingBox())!
  expect(header.y + header.height).toBeLessThanOrEqual(strip.y + 1)
  expect(strip.y + strip.height).toBeLessThanOrEqual(stage.y + 1)
  // Nothing else: the bands the remodel folded away are not in the document.
  // (`[data-trick]` inside the explanation is a chord's concept list, not the band.)
  for (const gone of ['[data-trick]', '[data-section-loop]', '[data-transpose]', '[data-key-popover]'])
    await expect(page.locator(`${gone}:not([data-chord-drawer] *)`)).toHaveCount(0)
})

test('choosing a chord swaps the rail and moves nothing', async ({ page }) => {
  await song(page)
  const piano = (await page.locator('[data-stage-piano] svg').boundingBox())!
  const card = (await page.locator('[data-chord-card="0"]').boundingBox())!
  await page.locator('[data-chord-card="2"]').click()
  await expect(page.locator('[data-stage-aside] [data-detail-title]')).toHaveText('C')
  expect((await page.locator('[data-stage-piano] svg').boundingBox())!.width).toBeCloseTo(piano.width, 0)
  expect((await page.locator('[data-chord-card="0"]').boundingBox())!.y).toBeCloseTo(card.y, 0)
  // Nothing floats over the stage: there is no drawer, only the rail.
  await expect(page.locator('[data-chord-drawer]')).toHaveCount(1)
})

test('nothing is written to the console on the way through', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (m) => {
    /*
      `vite preview` serves the built files and nothing else, so /telemetry and
      the landing song's /s/… answer 404 here and the browser logs it. That is
      the harness, not the page; anything the page itself says is a failure.
    */
    if (m.text().includes('Failed to load resource')) return
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  await song(page)
  await page.locator('[data-chord-card="1"]').click()
  await page.getByRole('tab', { name: /scale/i }).click()
  await page.getByRole('tab', { name: /guitar/i }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /about this key/i }).hover()
  await page.waitForTimeout(200)
  expect(problems).toEqual([])
})

test('the reference shots', async ({ page }) => {
  await song(page)
  await page.waitForTimeout(400)
  await page.screenshot({ path: '../docs/plans/screenshots/phase-78-song-view.png' })
  await page.locator('[data-chord-card="1"]').click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: '../docs/plans/screenshots/phase-78-chord-drawer.png' })
})

/*
  The three sizes. 1280 and up is the spec as drawn; between 900 and 1280 the
  hint goes and the pills drop their numerals; below 900 the drawer stops being
  a panel and becomes the screen.
*/
test.describe('between 900 and 1280', () => {
  test.use({ viewport: { width: 1100, height: 800 } })
  test('drops the hint and the numerals, and narrows the rail', async ({ page }) => {
    await song(page)
    await expect(page.locator('[data-strip-hint]')).toHaveCount(0)
    await expect(page.locator('[data-palette-chord="Gm"]')).toHaveText('Gm')
    expect((await page.locator('[data-stage-aside]').boundingBox())!.width).toBeCloseTo(420, 0)
    await expect(page.locator('[data-stage-aside] [data-chord-drawer]')).toBeVisible()
  })
})

test.describe('under 900', () => {
  test.use({ viewport: { width: 820, height: 800 } })
  test('the drawer is the screen, the cards shrink and the nav folds into ≡', async ({ page }) => {
    await song(page)
    const card = (await page.locator('[data-chord-card="0"]').boundingBox())!
    expect(card.width).toBeCloseTo(160, 0)
    expect((await page.locator('[data-stage-piano] svg').boundingBox())!.height).toBeCloseTo(160, 0)
    // Library, Browse and Learn are not on the row; they are behind ≡.
    await expect(page.getByRole('link', { name: 'Browse' })).toBeHidden()
    await page.locator('[data-chord-card="0"]').click()
    const drawer = (await page.locator('[data-chord-drawer]').boundingBox())!
    expect(drawer.width).toBeCloseTo(820, 0)
  })
})

/*
  D395 at 1568 (the owner's screen): the map starts directly under the
  piano, not under the explanation, however long the explanation runs.
*/
test.describe('at 1568', () => {
  test.use({ viewport: { width: 1568, height: 900 } })
  test('the map sits under the piano, the explanation in a rail beside both', async ({ page }) => {
    await song(page)
    const piano = (await page.locator('[data-stage-piano]').boundingBox())!
    const card = (await page.locator('[data-chord-card="0"]').boundingBox())!
    const rail = (await page.locator('[data-stage-aside]').boundingBox())!
    expect(card.y - (piano.y + piano.height)).toBeLessThan(80)
    expect(rail.x + rail.width).toBeCloseTo(1568, 0)
    expect(rail.height).toBeGreaterThan(600)
    await expect(page.locator('[data-stage-aside] [data-detail-title]')).toHaveText('Gm')
  })
})

/*
  The slide starts off the right edge. On a phone that must not widen the
  layout viewport — mobile browsers zoom out to fit overflow (D394).
*/
test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test('the drawer slides in and out without widening the page', async ({ page }) => {
    await song(page)
    await page.locator('[data-chord-card="0"]').click()
    const drawer = page.locator('[data-chord-drawer]')
    await expect(drawer).toBeVisible()
    expect(await page.evaluate(() => innerWidth)).toBe(390)
    await page.waitForTimeout(300)
    expect((await drawer.boundingBox())!.width).toBeCloseTo(390, 0)
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => innerWidth)).toBe(390)
    await expect(drawer).toHaveCount(0)
  })
})
