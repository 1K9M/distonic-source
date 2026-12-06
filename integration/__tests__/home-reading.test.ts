import { describe, expect, it } from 'vitest'
import { detectKeys } from '../../src/lib/key.ts'
import { flattenChords, parseSong } from '../../src/lib/parser.ts'
import { homeReading, inheritsHome, sameKey } from '../home-reading.ts'
import { CHARTS, calibCharts } from './charts.ts'

/*
  What the eval-quality engine's own diagnostics said for these charts
  (`homeDiagnostics.selection`, and the sections with `inherited` set), taken
  at 6fdb7ca. Main's engine has neither (D529): home-reading.ts rebuilds them
  from main's SongKeys, and must agree. Over the 974 charts of the decision
  record plus these, it agreed on every one (9,338 sections), measured
  2026-10-17 against that engine.
*/
const EVAL_ENGINE: Record<string, [string, string[]]> = {
  "repeats": ["global", ["1", "3"]],
  "relative": ["global", ["0"]],
  "modulating": ["global", []],
  "extensions": ["opening-fallback", ["0"]],
  "borrowed": ["opening-fallback", ["0", "1"]],
  "power": ["global", []],
  "unicode": ["opening-fallback", ["1"]],
  "nc": ["global", []],
  "chordpro": ["global", []],
  "unreadable": ["global", []],
  "blues": ["global", []],
}

const ALL = { ...CHARTS, ...calibCharts() }

describe('home-reading: the eval engine\'s diagnostics, rebuilt from main\'s SongKeys', () => {
  it('covers every chart the facade tests use', () => {
    expect(Object.keys(EVAL_ENGINE).sort()).toEqual(Object.keys(ALL).sort())
  })

  it.each(Object.entries(ALL))('%s', (id, chart) => {
    const keys = detectKeys(flattenChords(parseSong(chart)))
    const r = homeReading(keys)
    const [selection, inherited] = EVAL_ENGINE[id]
    expect(r.selection).toBe(selection)
    expect(keys.sections.filter((s) => inheritsHome(s, keys.home)).map((s) => String(s.sectionIndex))).toEqual(inherited)
    expect(r.differsFromRawWinner).toBe(!sameKey(keys.home, keys.global.winner))
    if (r.selection === 'global') expect(r.differsFromRawWinner).toBe(false)
    expect(r.evidence).toEqual(keys.global.all.find((c) => sameKey(c, keys.home))?.evidence ?? [])
  })

  it('an unreadable chart has no home evidence', () => {
    const keys = detectKeys(flattenChords(parseSong('Xq Hm Zz')))
    expect(homeReading(keys).readable).toBe(false)
  })
})
