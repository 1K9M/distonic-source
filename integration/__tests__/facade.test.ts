import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { analyseChart, inspectOccurrence, MAX_RESULT_CHARS } from '../analyse.ts'
import { AnalyseInput, AnalysisResult, InspectInput, InspectionResult, LIMITS, ToolError } from '../public-schema.ts'
import { analysisText, inspectionText } from '../text.ts'
import { CHARTS, calibCharts } from './charts.ts'

/**
 * The public contract (integration plan §5): what is accepted, what is
 * refused and how, and what every answer promises — addresses that hold,
 * no number dressed as a probability, scope said every time.
 */

const ok = <T>(r: { ok: true; value: T } | { ok: false; error: ToolError }): T => {
  if (!r.ok) throw new Error(`expected a result, got ${r.error.code}: ${r.error.message}`)
  return r.value
}
const err = (r: { ok: boolean; error?: ToolError }) => {
  expect(r.ok).toBe(false)
  return ToolError.parse(r.error)
}

/** Every number anywhere in a value. */
function numbers(v: unknown, path = ''): [string, number][] {
  if (typeof v === 'number') return [[path, v]]
  if (Array.isArray(v)) return v.flatMap((x, i) => numbers(x, `${path}[${i}]`))
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => numbers(x, path ? `${path}.${k}` : k))
  return []
}

const ALL = { ...CHARTS, ...calibCharts() }

describe('input validation', () => {
  it('refuses wrong shapes, unknown fields and unsupported keys as INVALID_INPUT, naming the field', () => {
    for (const bad of [
      {},
      { chart: 42 },
      { chart: 'C G', extra: true },
      { chart: 'C G', detail: 'everything' },
      { chart: 'C G', key_override: { tonic: 'H', mode: 'major' } },
      { chart: 'C G', key_override: { tonic: 'c', mode: 'major' } },
      { chart: 'C G', key_override: { tonic: 'F♯', mode: 'major' } },
      { chart: 'C G', key_override: { tonic: 'C', mode: 'harmonic minor' } },
      { chart: 'C G', key_override: { tonic: 'C' } },
      { chart: 'C G', title: 'x'.repeat(LIMITS.titleChars + 1) },
      { chart: 'C G', detail: 'full', occurrence_offset: -1 },
      { chart: 'C G', detail: 'full', occurrence_offset: 1.5 },
    ]) {
      const e = err(analyseChart(bad))
      expect(e.code, JSON.stringify(bad)).toBe('INVALID_INPUT')
      expect(e.retry).toBe('correct_arguments')
    }
    expect(err(analyseChart({ chart: 'C G', key_override: { tonic: 'H', mode: 'major' } })).message).toMatch(/key_override\.tonic/)
  })

  it('normalises "major" and "minor" and returns the key it actually used', () => {
    const r = ok(analyseChart({ chart: CHARTS.relative, key_override: { tonic: 'A', mode: 'minor' } }))
    expect(r.input.key_override).toEqual({ tonic: 'A', mode: 'aeolian', name: 'A minor (Aeolian)' })
    expect(r.home.selected).toEqual(r.input.key_override)
  })

  it('refuses a chart over the byte limit as INPUT_TOO_LARGE, counting bytes not characters', () => {
    const chars = 'C G Am F\n'.repeat(Math.ceil(LIMITS.chartBytes / 9) + 1)
    expect(err(analyseChart({ chart: chars })).code).toBe('INPUT_TOO_LARGE')
    // Under the limit in characters, over it in UTF-8 bytes (é is two).
    const bytes = `C G\n${'é'.repeat(LIMITS.chartBytes / 2)}`
    expect(bytes.length).toBeLessThan(LIMITS.chartBytes)
    const e = err(analyseChart({ chart: bytes }))
    expect(e.code).toBe('INPUT_TOO_LARGE')
    expect(e.retry).toBe('shorten_chart')
  })

  it('refuses too many sections or chords as INPUT_TOO_LARGE before analysing, never truncating', () => {
    const sections = Array.from({ length: LIMITS.sections + 1 }, (_, i) => `[Verse ${i + 1}]\nC G`).join('\n')
    expect(err(analyseChart({ chart: sections })).details).toMatchObject({ sections: LIMITS.sections + 1 })
    const chords = Array.from({ length: LIMITS.occurrences / 4 + 1 }, () => 'C  G  Am  F').join('\n')
    expect(err(analyseChart({ chart: chords })).details).toMatchObject({ occurrences: LIMITS.occurrences + 4 })
    // At the limit is accepted.
    const at = Array.from({ length: LIMITS.occurrences / 4 }, () => 'C  G  Am  F').join('\n')
    expect(ok(analyseChart({ chart: at })).input_summary.parsed_chord_count).toBe(LIMITS.occurrences)
  })

  it('answers a title, words, or nothing with NO_READABLE_CHORDS, asking for the chords', () => {
    for (const chart of ['', '   \n  ', 'Lorem ipsum dolor sit amet by Consectetur', 'Lorem ipsum dolor\nsit amet consectetur\nadipiscing elit']) {
      const e = err(analyseChart({ chart, title: 'Lorem' }))
      expect(e.code).toBe('NO_READABLE_CHORDS')
      expect(e.retry).toBe('supply_chart')
      expect(e.message).toMatch(/does not look songs up/)
    }
  })

  it('takes the same validation for inspection, and refuses an address that is not in this chart', () => {
    expect(err(inspectOccurrence({ chart: 'C G', section_index: -1, chord_index_in_section: 0 })).code).toBe('INVALID_INPUT')
    expect(err(inspectOccurrence({ chart: 'C G', chord_index_in_section: 0 })).code).toBe('INVALID_INPUT')
    const past = err(inspectOccurrence({ chart: CHARTS.repeats, section_index: 4, chord_index_in_section: 0 }))
    expect(past.code).toBe('INVALID_OCCURRENCE')
    expect(past.details).toMatchObject({ section_count: 4 })
    const beyond = err(inspectOccurrence({ chart: CHARTS.repeats, section_index: 1, chord_index_in_section: 8 }))
    expect(beyond.code).toBe('INVALID_OCCURRENCE')
    expect(beyond.retry).toBe('reselect_occurrence')
    expect(beyond.details).toMatchObject({ chords_in_section: 8 })
  })

  it('publishes JSON Schema for both inputs', () => {
    const a = z.toJSONSchema(AnalyseInput, { io: 'input' }) as { required: string[]; additionalProperties: boolean; properties: Record<string, unknown> }
    expect(a.required).toEqual(['chart'])
    expect(a.additionalProperties).toBe(false)
    expect(Object.keys(a.properties)).toEqual(['chart', 'title', 'artist', 'key_override', 'detail', 'occurrence_offset'])
    const i = z.toJSONSchema(InspectInput, { io: 'input' }) as { required: string[] }
    expect(i.required.sort()).toEqual(['chart', 'chord_index_in_section', 'section_index'])
    expect(z.toJSONSchema(AnalysisResult)).toBeTruthy()
    expect(z.toJSONSchema(InspectionResult)).toBeTruthy()
  })
})

