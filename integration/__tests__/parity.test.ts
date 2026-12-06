import { describe, expect, it } from 'vitest'
import { buildPayload } from '../../liner/payload.ts'
import { analyseSong } from '../../src/lib/analysis.ts'
import { centreForSection, detectKeys, type SongKeys } from '../../src/lib/key.ts'
import { analyseSheet } from '../../src/lib/learn/analyse.ts'
import { flattenChords, parseSong } from '../../src/lib/parser.ts'
import { markPivots } from '../../src/lib/pivot.ts'
import { existingAlt } from '../../src/lib/readings.ts'
import { songFacts } from '../../src/lib/summary.ts'
import { homeReading } from '../home-reading.ts'
import type { ModeName, TonalCentre } from '../../src/lib/types.ts'
import { analyseChart } from '../analyse.ts'
import type { AnalysisResult, Occurrence, ToolError } from '../public-schema.ts'
import { CHARTS, OVERRIDES, calibCharts } from './charts.ts'

/**
 * Semantic parity (integration plan §12): the facade says what the app
 * says. The app's composition is written out again below from App.tsx —
 * deliberately not imported from the facade — and every musical value the
 * facade returns is compared with it: home, section centres, each chord's
 * centre, numeral, function, relationship, tones, outside notes, borrowing,
 * target and pivot; the alternative reading (D497) and the "chosen by a
 * rule" hedge (D496). Only operational ids are ignored.
 */

