#!/usr/bin/env node
/**
 * Phase 82 in a real browser against a deployed Worker, and the screenshots
 * the plan asks for (docs/plans/screens/readings/): desk and phone widths —
 * the app has one theme (color-scheme: dark), so "both themes" is both
 * widths. BASE=https://distonic-staging.<sub>.workers.dev node e2e/phase82-screens.mjs
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE
const OUT = process.env.OUT ?? new URL('../../docs/plans/screens/readings/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const SONGS = {
  'starts-vs-ends': '[Verse]\nAm  Dm  E7  Am\nAm  Dm  E7  Am\n[Chorus]\nAm  Dm  E7  Am\nAm  Dm  E7  Am\n[Outro]\nC   F   G   C\nC   F   G   C\nC   F   G   C\nC   F   G   C',
  'fourth-away': '[Verse]\nD   C   G   G\nD   C   G   G\n[Chorus]\nC   D   G   G\nC   D   G   G\n[Verse]\nD   C   G   G\nD   C   G   G',
  'two-modes': '[Verse]\nEm  A   Em  A\nEm  C   D   Em\n[Chorus]\nEm  A   C   Em\nEm  C   A   Em\n[Bridge]\nC   A   Em  Em',
  'mixolydian': '[Verse]\nG   F   C   G\nG   F   D   G\n[Chorus]\nC   F   G   G\nD   F   G   G',
  'plain': '[Verse]\nC   Am  F   G\nC   Am  Dm  C\n[Chorus]\nF   G   Em  Am\nDm  G   C   C',
}
let failures = 0
const ok = (c, what) => {
  console.log(`  ${c ? 'ok  ' : 'FAIL'} ${what}`)
  if (!c) failures++
}
const browser = await chromium.launch()
for (const [label, viewport] of [['desk', { width: 1280, height: 860 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport })).newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE + '/')
  await page.waitForSelector('[data-song-bar]')
  ok(await page.locator('[data-home-band]').isVisible(), `${label}: the home band is on the front page`)
  ok(await page.getByRole('button', { name: 'Paste a chord sheet' }).isVisible(), `${label}: Paste is the primary action`)
  await page.waitForSelector('[data-gallery-strip]', { timeout: 10_000 }).catch(() => {})
  ok(await page.locator('[data-gallery-strip]').isVisible(), `${label}: the gallery strip loaded`)
  ok(await page.getByText('Chord map').first().isVisible(), `${label}: the visual is named`)
  for (const name of ['New song', 'Save', 'Share']) ok(await page.locator('[data-song-bar]').getByRole('button', { name, exact: true }).isVisible(), `${label}: ${name} has its label`)
  await page.screenshot({ path: `${OUT}home-${label}.png` })
  for (const [song, sheet] of Object.entries(SONGS)) {
    await page.locator('[data-new-song]').click()
    await page.getByLabel(/paste your chords/i).fill(sheet)
    await page.getByRole('button', { name: /^analyse$/i }).click()
    await page.waitForSelector('[data-chord-card]')
    const popover = page.getByRole('button', { name: /about this key/i })
    if (await popover.isVisible()) await popover.hover()
    await page.waitForTimeout(250)
    const line = page.locator('[data-reading]')
    const has = (await line.count()) > 0
    console.log(`  ${label} ${song}: ${has ? `reading "${(await line.first().textContent())?.trim()}"` : 'no reading'}`)
    await page.screenshot({ path: `${OUT}${song}-${label}.png` })
  }
  // Save dialog opens from the keyboard.
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s')
  ok(await page.getByRole('dialog', { name: 'Save this song' }).isVisible(), `${label}: Cmd/Ctrl+S opens Save`)
  await page.getByRole('dialog', { name: 'Save this song' }).getByRole('combobox', { name: 'Title' }).fill('Hotel Cal')
  await page.waitForTimeout(600)
  const options = await page.getByRole('option').count()
  ok(options > 0, `${label}: suggestions appear while typing a title (${options})`)
  await page.screenshot({ path: `${OUT}save-dialog-${label}.png` })
  ok(errors.length === 0, `${label}: no page errors${errors.length ? ` (${errors.join('; ')})` : ''}`)
}
await browser.close()
console.log(failures ? `\n${failures} failed` : '\nall passed')
process.exit(failures ? 1 : 0)
