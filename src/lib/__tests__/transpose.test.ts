import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { centreForSection, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'
import { shapeKey, transposeCentre, transposeSheet, transposeSymbol } from '../transpose'

/* Phase 73 C2: symbols and shapes follow the transposition; the analysis does not move. */

const SHEET = `[Verse]
D     G     A     D
lorem ipsum dolor sit
Bm    G     A     A7
[Chorus]
G  A  D  D/F#`

describe('transposeSymbol', () => {
  it('moves the root and the bass, keeps the quality', () => {
    expect(transposeSymbol('D', 2)).toBe('E')
    expect(transposeSymbol('Bm7', 2)).toBe('C#m7')
    expect(transposeSymbol('D/F#', 2)).toBe('E/G#')
    expect(transposeSymbol('A7sus4', -2)).toBe('G7sus4')
    expect(transposeSymbol('N.C.', 3)).toBe('N.C.')
  })
  it('spells for the target: flats in a flat key, sharps in a sharp key', () => {
    expect(transposeSymbol('D', 1, 'flat')).toBe('Eb')
    expect(transposeSymbol('D', 1, 'sharp')).toBe('D#')
    expect(transposeSymbol('Bb', 2)).toBe('C')
  })
})

describe('transposeSheet', () => {
  it('changes every chord symbol, leaves words and structure, and the analysis is invariant', () => {
    const up = transposeSheet(SHEET, 2)
    expect(up).toContain('E     A     B     E')
    expect(up).toContain('lorem ipsum dolor sit')
    expect(up).toContain('[Chorus]')
    expect(up).toContain('E/G#')
    const numerals = (sheet: string) => {
      const occ = flattenChords(parseSong(sheet))
      const keys = detectKeys(occ)
      // A slash chord's numeral carries its bass *note* (I/F#), which is a naming artefact, not a degree; compared without it.
      return analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex)).map((c) => c.romanNumeral.split('/')[0])
    }
    expect(numerals(up)).toEqual(numerals(SHEET))
    const symbols = (sheet: string) => flattenChords(parseSong(sheet)).map((o) => o.symbol)
    expect(symbols(up).every((s, i) => s !== symbols(SHEET)[i])).toBe(true)
  })
  it('round-trips: up k then down k is the original sheet', () => {
    for (const k of [1, 2, 5, 7, 11]) expect(transposeSheet(transposeSheet(SHEET, k), -k)).toBe(SHEET)
  })
  it('keeps chord columns where the symbol length allows', () => {
    const up = transposeSheet('[Verse]\nD     G     A     D\nlorem ipsum dolor sit', 2)
    expect(up.split('\n')[1]).toBe('E     A     B     E')
  })
})

describe('capo and centres', () => {
  it('capo n: the shape key is the sounding key minus n', () => {
    expect(shapeKey({ tonic: 'D', mode: 'ionian' }, 2)).toEqual({ tonic: 'C', mode: 'ionian' })
    expect(shapeKey({ tonic: 'G', mode: 'aeolian' }, 3)).toEqual({ tonic: 'E', mode: 'aeolian' })
  })
  it('a manual centre transposes with the sheet', () => {
    expect(transposeCentre({ tonic: 'D', mode: 'dorian' }, 2)).toEqual({ tonic: 'E', mode: 'dorian' })
    expect(transposeCentre({ tonic: 'F', mode: 'ionian' }, -1)).toEqual({ tonic: 'E', mode: 'ionian' })
  })
})
