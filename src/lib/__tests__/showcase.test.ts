import { describe, expect, it } from 'vitest'
import { analyseSong, type AnalysedChord } from '../analysis'
import { flattenChords, parseSong } from '../parser'
import { pickShowcaseChord } from '../showcase'
import type { ModeName } from '../types'

/*
  One chord per clip (phase 74, §4). Each priority has a song that reaches
  it and no further; the last test runs the same song twice and expects the
  same answer, because a clip that changes between runs is a bug report.
*/

const MAJOR = { tonic: 'C', mode: 'ionian' as ModeName }
const chordsOf = (line: string, centre = MAJOR) =>
  analyseSong(flattenChords(parseSong(`[Verse]\n${line}`)), () => centre)

describe('the chord a clip points at', () => {
  it('a borrowed chord first, even after a secondary dominant', () => {
    const s = pickShowcaseChord(chordsOf('C  D7  G  Fm  C'))!
    expect(s.reason).toBe('borrowed')
    expect(s.chord.symbol).toBe('Fm')
  })

  it('then a secondary dominant', () => {
    const s = pickShowcaseChord(chordsOf('C  A7  Dm  G  C'))!
    expect(s.reason).toBe('secondary')
    expect(s.chord.symbol).toBe('A7')
  })

  it('then the hinge of a key change', () => {
    const chords = chordsOf('C  F  G  C  Am')
    const marked: AnalysedChord[] = chords.map((c, i) =>
      i === 3 ? { ...c, pivot: { from: MAJOR, to: { tonic: 'A', mode: 'aeolian' }, fromNumeral: 'I', toNumeral: 'bIII', direct: false } } : c,
    )
    const s = pickShowcaseChord(marked)!
    expect(s.reason).toBe('pivot')
    expect(s.chord.symbol).toBe('C')
  })

  it('then the diatonic chord the song plays least', () => {
    const s = pickShowcaseChord(chordsOf('C  G  Am  F  C  G  Am  F  Em  C'))!
    expect(s.reason).toBe('rare')
    expect(s.chord.symbol).toBe('Em')
  })

  it('and the IV when the palette is used evenly', () => {
    const s = pickShowcaseChord(chordsOf('C  G  Am  F'))!
    expect(s.reason).toBe('subdominant')
    expect(s.chord.symbol).toBe('F')
  })

  it('never the tonic, and nothing at all for a sheet that parsed to nothing', () => {
    expect(pickShowcaseChord(chordsOf('C  C  C'))).toBeNull()
    expect(pickShowcaseChord([])).toBeNull()
  })

  it('is deterministic: the same song gives the same chord, first occurrence', () => {
    const line = 'C  Fm  G  Fm  C'
    const a = pickShowcaseChord(chordsOf(line))!
    const b = pickShowcaseChord(chordsOf(line))!
    expect(a.chord.occurrence).toEqual(b.chord.occurrence)
    expect(a.chord.occurrence).toEqual(chordsOf(line)[1].occurrence)
  })
})
