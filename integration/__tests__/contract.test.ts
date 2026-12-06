import { describe, expect, it } from 'vitest'
import { analyseChart, chordsText, inspectOccurrence } from '../analyse.ts'
import { AnalysisResult, InspectionResult, PublishedAnalysisResult, PublishedInspectionResult, type Fact, type ToolError } from '../public-schema.ts'
import { CHARTS, calibCharts } from './charts.ts'

/**
 * The contract of schema 1.0 as an assistant relies on it (integration/CONTRACT.md):
 * the manual-key rule, places in statements, one set of facts across summary,
 * full detail and inspection, and results that satisfy the advertised schemas.
 */

const ok = <T>(r: { ok: true; value: T } | { ok: false; error: ToolError }): T => {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`)
  return r.value
}
const ALL = { ...CHARTS, ...calibCharts() }

describe('a manual key (D519)', () => {
  const key = { tonic: 'F', mode: 'lydian' }
  const r = ok(analyseChart({ chart: CHARTS.modulating, key_override: key, detail: 'full' }))
  const verse = r.sections.filter((s) => s.label === 'Verse')
  const bridge = r.sections.find((s) => s.label === 'Bridge')!

  it('is the home, labelled assumed, with its scope stated and no detected doubt or alternative', () => {
    expect(r.home).toMatchObject({ source: 'user_override', certainty: 'assumed', selection: 'user_override', override_scope: 'home_and_sections_without_own_key', doubts: [], alternatives: [] })
    expect(r.home.selected!.name).toBe('F Lydian')
    expect(r.input.key_override).toEqual(r.home.selected)
    expect(r.limitations.find((l) => l.code === 'ASSUMED_KEY')?.text).toMatch(/keep that key/)
  })

  it('keeps the detector’s own reading apart, never as evidence for the assumed key', () => {
    expect(r.home.detected_reading!.centre.name).toBe('F major (Ionian)')
    expect(r.home.supporting_fact_ids).toEqual([])
  })

  it('applies to every section without a key of its own', () => {
    for (const s of verse) expect([s.centre!.name, s.centre_relation, s.centre_basis]).toEqual(['F Lydian', 'home', 'assumed_key'])
    // F Bb C F read in F Lydian: Bb is borrowed (Lydian's fourth is B), as the app reads it (App.test).
    const v = r.occurrences!.filter((o) => o.address.section_index === 0)
    expect(v.map((o) => [o.symbol, o.read_in.name, o.is_diatonic])).toEqual(
      ['F', 'Bb', 'C', 'F', 'F', 'Bb', 'C', 'F'].map((sym) => [sym, 'F Lydian', sym !== 'Bb']),
    )
  })

  it('leaves a section the detector hears in another key in that key', () => {
    expect([bridge.centre!.name, bridge.centre_relation, bridge.centre_basis]).toEqual(['A major (Ionian)', 'own_centre', 'own_evidence'])
    expect(r.occurrences!.find((o) => o.address.section_index === bridge.index)!.numeral).toBe('I')
    const f = r.facts.find((x) => x.type === 'section_centre' && x.section_index === bridge.index)!
    expect(f.statement).toBe('Bridge (section 2) reads in A major (Ionian), not the assumed key.')
  })

  it('is read the same way by inspection', () => {
    const i = ok(inspectOccurrence({ chart: CHARTS.modulating, key_override: key, section_index: bridge.index, chord_index_in_section: 0 }))
    expect([i.role.read_in.name, i.role.read_in_basis, i.role.numeral, i.home.certainty]).toEqual(['A major (Ionian)', 'own_centre', 'I', 'assumed'])
    const v = ok(inspectOccurrence({ chart: CHARTS.modulating, key_override: key, section_index: 0, chord_index_in_section: 1 }))
    expect([v.role.read_in.name, v.role.read_in_basis, v.role.is_diatonic]).toEqual(['F Lydian', 'assumed_key', false])
    expect(v.role.numeral).toBe(r.occurrences![1].numeral)
  })

  it('is the detected home when it names the detected key, still labelled assumed', () => {
    const same = ok(analyseChart({ chart: CHARTS.modulating, key_override: { tonic: 'F', mode: 'major' } }))
    expect(same.home).toMatchObject({ certainty: 'assumed', source: 'user_override' })
    expect(same.sections.find((s) => s.label === 'Bridge')!.centre_relation).toBe('own_centre')
  })
})

describe('places in statements', () => {
  it('counts chords from 1 and joins runs', () => {
    expect(chordsText([3])).toBe('chord 4')
    expect(chordsText([2, 3])).toBe('chords 3–4')
    expect(chordsText([1, 7, 9, 10, 11])).toBe('chords 2, 8 and 10–12')
  })

  it('every chord-level statement leads with places that are exactly its addresses, plus one', () => {
    for (const chart of Object.values(ALL)) {
      const r = ok(analyseChart({ chart }))
      for (const f of r.facts.filter((x) => x.where.length)) {
        const named = [...f.statement.matchAll(/(?:^|; )([^;:]+?) \(section (\d+)\), chords? ([\d–, and]+?)(?=[;:])/g)]
        expect(named.length, f.statement).toBe(Math.min(f.where.length, 3))
        named.forEach((m, k) => {
          const w = f.where[k]
          expect(Number(m[2])).toBe(w.section_index + 1)
          expect(m[1]).toBe(r.sections[w.section_index].label)
          expect(chordsText(f.type === 'cadence' ? w.chord_indices.flatMap((c) => [c - 1, c]) : w.chord_indices).replace(/^chords? /, '')).toBe(m[3])
        })
        if (f.where.length > 3) expect(f.statement).toMatch(new RegExp(`and ${f.where.length - 3} more places?`))
      }
    }
  })

  it('places the original case’s cadence in the chorus, not the verse where D → Em also occurs', () => {
    // The chart of the Claude run of 2026-10-05 (bench/reports/integration-i1/README.md).
    const original = `[Verse]\nG    D    Em   C\nG    D    C    C\n[Chorus]\nC    G    D    Em\nC    G    D    D\n[Verse]\nG    D    Em   C\nG    D    C    C`
    const r = ok(analyseChart({ chart: original }))
    const cad = r.facts.filter((f) => f.type === 'cadence' && f.statement.includes('D → Em'))
    expect(cad.map((f) => f.statement)).toEqual(['Chorus (section 2), chords 3–4: D → Em (V–vi) ends a phrase with a deceptive cadence in G major (Ionian).'])
  })
})

describe('summary, full detail and inspection state the same facts', () => {
  it.each(Object.keys(ALL))('%s', (name) => {
    const chart = ALL[name]
    const summary = ok(analyseChart({ chart }, { engineVersion: 'v' }))
    const byId = new Map(summary.facts.map((f) => [f.id, f]))
    let offset: number | null = 0
    while (offset !== null) {
      const page: AnalysisResult = ok(analyseChart({ chart, detail: 'full', occurrence_offset: offset }, { engineVersion: 'v' }))
      expect({ ...page, request_id: '', occurrences: undefined, detail_window: undefined }).toEqual({ ...summary, request_id: '', occurrences: undefined, detail_window: undefined })
      for (const o of page.occurrences!) {
        const i = ok(inspectOccurrence({ chart, ...o.address }, { engineVersion: 'v' }))
        // The same facts, verbatim, by the same ids.
        for (const f of i.facts) expect(f).toEqual(byId.get(f.id))
        const chordFacts = i.facts.filter((f) => f.type !== 'section_centre').map((f) => f.id)
        expect([...chordFacts].sort()).toEqual([...o.fact_ids].sort())
        expect([i.role.numeral, i.role.read_in, i.context.cadence_here]).toEqual([o.numeral, o.read_in, o.cadence])
      }
      offset = page.detail_window.next_offset
    }
  })
})

describe('the advertised schemas', () => {
  it('every result satisfies both the full and the advertised schema', () => {
    for (const chart of Object.values(ALL)) {
      for (const detail of ['summary', 'full'] as const) {
        const r = ok(analyseChart({ chart, detail }))
        expect(AnalysisResult.safeParse(r).success).toBe(true)
        expect(PublishedAnalysisResult.safeParse(r).success).toBe(true)
      }
      const first = ok(analyseChart({ chart, detail: 'full' })).occurrences![0]
      const i = ok(inspectOccurrence({ chart, ...first.address }))
      expect(InspectionResult.safeParse(i).success).toBe(true)
      expect(PublishedInspectionResult.safeParse(i).success).toBe(true)
    }
  })

  it('keeps the uncertainty vocabulary typed in what is advertised', () => {
    const shape = PublishedAnalysisResult.shape.home.shape
    expect(shape.certainty.options).toEqual(['tentative', 'assumed', 'insufficient'])
    expect(shape.doubts.element.shape.code.unwrap().options).toEqual(['CHOSEN_BY_RULE', 'CLOSE_ALTERNATIVE'])
  })

  it('refuses a result that breaks the full contract even when the advertised one allows it', () => {
    const r = ok(analyseChart({ chart: CHARTS.blues }))
    const broken = { ...r, home: { ...r.home, certainty: 'tentative', confidence: 0.62 }, facts: [{ ...(r.facts[0] as Fact), basis: 'probability' }] }
    expect(PublishedAnalysisResult.safeParse({ ...r, home: { ...r.home, confidence: 0.62 } }).success).toBe(true)
    expect(AnalysisResult.safeParse(broken).success).toBe(false)
  })
})