describe('every answer', () => {
  it.each(Object.keys(ALL))('%s: matches the published schema, in summary and in full', (name) => {
    for (const detail of ['summary', 'full'] as const) {
      const r = ok(analyseChart({ chart: ALL[name], detail }))
      expect(() => AnalysisResult.parse(r)).not.toThrow()
      expect(JSON.stringify(r).length).toBeLessThan(MAX_RESULT_CHARS)
      expect(r.scope).toEqual({ input_kind: 'chord_chart', melody_available: false, voicing_available: false, timing_available: false, lyrics_used: false })
      expect(r.limitations.map((l) => l.code)).toContain('CHART_ONLY')
    }
  })

  it.each(Object.keys(ALL))('%s: carries no fractional number, so nothing can be read as a probability', (name) => {
    const r = ok(analyseChart({ chart: ALL[name], detail: 'full' }))
    expect(numbers(r).filter(([, n]) => !Number.isInteger(n))).toEqual([])
    expect(JSON.stringify(r)).not.toMatch(/"(confidence|score|strength|probability|runnerUp)"/i)
  })

  it('is the same answer for the same chart, apart from the request id', () => {
    const a = ok(analyseChart({ chart: CHARTS.borrowed, detail: 'full' }, { engineVersion: 'e1' }))
    const b = ok(analyseChart({ chart: CHARTS.borrowed, detail: 'full' }, { engineVersion: 'e1' }))
    expect(a.request_id).not.toBe(b.request_id)
    expect({ ...a, request_id: '' }).toEqual({ ...b, request_id: '' })
    expect(a.engine_version).toBe('e1')
  })

  it('every fact id it cites exists, and every fact address is a real chord', () => {
    for (const chart of Object.values(ALL)) {
      const r = ok(analyseChart({ chart, detail: 'full' }))
      const ids = new Set(r.facts.map((f) => f.id))
      expect(ids.size).toBe(r.facts.length)
      const cited = [...r.home.supporting_fact_ids, ...r.sections.flatMap((s) => s.fact_ids), ...(r.occurrences ?? []).flatMap((o) => o.fact_ids)]
      for (const id of cited) expect(ids.has(id), id).toBe(true)
      for (const f of r.facts)
        for (const w of f.where) for (const c of w.chord_indices) expect(c).toBeLessThan(r.sections[w.section_index].chord_count)
    }
  })
})

