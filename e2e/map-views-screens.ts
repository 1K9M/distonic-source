/**
 * Phase 90 QA: the chord-map views on real gallery pages and a private song.
 *
 *   npx vite build
 *   cp <mirror>/harmony.db /tmp/distonic-mv.db
 *   HARMONY_ACCESS_DB=/tmp/distonic-mv.db HARMONY_PORT=8441 HARMONY_LOCAL_PORT=8443 \
 *     HARMONY_FLAGS=<flags>,ui.map-views node server/serve.mjs &
 *   BASE=http://localhost:8441 npx tsx e2e/map-views-screens.ts
 *
 * Desk (1440×960) in Map and Stack, phone (390×844) in Map: checks the one
 * piano, the lit chord, every occurrence lit, the panel, the stack's notes on
 * the piano's axis and its outlines, and the toggle; saves PNGs.
 */
import { chromium, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { encodeShare } from '../src/lib/share'

const BASE = process.env.BASE ?? 'http://localhost:8441'
const OUT = process.env.OUT ?? new URL('../../docs/plans/screens/chord-map-views/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const PRIVATE = '[Verse]\nC   G/B   Am   Fm\nC   G/B   Am   Fm\n[Chorus]\nF   G   Em7   A7\nDm7   G7   Cmaj7   Cmaj7'
const pages: { name: string; path: () => Promise<string> }[] = [
  { name: 'hotel-california', path: async () => '/g/mJCikTBL' },
  { name: 'creep', path: async () => '/g/CWjwX7E6' },
  { name: 'toxic', path: async () => '/g/pepw2hik' },
  { name: 'yesterday', path: async () => '/g/4NwnSupg' },
  { name: 'private-song', path: async () => `/#s=${await encodeShare({ sheet: PRIVATE, title: 'A private song' })}` },
]

// ONLY=creep,toxic runs a subset: the local server rate-limits one address, so a full run restarts it between pages.
const only = process.env.ONLY?.split(',')
let failures = 0
const ok = (c: boolean, what: string) => {
  if (!c) {
    failures++
    console.log(`  FAIL ${what}`)
  }
}

async function open(page: Page, path: string) {
  await page.goto(BASE + path)
  await page.waitForSelector('[data-mv-piano]', { timeout: 30_000 })
}

const browser = await chromium.launch()
for (const p of pages.filter((x) => !only || only.includes(x.name))) {
  for (const view of ['map', 'stack'] as const) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } })
    await ctx.addInitScript((v) => localStorage.setItem('harmony.prefs.v1', JSON.stringify({ stack: v === 'stack' })), view)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await open(page, await p.path())
    ok((await page.locator('[data-key]').count()) === 24, `${p.name} ${view}: one 24-key piano`)
    ok((await page.locator('[data-mv-panel]').count()) === 1, `${p.name} ${view}: the right panel`)
    const radios = await page.getByRole('radiogroup').first().getByRole('radio').allTextContents()
    ok(radios.join('|') === 'Map|Stack|Sheet', `${p.name} ${view}: toggle reads ${radios.join('|')}`)
    const target = view === 'map' ? '[data-chord-card]' : '[data-stack-row]'
    await page.locator(target).nth(2).click()
    await page.waitForTimeout(300)
    const lit = await page.locator('[data-mv-piano] [data-lit]').count()
    ok(lit >= 2, `${p.name} ${view}: the selected chord lights ${lit} keys`)
    const glow = await page.locator(`${target}[data-glow]`).count()
    const litChips = await page.locator(`${target}[data-lit]`).count()
    ok(glow === 1 && litChips >= 1, `${p.name} ${view}: one glowing, ${litChips} lit`)
    ok((await page.locator('[data-mv-panel] [role="tab"]').count()) === 3, `${p.name} ${view}: Chord / Scale / Guitar in the panel`)
    if (view === 'stack') {
      const notes = await page.locator('[data-note]').evaluateAll((ns) => ns.map((n) => Number(n.getAttribute('data-note'))))
      ok(notes.every((m) => m >= 48 && m <= 71), `${p.name}: every stack note on the piano`)
      ok((await page.locator('[data-mv-stack] [data-key]').count()) === 0, `${p.name}: no second piano`)
      const rows = await page.locator('[data-stack-row]').count()
      ok(rows > 0, `${p.name}: ${rows} stack rows`)
    }
    // Switching view keeps the selection.
    const before = await page.locator(`${target}[data-glow]`).first().getAttribute(view === 'map' ? 'data-chord-card' : 'data-stack-row')
    await page.getByRole('radio', { name: view === 'map' ? 'Stack' : 'Map' }).first().click()
    const other = view === 'map' ? '[data-stack-row][data-glow]' : '[data-chord-card][data-glow]'
    await page.waitForSelector(other, { timeout: 10_000 }).catch(() => {})
    const after = await page.locator(other).first().getAttribute(view === 'map' ? 'data-stack-row' : 'data-chord-card')
    ok(before === after, `${p.name} ${view}: switching view keeps chord ${before} selected (${after})`)
    await page.getByRole('radio', { name: view === 'map' ? 'Map' : 'Stack' }).first().click()
    await page.waitForTimeout(200)
    await page.screenshot({ path: `${OUT}${p.name}-${view}.png` })
    ok(errors.length === 0, `${p.name} ${view}: no page errors (${errors.join('; ')})`)
    await ctx.close()
  }
  // Phone: Map only, the panel under the chords, the piano scrolling on its own.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await ctx.addInitScript(() => localStorage.setItem('harmony.prefs.v1', JSON.stringify({ stack: true })))
  const page = await ctx.newPage()
  await open(page, await p.path())
  const radios = await page.getByRole('radio').allTextContents()
  ok(!radios.includes('Stack'), `${p.name} phone: no Stack (${radios.join('|')})`)
  ok((await page.locator('[data-mv-stack]').count()) === 0 && (await page.locator('[data-mv-map]').count()) === 1, `${p.name} phone: the map, not the stack`)
  const scroll = await page.locator('[data-mv-piano-scroll]').evaluate((el) => el.scrollWidth > el.clientWidth)
  ok(scroll, `${p.name} phone: the piano scrolls inside its own container`)
  const below = await page.evaluate(() => {
    const map = document.querySelector('[data-mv-map]')!.getBoundingClientRect()
    const panel = document.querySelector('[data-mv-panel]')!.getBoundingClientRect()
    return panel.top >= map.bottom
  })
  ok(below, `${p.name} phone: the panel is below the chords`)
  await page.screenshot({ path: `${OUT}${p.name}-phone.png`, fullPage: true })
  await ctx.close()
  console.log(`checked ${p.name}`)
}
await browser.close()
console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed')
process.exit(failures ? 1 : 0)
