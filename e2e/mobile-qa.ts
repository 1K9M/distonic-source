/**
 * Phase 91, block 9: the phone layout in a browser.
 *
 *   npx vite build
 *   <server with production flags + ui.mobile on :8461, a visitor cookie in /tmp/ml-state.json>
 *   BASE=http://localhost:8461 npx tsx e2e/mobile-qa.ts
 *
 * 390×844, 430×932, 320×568: no sideways scroll on song pages, a private
 * song, /learn and /g; Hotel California's chords visible down to the end of
 * the verse at 390×844; the sheet opens, swaps, closes; Play sounds after one
 * tap. 768×1024: the desktop layout with the sheet and a full-width piano.
 * Screenshots of the five launch songs into docs/plans/mobile-qa/.
 */
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { encodeShare } from '../src/lib/share'

const BASE = process.env.BASE ?? 'http://localhost:8461'
const STATE = process.env.STATE ?? '/tmp/ml-state.json'
/** Run from harmony/: the screenshots go to the repository's docs/plans/mobile-qa/. */
const OUT = process.env.OUT ?? resolve(process.cwd(), '..', 'docs', 'plans', 'mobile-qa') + '/'
mkdirSync(OUT, { recursive: true })

const HEROES = [
  ['hotel-california', '/g/mJCikTBL'],
  ['creep', '/g/CWjwX7E6'],
  ['africa', '/g/pnb56jbQ'],
  ['yesterday', '/g/4NwnSupg'],
  ['every-breath-you-take', '/g/LeH6xbeF'],
] as const
const PRIVATE = '[Verse]\nC   G/B   Am   Fm\nC   G/B   Am   Fm\n[Chorus]\nF   G   Em7   A7\nDm7   G7   Cmaj7   Cmaj7'

let failures = 0
const ok = (c: boolean, what: string) => {
  console.log(`  ${c ? 'ok  ' : 'FAIL'} ${what}`)
  if (!c) failures++
}

/** Counts what the audio engine starts, so "it sounded" is a number, not an ear. */
const AUDIO_PROBE = () => {
  const w = window as unknown as { __started: number; __states: string[]; AudioContext: typeof AudioContext }
  w.__started = 0
  w.__states = []
  const Real = w.AudioContext
  w.AudioContext = class extends Real {
    constructor(o?: AudioContextOptions) {
      super(o)
      w.__states.push(this.state)
      this.addEventListener('statechange', () => w.__states.push(this.state))
    }
    createBufferSource() {
      const s = super.createBufferSource()
      const start = s.start.bind(s)
      s.start = (...a: Parameters<AudioBufferSourceNode['start']>) => {
        w.__started++
        return start(...a)
      }
      return s
    }
  } as typeof AudioContext
}

async function phone(b: Browser, w: number, h: number): Promise<BrowserContext> {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, storageState: STATE })
  await ctx.addInitScript(AUDIO_PROBE)
  return ctx
}
async function open(p: Page, path: string, ready = '[data-chord-card], [data-stack-row], main') {
  await p.goto(BASE + path)
  await p.waitForSelector(ready, { timeout: 30_000 })
  await p.waitForTimeout(800)
}
const noSideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)

const b = await chromium.launch()
const privatePath = `/#s=${await encodeShare({ sheet: PRIVATE, title: 'A private song' })}`

console.log('no sideways scroll')
for (const [w, h] of [[390, 844], [430, 932], [320, 568]] as const) {
  const ctx = await phone(b, w, h)
  const p = await ctx.newPage()
  for (const [name, path] of [...HEROES, ['private-song', privatePath], ['learn', '/learn'], ['gallery', '/g']] as const) {
    await open(p, path, name === 'learn' || name === 'gallery' ? 'body' : '[data-chord-card]')
    ok(await noSideways(p), `${w}×${h} ${name}`)
    if (path.startsWith('/g/') || name === 'private-song') {
      // Every view: map, stack, sheet.
      for (const v of ['Stack', 'Sheet', 'Map']) {
        await p.getByRole('radio', { name: v }).first().click()
        await p.waitForTimeout(300)
        ok(await noSideways(p), `${w}×${h} ${name} in ${v}`)
      }
    }
  }
  await ctx.close()
}