describe('addresses', () => {
  it('a repeated section is its own section, and each repeat is addressed apart', () => {
    const r = ok(analyseChart({ chart: CHARTS.repeats, detail: 'full' }))
    expect(r.sections.map((s) => [s.index, s.label, s.label_occurrence, s.repeat_of_index])).toEqual([
      [0, 'Verse', 1, null],
      [1, 'Chorus', 1, null],
      [2, 'Verse', 2, 0],
      [3, 'Chorus', 2, 1],
    ])
    // The same symbol in both choruses: two occurrences, two addresses, one per section.
    const em = r.occurrences!.filter((o) => o.symbol === 'Em' && o.address.chord_index_in_section === 3 && [1, 3].includes(o.address.section_index))
    expect(em.map((o) => o.address.section_index)).toEqual([1, 3])
    const a = ok(inspectOccurrence({ chart: CHARTS.repeats, section_index: 1, chord_index_in_section: 3 }))
    const b = ok(inspectOccurrence({ chart: CHARTS.repeats, section_index: 3, chord_index_in_section: 3 }))
    expect([a.section.label_occurrence, b.section.label_occurrence]).toEqual([1, 2])
    expect(a.ordinal).not.toBe(b.ordinal)
  })

  it('agrees between analysis and inspection for every chord of every chart', () => {
    for (const chart of Object.values(CHARTS)) {
      const r = ok(analyseChart({ chart, detail: 'full' }))
      for (const o of r.occurrences!) {
        const i = ok(inspectOccurrence({ chart, ...o.address }))
        expect(InspectionResult.parse(i)).toBeTruthy()
        expect([i.ordinal, i.symbol, i.role.numeral, i.role.read_in, i.context.cadence_here, i.line_in_section]).toEqual([o.ordinal, o.symbol, o.numeral, o.read_in, o.cadence, o.line_in_section])
      }
    }
  })

  it('pages per-chord detail in windows, saying what is missing, never cutting silently', () => {
    const chart = Array.from({ length: 40 }, () => 'C  G  Am  F').join('\n') // 160 chords
    const first = ok(analyseChart({ chart, detail: 'full' }))
    expect(first.occurrences).toHaveLength(LIMITS.detailWindow)
    expect(first.detail_window).toEqual({ detail: 'full', from_ordinal: 0, to_ordinal: 32, total_occurrences: 160, complete: false, next_offset: 32 })
    const last = ok(analyseChart({ chart, detail: 'full', occurrence_offset: 144 }))
    expect(last.occurrences!.map((o) => o.ordinal)).toEqual(Array.from({ length: 16 }, (_, i) => 144 + i))
    expect(last.detail_window.next_offset).toBeNull()
    expect(err(analyseChart({ chart, detail: 'full', occurrence_offset: 160 })).code).toBe('INVALID_INPUT')
    const summary = ok(analyseChart({ chart }))
    expect(summary.occurrences).toBeUndefined()
    expect(summary.detail_window.complete).toBe(false)
    // Whole-chart context first: the window does not change any reading.
    expect(last.occurrences![0].numeral).toBe(first.occurrences![0].numeral)
  })
})

describe('the result budget', () => {
  // 512 chromatic chords, nearly all distinct: far more facts than any real chart (the corpus maximum is in bench/reports/integration-i2/).
  const roots = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
  const quals = ['', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'sus4', '9', 'm7b5', '6', 'add9', '13', '7#9']
  let seed = 7
  const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
  const chaos = Array.from({ length: 32 }, (_, i) => `[Section ${i + 1}]\n` + Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => roots[rnd(14)] + quals[rnd(14)]).join('  ')).join('\n')).join('\n')

  it('refuses a summary over budget with RESULT_TOO_LARGE, never a cut-down answer', () => {
    const e = err(analyseChart({ chart: chaos }))
    expect(e.code).toBe('RESULT_TOO_LARGE')
    expect(e.retry).toBe('shorten_chart')
    expect(ok(analyseChart({ chart: chaos }, { maxResultChars: 1e7 })).facts.length).toBeGreaterThan(100)
  })

  it('narrows a full window to fit, and says exactly which chords it holds', () => {
    const chart = Array.from({ length: 32 }, (_, i) => `[${i % 2 ? 'Chorus' : 'Verse'}]\nC  G  Am  F\nC  G  F  F\nAm  F  C  G\nF  G  C  C`).join('\n')
    const summary = JSON.stringify(ok(analyseChart({ chart }))).length
    const r = ok(analyseChart({ chart, detail: 'full' }, { maxResultChars: summary + 2000 }))
    const n = r.occurrences!.length
    expect(n).toBeGreaterThan(0)
    expect(n).toBeLessThan(LIMITS.detailWindow)
    expect(r.detail_window).toMatchObject({ from_ordinal: 0, to_ordinal: n, next_offset: n, complete: false })
    expect(err(analyseChart({ chart, detail: 'full' }, { maxResultChars: summary + 10 })).retry).toBe('use_summary')
  })
})

