/**
 * Song-notes pilot, B: chord-tone paths and candidate readings, on charts
 * written here (chord progressions only).
 */

import { describe, expect, it } from 'vitest'
import { analyseChord, relationshipCandidates } from '../analysis.ts'
import { allCandidateReadings } from '../candidates.ts'
import { analyseSheet } from '../learn/analyse.ts'
import { tonePaths } from '../tonepaths.ts'
import { buildPayload } from '../../../liner/payload.ts'

const CREEP = '[Verse]\nG  B  C  Cm\nG  B  C  Cm\n[Chorus]\nG  B  C  Cm\nG  B  C  Cm\n'

describe('chord-tone paths', () => {
  it('finds the Creep loop — D, D♯, E, E♭, D — once, closed, with its respelling', () => {
    const { chords } = analyseSheet(CREEP, 'G ionian')
    const verse = tonePaths(chords).filter((p) => p.sectionIndex === 0)
    const loop = verse[0]
    expect(loop.steps.map((s) => `${s.note}/${s.symbol}`)).toEqual(['D/G', 'D#/B', 'E/C', 'Eb/Cm', 'D/G'])
    expect(loop.steps.map((s) => s.step)).toEqual([0, 1, 1, -1, -1])
    expect(loop.closed).toBe(true)
    expect(loop.respellings).toEqual([{ pc: 3, spellings: ['D#', 'Eb'] }])
    expect(loop.basis).toBe('chord tones; voicing unknown')
    expect(verse.length).toBeLessThanOrEqual(3)
  })
  it('is bounded: at most three per section, three pitches at least, no step larger than a whole tone', () => {
    const { chords } = analyseSheet('[Verse]\nC  G  Am  F\nC  G  Am  F\nC  G  Am  F\n', 'C ionian')
    const paths = tonePaths(chords)
    expect(paths.length).toBeLessThanOrEqual(3)
    for (const p of paths) {
      expect(new Set(p.steps.map((s) => s.note)).size).toBeGreaterThanOrEqual(3)
      for (const s of p.steps.slice(1)) expect(Math.abs(s.step)).toBeGreaterThanOrEqual(1)
      for (const s of p.steps.slice(1)) expect(Math.abs(s.step)).toBeLessThanOrEqual(2)
    }
  })
})

describe('candidate readings', () => {
  it("reads Creep's B as III and as V/vi, with D♯ leaning to E and the target not following", () => {
    const { chords } = analyseSheet(CREEP, 'G ionian')
    const b = allCandidateReadings(chords).find((r) => r.symbol === 'B')!
    expect(b.readings.map((r) => r.numeral)).toEqual(['III', 'V/vi'])
    expect(b.leaning).toEqual({ tone: 'D#', to: 'E', target: 'vi', targetFollows: false, next: 'C' })
  })
  it('records when vi does follow', () => {
    const { chords } = analyseSheet('[Verse]\nF  A7  Dm  Bb\n', 'F ionian')
    const a = allCandidateReadings(chords).find((r) => r.symbol === 'A7')!
    expect(a.leaning).toMatchObject({ tone: 'C#', to: 'D', targetFollows: true })
  })
  it('offers ♭II and the tritone substitute only when a dominant ♭II resolves to I', () => {
    const { chords } = analyseSheet('[A]\nFmaj7  G7  Gm7  Gb7  Fmaj7\n', 'F ionian')
    const gb = allCandidateReadings(chords).find((r) => r.symbol === 'Gb7')!
    expect(gb.readings.map((r) => r.numeral).sort()).toEqual(['bII', 'subV/I'])
    const plain = analyseSheet('[A]\nC  Db  Eb  C\n', 'C phrygian').chords
    expect(allCandidateReadings(plain).find((r) => r.symbol === 'Db')).toBeUndefined()
  })
  it('offers the backdoor dominant only with iv before ♭VII', () => {
    const withIv = analyseSheet('[A]\nC  Fm  Bb7  C\n', 'C ionian').chords
    expect(allCandidateReadings(withIv).find((r) => r.symbol === 'Bb7')?.readings.map((r) => r.relationship)).toContain('backdoor-dominant')
    const without = analyseSheet('[A]\nC  F  Bb7  C\n', 'C ionian').chords
    expect(allCandidateReadings(without).find((r) => r.symbol === 'Bb7')?.readings.map((r) => r.relationship) ?? []).not.toContain('backdoor-dominant')
  })
  it("never changes the engine's reading: the first candidate is analyseChord's", () => {
    for (const [sym, key, next] of [['A7', 'F ionian', 'Dm'], ['Ab7', 'C phrygian', 'F'], ['Gb7', 'F ionian', 'Fmaj7'], ['Cm', 'G ionian', 'G'], ['E', 'C ionian', 'F']] as const) {
      const [tonic, mode] = key.split(' ') as [string, 'ionian']
      const a = analyseChord(sym, { tonic, mode }, { nextSymbol: next })
      const c = relationshipCandidates(sym, { tonic, mode }, { nextSymbol: next })
      expect(c[0]?.relationship, sym).toBe(a.relationship)
    }
  })
})

describe('the payload', () => {
  it("honours a stored key: Creep with G ionian reads as G, not the detector's C", () => {
    const p = buildPayload({ title: 'x', artist: null, chords: CREEP, key_override: 'G ionian' })
    expect(p.keyDetail).toMatchObject({ tonic: 'G', mode: 'ionian', override: true, runnerUp: null, close: false })
    expect(p.key).toBe('G major (Ionian)')
  })
  it('carries positions, moves, paths, readings and says it has no voicing', () => {
    const p = buildPayload({ title: 'x', artist: null, chords: CREEP, key_override: 'G ionian' })
    const b = p.sections[0].chords[1]
    expect(b).toMatchObject({ symbol: 'B', nth: 2, line: 1, isDiatonic: false, edges: { sectionStart: false, lineEnd: false } })
    expect(b.moves.find((m) => m.from === 'D#')).toMatchObject({ to: 'E', semitones: 1 })
    expect(p.sections[1].repeatOf).toBe(0)
    expect(p.paths.length).toBeGreaterThan(0)
    expect(p.readings.length).toBeGreaterThan(0)
    expect(p.voicing).toBe(false)
    expect(p.hash).toMatch(/^[0-9a-f]{8}$/)
  })
})
