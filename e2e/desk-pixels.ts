/**
 * Phase 91, block 9: the desktop song page must not change. Screenshots the
 * song page at 1280 and 1440 (Map, Stack, Sheet, a chord selected) into OUT,
 * to compare a branch against main pixel for pixel.
 *
 *   BASE=http://localhost:8461 OUT=/tmp/ml-base npx tsx e2e/desk-pixels.ts
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE ?? 'http://localhost:8461'
const OUT = process.env.OUT ?? '/tmp/ml-desk'
mkdirSync(OUT, { recursive: true })
const pages = [
  ['hotel-california', '/g/mJCikTBL'],
  ['creep', '/g/CWjwX7E6'],
  ['home', '/'],
]
const b = await chromium.launch()
for (const w of [1280, 1440]) {
  for (const [name, path] of pages) {
    for (const view of ['map', 'stack', 'sheet']) {
      const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce', storageState: process.env.STATE ?? '/tmp/ml-state.json' })
      await ctx.addInitScript((v) => localStorage.setItem('harmony.prefs.v1', JSON.stringify({ stack: v === 'stack', sheet: v === 'sheet' })), view)
      const p = await ctx.newPage()
      await p.goto(BASE + path)
      await p.waitForSelector('[data-mv-piano]', { timeout: 30_000 })
      await p.waitForTimeout(1500)
      await p.screenshot({ path: `${OUT}/${name}-${view}-${w}.png` })
      const target = view === 'map' ? '[data-chord-card]' : view === 'stack' ? '[data-stack-row]' : '[data-sheet-chord], [data-chord-index], [data-index]'
      const el = p.locator(target).nth(2)
      if (await el.count()) {
        await el.click()
        await p.waitForTimeout(600)
        await p.mouse.move(0, 0)
        await p.screenshot({ path: `${OUT}/${name}-${view}-${w}-picked.png` })
      }
      await ctx.close()
    }
  }
}
await b.close()
console.log('done', OUT)