console.log('the chord map at 390×844')
{
  const ctx = await phone(b, 390, 844)
  const p = await ctx.newPage()
  await open(p, '/g/mJCikTBL', '[data-chord-card]')
  // Hotel California: eight chords of intro, sixteen of verse — card 23 is the verse's last.
  const last = await p.locator('[data-chord-card="23"]').boundingBox()
  const bar = await p.locator('[data-play-bar]').boundingBox()
  ok(!!last && !!bar && last.y + last.height <= bar.y, `the verse ends at ${Math.round((last?.y ?? 0) + (last?.height ?? 0))}px, above the play bar at ${Math.round(bar?.y ?? 0)}`)
  const sizes = await p.locator('[data-chord-card]').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().height))
  ok(sizes.every((x) => Math.round(x) === 44), 'every chip 44px tall')
  ok((await p.locator('[data-mv-piano]').count()) === 0, 'no pinned piano on the page')
  ok((await p.locator('[data-mv-panel]').count()) === 0, 'no side panel')
  ok((await p.locator('[data-home-band], textarea').count()) === 0, 'no paste box or home band over the song')
  ok((await p.locator('text=click a chord').count()) === 0, 'no map hint')
  // Owner, 2026-10-04: the back arrow only where it goes somewhere.
  ok((await p.locator('[data-back]').getAttribute('href')) === '/g', 'a gallery song: the back arrow goes to the gallery')
  const report = p.locator('[data-phone-layout] [data-report]')
  ok((await report.count()) === 1 && (await report.getAttribute('href'))!.startsWith('mailto:') && Math.round((await report.boundingBox())!.height) >= 44, 'the Report link, 44px tall, at the end of the chords')
  await p.screenshot({ path: OUT + 'hotel-california.png' })

  console.log('the sheet')
  await p.locator('[data-chord-card="2"]').tap()
  await p.waitForSelector('[data-chord-sheet]')
  const sheet = await p.locator('[data-chord-sheet]').boundingBox()
  ok(!!sheet && Math.abs(sheet.height - 844 * 0.56) < 4, `opens at 56% (${Math.round(sheet?.height ?? 0)}px)`)
  ok((await p.locator('[data-chord-sheet] [data-detail-title]').textContent()) === 'A', 'shows the chord tapped')
  ok((await p.locator('[data-chord-sheet] [data-octave-piano] [data-key]').count()) === 12, 'one twelve-key piano in it')
  ok((await p.locator('[data-mv-piano] [data-key], [data-octave-piano] [data-key]').count()) === 12, 'and it is the only piano')
  ok((await p.locator('[data-chord-sheet] [role="tab"]').count()) === 3, 'Chord / Scale / Guitar')
  await p.screenshot({ path: OUT + 'hotel-california-sheet.png' })
  await p.locator('[data-chord-sheet] [role="tab"]').nth(2).tap()
  await p.waitForTimeout(300)
  const vb = await p.locator('[data-chord-sheet] svg[role="img"]').getAttribute('viewBox')
  ok(!!vb && Number(vb.split(' ')[2]) < Number(vb.split(' ')[3]), `the neck runs down the screen (viewBox ${vb})`)
  ok(await noSideways(p), 'no sideways scroll with the guitar tab open')
  await p.screenshot({ path: OUT + 'hotel-california-guitar.png' })
  // Swap: tap a chip above the sheet, through the dimmed page.
  const chip0 = await p.locator('[data-chord-card="0"]').boundingBox()
  await p.touchscreen.tap(chip0!.x + chip0!.width / 2, chip0!.y + chip0!.height / 2)
  await p.waitForTimeout(400)
  ok((await p.locator('[data-chord-sheet]').count()) === 1 && (await p.locator('[data-chord-sheet] [data-detail-title]').textContent()) === 'Bm', 'a chip tapped through the dimmed page swaps it, still open')
  await p.locator('[data-sheet-close]').tap()
  await p.waitForTimeout(300)
  ok((await p.locator('[data-chord-sheet]').count()) === 0, '✕ closes it')
  await p.locator('[data-chord-card="3"]').tap()
  await p.waitForSelector('[data-chord-sheet]')
  await p.touchscreen.tap(200, 120)
  await p.waitForTimeout(300)
  ok((await p.locator('[data-chord-sheet]').count()) === 0, 'a tap on the dimmed page closes it')
  await p.locator('[data-chord-card="3"]').tap()
  await p.waitForSelector('[data-chord-sheet]')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  ok((await p.locator('[data-chord-sheet]').count()) === 0, 'Esc closes it')
  // Hotel California fits the screen; open "Why it works" so there is a page to scroll.
  await p.locator('[data-why-toggle]').tap()
  await p.locator('[data-chord-card="3"]').tap()
  await p.waitForSelector('[data-chord-sheet]')
  await p.waitForTimeout(500)
  await p.locator('[data-phone-layout]').evaluate((el) => el.scrollBy(0, 120))
  await p.waitForTimeout(300)
  ok((await p.locator('[data-chord-sheet]').count()) === 0, 'scrolling the page closes it')
  await p.locator('[data-chord-sheet] [data-sheet-close]').tap({ timeout: 1000 }).catch(() => {})
  await p.locator('[data-phone-layout]').evaluate((el) => el.scrollTo(0, 0))
  await p.locator('[data-why-toggle]').tap()

  console.log('the strip and the insight')
  await p.locator('[data-phone-key-pill]').tap()
  await p.waitForTimeout(300)
  ok((await p.locator('[data-scale-strip]').count()) === 1, 'the key pill opens the scale strip')
  const pills = await p.locator('[data-scale-pills] button').evaluateAll((bs) => bs.map((x) => x.getBoundingClientRect().height))
  ok(pills.every((x) => Math.round(x) === 44), 'pills 44px')
  await p.screenshot({ path: OUT + 'hotel-california-strip.png' })
  await p.reload()
  await p.waitForSelector('[data-chord-card]')
  ok((await p.locator('[data-scale-strip]').count()) === 1, 'still open after a reload')
  await p.locator('[data-phone-key-pill]').tap()
  await p.locator('[data-why-toggle]').tap()
  await p.waitForTimeout(300)
  ok((await p.locator('[data-why] [data-liner-section], [data-why] [data-overview-practise]').count()) > 0, '"Why it works" opens the sections')
  await p.screenshot({ path: OUT + 'hotel-california-why.png' })
  await ctx.close()
}

