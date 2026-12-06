// @vitest-environment node
/**
 * Phase 86 Block 2: the benchmark adapters now carry the annotators' form
 * (section names and indices) to the engine input. That is plumbing only —
 * this proves it: with the rules that read the form switched off (Block 5's
 * half cadence, Block 6's repeated opener), every sampled song gets the same key, confidence and
 * candidate scores with and without the form. Skipped where the corpora are not
 * fetched (CI), like every other corpus-backed measurement.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TUNING, detectKeys } from '../src/lib/key'
import { benchOccurrences } from './keybench'
import { loadTuning } from './split'

const fetched = existsSync(join(import.meta.dirname, 'corpora', 'rs200-json')) && existsSync(join(import.meta.dirname, 'corpora', 'billboard'))

describe.skipIf(!fetched)('bench adapters carry the form without changing a key', () => {
  const songs = fetched ? loadTuning() : []

  it('most songs arrive with their sections', () => {
    const withForm = songs.filter((s) => s.sectionNames && s.sectionNames.length > 1)
    expect(withForm.length).toBeGreaterThan(songs.length / 2)
    for (const s of withForm.slice(0, 50))
      for (const e of s.events) expect(e.section).toBeGreaterThanOrEqual(0)
  })

  it('key results are identical with and without the form, form rules off (every fourth tuning song)', () => {
    const saved = { ...TUNING }
    TUNING.halfCadence = 0
    TUNING.openerRepeat = 0
    TUNING.sharpFour = 0
    let compared = 0
    for (const song of songs.filter((_, i) => i % 4 === 0)) {
      const withForm = benchOccurrences(song)
      if (withForm.length < 4) continue
      // The first-chord rule reads the form (6b, phase 88) with no switch:
      // compare only songs where its choice is the song's first chord anyway.
      const starts = withForm.filter((o, i) => !i || o.formSection !== withForm[i - 1].formSection)
      const root = (o: { symbol: string }) => o.symbol.match(/^[A-G][b#]?/)?.[0]
      const count = (o: { symbol: string }) => starts.filter((x) => root(x) === root(o)).length
      const opener = withForm.find((o, i) => (!i || o.formSection !== withForm[i - 1].formSection) && /verse|chorus|refrain/i.test(o.sectionName))
      if ((opener && root(opener) !== root(withForm[0])) || starts.some((o) => count(o) > count(withForm[0]))) continue
      const flat = benchOccurrences({ ...song, sectionNames: undefined, events: song.events.map(({ section: _s, ...e }) => e) })
      const a = detectKeys(withForm)
      const b = detectKeys(flat)
      expect(a.home).toEqual(b.home)
      expect(a.homeConfidence).toBe(b.homeConfidence)
      expect(a.global.all.map((c) => c.score)).toEqual(b.global.all.map((c) => c.score))
      compared++
    }
    Object.assign(TUNING, saved)
    expect(compared).toBeGreaterThan(100)
  }, 120_000)
})
