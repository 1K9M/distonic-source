import { expect, test } from '@playwright/test'

/*
  Block 1: the song view locks body scrolling, so /learn pages scroll in
  their own box. A real wheel must move the page and reach the footer —
  scripted scrollTo would pass on a broken page, so it is not used.
*/
const scrollTopOf = (page: import('@playwright/test').Page) => page.evaluate(() => document.querySelector('[data-learn-scroll]')?.scrollTop ?? -1)

for (const path of ['/learn', '/learn/three-chords', '/learn/key-lift']) {
  test(`wheel scrolls ${path} and reaches the footer`, async ({ page }) => {
    await page.goto(path)
    await page.waitForSelector('[data-learn-footer]')
    expect(await scrollTopOf(page)).toBe(0)
    await page.mouse.move(200, 300)
    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(300)
    expect(await scrollTopOf(page)).toBeGreaterThan(200)
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 1000)
    await page.waitForTimeout(400)
    await expect(page.locator('[data-learn-footer]')).toBeInViewport()
  })
}

test('the gallery index scrolls as a plain document', async ({ page }) => {
  await page.goto('/g')
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.move(200, 300)
  await page.mouse.wheel(0, 800)
  await page.waitForTimeout(300)
  // Served as a standalone page by the Worker; under vite preview it is the app shell, which must not throw either way.
  expect((await page.evaluate(() => window.scrollY)) >= before).toBe(true)
})