const ok = <T>(r: { ok: true; value: T } | { ok: false; error: ToolError }): T => {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`)
  return r.value
}

/** App.tsx: `detected`, `keys` (R06: a user's key is home; a real modulation keeps its centre), `sectionCentre`, `chords`. */
function appReading(chart: string, override: TonalCentre | null) {
  const song = parseSong(chart)
  const occurrences = flattenChords(song)
  const detected = detectKeys(occurrences)
  const keys: SongKeys = override ? { ...detected, home: override, sections: detected.sections.map((s) => (s.isModulation ? s : { ...s, centre: override })) } : detected
  const chords = markPivots(analyseSong(occurrences, (o) => centreForSection(keys, o.sectionIndex)))
  return { song, detected, keys, chords }
}

/** Every occurrence, paging through the detail windows. */
function allOccurrences(chart: string, key_override?: { tonic: string; mode: string }): { result: AnalysisResult; occurrences: Occurrence[] } {
  const first = ok(analyseChart({ chart, key_override, detail: 'full' }))
  const occurrences = [...first.occurrences!]
  let next = first.detail_window.next_offset
  while (next !== null) {
    const page = ok(analyseChart({ chart, key_override, detail: 'full', occurrence_offset: next }))
    occurrences.push(...page.occurrences!)
    next = page.detail_window.next_offset
  }
  return { result: first, occurrences }
}

const ck = (c: { tonic: string; mode: string }) => `${c.tonic} ${c.mode}`
const MODE: Record<string, ModeName> = { major: 'ionian', minor: 'aeolian' }

const CASES: [string, string, { tonic: string; mode: string } | undefined][] = [
  ...Object.entries({ ...CHARTS, ...calibCharts() }).map(([n, c]) => [n, c, undefined] as [string, string, undefined]),
  ...OVERRIDES.map(([n, k]) => [`${n} in ${k.tonic} ${k.mode}`, CHARTS[n], k] as [string, string, { tonic: string; mode: string }]),
]

describe('the facade reads a chart exactly as the app does', () => {
  it.each(CASES)('%s', (_, chart, key) => {
    const override = key ? { tonic: key.tonic, mode: MODE[key.mode] ?? (key.mode as ModeName) } : null
    const app = appReading(chart, override)
    const { result, occurrences } = allOccurrences(chart, key)

    // Home: the app's, and how it was chosen.
    expect(ck(result.home.selected!)).toBe(ck(app.keys.home))
    expect(result.home.source).toBe(override ? 'user_override' : 'detected')
    // Main's engine carries no homeDiagnostics (D529); the facade reconstructs them, and the raw
    // winner is checked against the engine directly.
    const diag = homeReading(app.detected)
    expect(diag.differsFromRawWinner).toBe(app.detected.home.tonic !== app.detected.global.winner.tonic || app.detected.home.mode !== app.detected.global.winner.mode)
    if (!override) {
      expect(result.home.selection).toBe({ global: 'whole_chart_scorer', 'section-vote': 'section_vote', 'opening-fallback': 'opening_chord' }[diag.selection])
      // KeyOverride's "Low · Chosen from…" row (D496) ⇔ the CHOSEN_BY_RULE doubt.
      expect(result.home.doubts.some((d) => d.code === 'CHOSEN_BY_RULE')).toBe(diag.differsFromRawWinner)
      // "Possible alternative reading" (D497): the overview's sentence and the bench's helper, both.
      const home = songFacts(app.chords, app.keys, []).find((f) => f.kind === 'home')
      const alt = home && home.kind === 'home' ? home.alt : null
      expect(result.home.alternatives.map((a) => ck(a.centre))).toEqual(alt ? [ck(alt)] : [])
      expect(alt ? ck(alt) : null).toBe(existingAlt(app.keys) ? ck(existingAlt(app.keys)!) : null)
      expect(result.home.doubts.some((d) => d.code === 'CLOSE_ALTERNATIVE')).toBe(alt !== null)
    } else {
      // A person's key: no alternative, the detector's reading kept apart (KeyOverride, phase 94).
      expect(result.home.alternatives).toEqual([])
      expect(result.home.certainty).toBe('assumed')
      expect(ck(result.home.detected_reading!.centre)).toBe(ck(diag.final))
    }

    // Sections: the centre each is read in, and whether it moves away.
    expect(result.sections).toHaveLength(app.song.sections.length)
    for (const s of result.sections) {
      const sk = app.keys.sections.find((x) => x.sectionIndex === s.index)
      if (!sk) {
        expect(s.chord_count).toBe(0)
        continue
      }
      expect(ck(s.centre!)).toBe(ck(centreForSection(app.keys, s.index)))
      expect(s.centre_relation === 'own_centre').toBe(sk.isModulation)
    }

    // Every chord.
    expect(occurrences).toHaveLength(app.chords.length)
    occurrences.forEach((o, i) => {
      const c = app.chords[i]
      expect(o.ordinal).toBe(i)
      expect(o.address.section_index).toBe(c.occurrence.sectionIndex)
      expect([o.symbol, ck(o.read_in), o.numeral, o.function, o.relationship, o.is_diatonic, o.quality_stated, o.target]).toEqual([
        c.symbol,
        ck(c.centre),
        c.romanNumeral,
        c.function,
        c.relationship,
        c.isDiatonic,
        c.qualityCertain,
        c.target,
      ])
      expect([o.tones, o.outside_notes, o.borrowed_from]).toEqual([c.notes, c.nonKeyNotes ?? [], c.borrowedFrom ?? []])
    })
    // Pivots: one fact per hinge chord the app marks.
    const pivots = result.facts.filter((f) => f.type === 'pivot').flatMap((f) => f.where.flatMap((w) => w.chord_indices.map((ci) => `${w.section_index}:${ci}`)))
    const marked = app.chords.flatMap((c, i) => (c.pivot && !c.pivot.direct ? [`${occurrences[i].address.section_index}:${occurrences[i].address.chord_index_in_section}`] : []))
    expect(pivots).toEqual(marked)
  })
})

describe('and agrees with the liner payload and /learn where they share a rule', () => {
  const plain = Object.entries({ ...CHARTS, ...calibCharts() })

  it.each(plain)('%s: sections, repeats, cadences and numerals equal the payload’s', (_, chart) => {
    const p = buildPayload({ title: 't', artist: null, chords: chart, key_override: null })
    const { result, occurrences } = allOccurrences(chart)
    const withChords = result.sections.filter((s) => s.chord_count > 0)
    expect(withChords.map((s) => [s.index, s.symbols, s.repeat_of_index])).toEqual(p.sections.map((s) => [s.index, s.chords.map((c) => c.symbol), s.repeatOf]))
    const payloadChords = p.sections.flatMap((s) => s.chords)
    expect(occurrences.map((o) => [o.numeral, o.cadence, o.line_in_section, o.address.chord_index_in_section + 1])).toEqual(payloadChords.map((c) => [c.numeral, c.cadence, c.line, c.nth]))
    expect(`${result.home.selected!.tonic} ${result.home.selected!.mode}`).toBe(`${p.keyDetail.tonic} ${p.keyDetail.mode}`)
  })

  it.each(plain)('%s: without a user key, /learn reads every chord the same', (_, chart) => {
    const { occurrences } = allOccurrences(chart)
    const learn = analyseSheet(chart)
    expect(occurrences.map((o) => `${o.symbol} ${o.numeral} ${o.relationship}`)).toEqual(learn.chords.map((c) => `${c.symbol} ${c.romanNumeral} ${c.relationship}`))
  })

  it('with a user key, follows the app (a real modulation keeps its centre), where /learn and the payload pin every chord to it', () => {
    // A recorded difference between existing paths, not a facade choice: App.tsx (R06) vs learn/analyse.ts and liner/payload.ts.
    const key = { tonic: 'F', mode: 'lydian' as const }
    const { result, occurrences } = allOccurrences(CHARTS.modulating, key)
    const bridge = result.sections.find((s) => s.label === 'Bridge')!
    expect(bridge.centre_relation).toBe('own_centre')
    expect(bridge.centre!.tonic).toBe('A')
    expect(occurrences.find((o) => o.address.section_index === bridge.index)!.numeral).toBe('I')
    const learn = analyseSheet(CHARTS.modulating, key)
    expect(learn.chords.find((c) => c.occurrence.sectionIndex === bridge.index)!.centre).toEqual(key)
    const p = buildPayload({ title: 't', artist: null, chords: CHARTS.modulating, key_override: 'F lydian' })
    expect(p.sectionKeys).toEqual([])
  })
})
