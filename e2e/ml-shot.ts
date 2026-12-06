/** Phase 91 dev helper: one screenshot of a path at a width. PATH_=/g/x W=390 H=844 OUT=file [CLICK=selector] */
import { chromium } from '@playwright/test'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: Number(process.env.W ?? 390), height: Number(process.env.H ?? 844) }, deviceScaleFactor: 1, hasTouch: true, isMobile: Number(process.env.W ?? 390) < 1024, storageState: '/tmp/ml-state.json' })
if (process.env.PREFS) await ctx.addInitScript((v) => localStorage.setItem('harmony.prefs.v1', v), process.env.PREFS)
const p = await ctx.newPage()
const errs: string[] = []
p.on('pageerror', (e) => errs.push(e.message))
await p.goto('http://localhost:8461' + (process.env.PATH_ ?? '/g/mJCikTBL'))
await p.waitForTimeout(3500)
for (const sel of (process.env.CLICK ?? '').split('|').filter(Boolean)) {
  await p.locator(sel).first().click()
  await p.waitForTimeout(700)
}
await p.screenshot({ path: process.env.OUT ?? '/tmp/ml-shot.png' })
console.log('scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth), 'errors', errs)
await b.close()