describe('what it says about the chart', () => {
  it('reports lines it could not read, and calls the result partial', () => {
    const r = ok(analyseChart({ chart: CHARTS.unreadable }))
    expect(r.status).toBe('partial')
    expect(r.input_summary.unread_line_numbers).toEqual([3])
    expect(r.limitations.map((l) => l.code)).toContain('UNREAD_LINES')
    expect(ok(analyseChart({ chart: CHARTS.repeats })).status).toBe('ok')
  })

  it('says ♯ and ♭ are not read, and how to write them', () => {
    const r = ok(analyseChart({ chart: CHARTS.unicode }))
    expect(r.limitations.find((l) => l.code === 'UNICODE_ACCIDENTALS')?.text).toMatch(/# and b/)
  })

  it('says words, N.C. and third-less chords are not analysed', () => {
    const codes = (c: string) => ok(analyseChart({ chart: c })).limitations.map((l) => l.code)
    expect(codes(CHARTS.nc)).toEqual(expect.arrayContaining(['LYRICS_IGNORED', 'NO_CHORD_MARKERS_SKIPPED']))
    expect(codes(CHARTS.power)).toContain('QUALITY_UNSTATED')
    expect(ok(analyseChart({ chart: CHARTS.power })).facts.filter((f) => f.type === 'quality_unstated').length).toBeGreaterThan(0)
    expect(codes(CHARTS.repeats)).toContain('LYRICS_IGNORED')
    expect(codes(CHARTS.blues)).not.toContain('LYRICS_IGNORED')
  })

  it('says a title is a label, never a lookup', () => {
    const r = ok(analyseChart({ chart: CHARTS.blues, title: 'Lorem', artist: 'Ipsum' }))
    expect(r.input).toMatchObject({ title: 'Lorem', artist: 'Ipsum' })
    expect(r.limitations.map((l) => l.code)).toContain('TITLE_NOT_USED')
  })

  it('separates the symbol, the reading and the theory when inspecting one chord', () => {
    const i = ok(inspectOccurrence({ chart: CHARTS.borrowed, section_index: 0, chord_index_in_section: 1 }))
    expect(i.symbol).toBe('E7')
    expect(i.symbol_facts.tones).toEqual(['E', 'G#', 'B', 'D'])
    expect(i.role.relationship).toBe('secondary-dominant')
    expect(i.role.resolves_to_target).toBe(true) // E7 → Am
    expect(i.voice_leading_options.note).toMatch(/not say how either chord was voiced or played/)
    expect(i.context.next?.symbol).toBe('Am')
  })
})

describe('text fallback', () => {
  it('stands alone, hedges a detected key, and never repeats the caller’s title', () => {
    for (const [name, chart] of Object.entries(ALL)) {
      const r = ok(analyseChart({ chart, title: 'ZZTITLEZZ' }))
      const t = analysisText(r)
      expect(t, name).toMatch(/chord symbols only/)
      expect(t).toMatch(/Home key \(tentative\)/)
      expect(t).not.toContain('ZZTITLEZZ')
      for (const d of r.home.doubts) expect(t).toContain(d.text)
      expect(t.length).toBeLessThan(4000)
    }
  })

  it('names an assumed key as assumed, and inspection keeps theory apart from performance', () => {
    const r = ok(analyseChart({ chart: CHARTS.modulating, key_override: { tonic: 'F', mode: 'lydian' } }))
    expect(analysisText(r)).toMatch(/as the user asked \(assumed, not detected\)/)
    const i = ok(inspectOccurrence({ chart: CHARTS.borrowed, section_index: 0, chord_index_in_section: 1 }))
    expect(inspectionText(i)).toMatch(/theory, not what was played/)
  })
})