{
  const ctx = await phone(b, 390, 844)
  const p = await ctx.newPage()
  await open(p, '/', '[data-chord-card]')
  ok((await p.locator('[data-back]').count()) === 0, 'the home page: no back arrow (it would only reload the page)')
  await ctx.close()
}

console.log('Play after one tap')
{
  const ctx = await phone(b, 390, 844)
  const p = await ctx.newPage()
  await open(p, '/g/CWjwX7E6', '[data-chord-card]')
  await p.locator('[data-play-bar] [data-play]').tap()
  await p.waitForTimeout(800)
  const r = await p.evaluate(() => ({ started: (window as unknown as { __started: number }).__started, states: (window as unknown as { __states: string[] }).__states }))
  ok(r.started >= 2 && r.states.includes('running'), `one tap: ${r.started} sources started, context ${r.states.join(' → ')}`)
  await p.locator('[data-play-bar] [data-play]').tap()
  await ctx.close()
}

console.log('the five launch songs at 390×844')
for (const [name, path] of HEROES) {
  const ctx = await phone(b, 390, 844)
  const p = await ctx.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await open(p, path, '[data-chord-card]')
  await p.screenshot({ path: OUT + `${name}.png` })
  ok(errors.length === 0 && (await noSideways(p)), `${name}: no errors, no sideways scroll`)
  await ctx.close()
}
{
  const ctx = await phone(b, 390, 844)
  await ctx.addInitScript(() => localStorage.setItem('harmony.prefs.v1', JSON.stringify({ stack: true })))
  const p = await ctx.newPage()
  await open(p, '/g/mJCikTBL', '[data-stack-row]')
  ok((await p.locator('[data-fold] [data-fold-axis] span').count()) === 12, 'stack: one octave on a phone')
  await p.screenshot({ path: OUT + 'hotel-california-stack.png' })
  await ctx.close()
}

console.log('768×1024')
{
  const ctx = await b.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, storageState: STATE })
  const p = await ctx.newPage()
  await open(p, '/g/mJCikTBL', '[data-chord-card]')
  ok((await p.locator('[data-mv-panel]').count()) === 0, 'no right panel')
  ok((await p.locator('[data-mv-caption]').count()) === 1, 'the chord caption on a line above the piano')
  const piano = await p.locator('[data-mv-piano]').boundingBox()
  const col = await p.locator('[data-mv-left]').boundingBox()
  ok(!!piano && !!col && piano.width <= col.width - 60 && piano.width >= col.width - 64 - 24, `the piano fills the column (${Math.round(piano?.width ?? 0)} of ${Math.round(col?.width ?? 0)})`)
  ok((await p.locator('[data-context-strip]').count()) === 1 && (await p.locator('[data-play-bar]').count()) === 0, 'the desktop strip, no phone bar')
  ok(await noSideways(p), 'no sideways scroll')
  await p.locator('[data-chord-card="2"]').click()
  await p.waitForSelector('[data-chord-sheet]')
  ok(true, 'a chip opens the sheet')
  await p.screenshot({ path: OUT + 'tablet-768-sheet.png' })
  await ctx.close()
}

await b.close()
console.log(failures ? `${failures} FAILED` : 'all passed')
process.exit(failures ? 1 : 0)
