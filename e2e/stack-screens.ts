/**
 * Phase 89 QA: the stack view on real songs, in a browser, with its checks.
 *
 *   VITE_FLAGS=<flags>,stack_view npx vite build --outDir dist-stack
 *   npx vite preview --outDir dist-stack --port 4190 &
 *   FIXTURES=songs.json BASE=http://127.0.0.1:4190 npx tsx e2e/stack-screens.ts
 *
 * FIXTURES is a JSON array of {id,title,chords,key} (gallery rows; `make
 * demo-fixture` shape). Opens each as a share link — the gallery's key as the
 * centre, as a gallery page does — with the stack view chosen, checks the
 * rules, compares every label with the chord map's numeral, and saves PNGs.
 */
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { encodeShare } from '../src/lib/share'

const BASE = process.env.BASE ?? 'http://127.0.0.1:4190'
const OUT = process.env.OUT ?? new URL('../../docs/plans/screens/stack-view/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

type Song = { id: string; title: string; chords: string; key: string | null }
const songs: Song[] = [
  ...(JSON.parse(readFileSync(process.env.FIXTURES!, 'utf8')) as Song[]),
  // Slash chords and sevenths the gallery does not carry: chords only, written for this check.
  { id: 'slash-reference', title: 'C G/B Am Fm', chords: '[Verse]\nC   G/B   Am   Fm\nC   G/B   Am   Fm', key: 'C ionian' },
  { id: 'slash-descending', title: 'D A/C# Bm D/A G', chords: '[Verse]\nD   A/C#   Bm   D/A\nG   D/F#   Em7   A7', key: null },
  { id: 'slash-cliche', title: 'Am Am/G Am/F# F', chords: '[Verse]\nAm   Am/G   Am/F#   F\nAm   Am/G   Am/F#   E7', key: null },
  { id: 'sevenths', title: 'ii–V–I with sevenths', chords: '[Verse]\nDm7   G7   Cmaj7   A7\nDm7   G7   Cmaj7   Cmaj7', key: 'C ionian' },
]

let failures = 0
const ok = (c: boolean, what: string) => {
  if (!c) {
    failures++
    console.log(`  FAIL ${what}`)
  }
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 2600 } })
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('harmony.prefs.v1', JSON.stringify({ stack: true, sheet: false }))
  } catch {
    /* ignore */
  }
})
const errors: string[] = []

for (const s of songs) {
  // A fresh page per song: a hash-only navigation does not reload, and the app opens a share link on load.
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  const [tonic, mode] = (s.key ?? '').split(' ')
  const code = await encodeShare({ sheet: s.chords, title: s.title, ...(s.key ? { centre: { tonic, mode: mode as never } } : {}) })
  await page.goto(`${BASE}/#s=${code}`)
  await page.waitForSelector('[data-stack-row]', { timeout: 20_000 })
  const CHORD = /^[A-G][#b]?(m|maj|min|dim|aug|sus|add|\d|\/|$)/
  const firstChord = s.chords.split(/\s+/).find((w) => CHORD.test(w))!
  const shownFirst = (await page.locator('[data-stack-row]').first().getAttribute('aria-label')) ?? ''
  ok(shownFirst.replace('♭', 'b').replace('♯', '#') === firstChord, `${s.title}: the stack shows this song (first row ${shownFirst}, sheet ${firstChord})`)
  const facts = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-stack-row]')]
    return rows.map((r) => {
      const notes = [...r.querySelectorAll('[data-note]')].map((n) => ({ midi: Number(n.getAttribute('data-note')), x: Number(n.getAttribute('x')), w: Number(n.getAttribute('width')), marker: n.getAttribute('data-marker') }))
      const ghosts = [...r.querySelectorAll('[data-expected="foreign"]')].map((n) => Number(n.getAttribute('x')))
      const second = r.querySelectorAll('text')[1]?.textContent ?? ''
      return { index: Number(r.getAttribute('data-stack-row')), notes, ghosts, roman: second.split(' · ')[0] }
    })
  })
  const dots = await page.locator('[data-stack-section]').first().locator('[data-in-key]').count()
  for (const r of facts) {
    const ms = r.notes.map((n) => n.midi)
    ok(ms.every((m, i) => i === 0 || m > ms[i - 1]), `${s.title} row ${r.index}: no voice crossing (${ms})`)
    ok(ms.every((m) => m >= 52 && m <= 81), `${s.title} row ${r.index}: inside the window (${ms})`)
    for (const n of r.notes.filter((n) => n.marker === 'foreign'))
      ok(r.ghosts.some((g) => Math.abs(g - n.x) === n.w + 2), `${s.title} row ${r.index}: foreign ${n.midi} has a dashed neighbour`)
  }
  await page.locator('[data-stack-view]').screenshot({ path: `${OUT}${s.id}.png` })
  // Labels against the chord map: switch the display, read the cards, switch back.
  await page.getByRole('radio', { name: 'Map' }).first().click()
  await page.waitForSelector('[data-chord-card]')
  for (const r of facts) {
    const card = (await page.locator(`[data-chord-card="${r.index}"]`).first().textContent()) ?? ''
    ok(card.includes(r.roman), `${s.title} row ${r.index}: label ${r.roman} matches the map (${card.trim()})`)
  }
  await page.getByRole('radio', { name: 'Stack' }).first().click()
  const foreign = facts.filter((r) => r.notes.some((n) => n.marker === 'foreign')).length
  const pill = (await page.locator('[data-stack-section] [data-key-pill]').first().textContent()) ?? ''
  console.log(`${s.title.padEnd(26)} rows ${String(facts.length).padStart(3)}  foreign rows ${String(foreign).padStart(3)}  key dots ${dots}  ${pill}`)
  await page.close()
}
ok(errors.length === 0, `no page errors (${errors.join('; ')})`)
await browser.close()
console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed')
process.exit(failures ? 1 : 0)
