import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../../src/App'
import { encodeShare } from '../../src/lib/share'
import type { ModeName } from '../../src/lib/types.ts'
import { analyseChart } from '../analyse.ts'
import type { Fact, Occurrence } from '../public-schema.ts'
import { CHARTS } from './charts.ts'

/**
 * Parity with the app as a person sees it: the real <App/>, opened the way
 * a handoff from an assistant would open it — a share link carrying the
 * chart and any assumed key — and read off the screen. The key on the pill
 * and every chord card's numeral must be the facade's.
 */

const MODE_LABEL: Record<ModeName, string> = { ionian: 'Ionian', dorian: 'Dorian', phrygian: 'Phrygian', lydian: 'Lydian', mixolydian: 'Mixolydian', aeolian: 'Aeolian', locrian: 'Locrian' }

const label = (c: { tonic: string; mode: ModeName }) => `${c.tonic} ${MODE_LABEL[c.mode]}`

function facade(chart: string, key_override?: { tonic: string; mode: ModeName }) {
  const out: Occurrence[] = []
  const facts = new Map<string, Fact>()
  let offset: number | null = 0
  let home = ''
  while (offset !== null) {
    const r = analyseChart({ chart, key_override, detail: 'full', occurrence_offset: offset })
    if (!r.ok) throw new Error(r.error.message)
    home = label(r.value.home.selected!)
    out.push(...r.value.occurrences!)
    for (const x of r.value.facts) facts.set(x.id, x)
    offset = r.value.detail_window.next_offset
  }
  return { home, occurrences: out, facts }
}

async function openInApp(chart: string, centre?: { tonic: string; mode: ModeName }) {
  const fragment = await encodeShare({ sheet: chart, ...(centre ? { centre } : {}) })
  window.location.hash = `#s=${fragment}`
  render(<App />)
  const pill = await screen.findByRole('button', { name: /^song key/i }, { timeout: 30_000 })
  await waitFor(() => expect(document.querySelectorAll('[data-chord-card]').length).toBeGreaterThan(0), { timeout: 30_000 })
  const cards = [...document.querySelectorAll<HTMLElement>('[data-chord-card]')]
    .map((el) => ({ index: Number(el.dataset.chordCard), symbol: el.dataset.symbol!, title: el.getAttribute('title') ?? '' }))
    .sort((a, b) => a.index - b.index)
  return { pill: pill.textContent ?? '', cards }
}

const CASES: [string, string, { tonic: string; mode: ModeName } | undefined][] = [
  ['repeats', CHARTS.repeats, undefined],
  ['relative', CHARTS.relative, undefined],
  ['borrowed', CHARTS.borrowed, undefined],
  ['extensions', CHARTS.extensions, undefined],
  ['modulating, F Lydian assumed', CHARTS.modulating, { tonic: 'F', mode: 'lydian' }],
  ['relative, C Ionian assumed', CHARTS.relative, { tonic: 'C', mode: 'ionian' }],
]

describe('the facade and the rendered app agree', () => {
  let had = ''
  beforeEach(() => {
    localStorage.clear()
    had = window.location.hash
  })
  afterEach(() => {
    cleanup()
    window.location.hash = had
  })

  it.each(CASES)('%s', async (_, chart, centre) => {
    const f = facade(chart, centre)
    const app = await openInApp(chart, centre)
    expect(app.pill).toContain(f.home)
    expect(app.cards.map((c) => c.index)).toEqual(f.occurrences.map((o) => o.ordinal))
    app.cards.forEach((c, i) => {
      const o = f.occurrences[i]
      expect(c.symbol).toBe(o.symbol)
      // "<symbol> — <numeral> — <relationship>", or, inside a passage the app marks in two keys,
      // "<symbol> — in two keys here: <key> / <key>": the facade's first ambiguous_span for that chord.
      const span = o.fact_ids.map((id) => f.facts.get(id)).find((x) => x?.type === 'ambiguous_span')
      if (span && span.type === 'ambiguous_span') expect(c.title).toBe(`${c.symbol} — in two keys here: ${span.readings.map(label).join(' / ')}`)
      else expect(c.title.split(' — ')[1], `${c.symbol} at ${i}`).toBe(o.numeral)
    })
  })
})
