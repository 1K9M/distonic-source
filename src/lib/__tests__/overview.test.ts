import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { findAmbiguousSpans } from '../ambiguity'
import { findMoments } from '../interest'
import { centreForSection, detectKey, detectKeys } from '../key'
import { detectConcepts } from '../learn/detect'
import { LOCALES } from '../i18n/locale'
import { overviewWords } from '../i18n/overview'
import { overviewFor } from '../overview'
import { flattenChords, parseSong } from '../parser'
import { markPivots } from '../pivot'
import { CREEP, HOTEL_CALIFORNIA, TOXIC } from './fixtures/overview-songs'

/* Gallery polish, block 1: the overview is built from the engine alone, for every song. */

function overview(sheet: string) {
  const song = parseSong(sheet)
  const occ = flattenChords(song)
  const keys = detectKeys(occ)
  const chords = markPivots(analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex)))
  const detections = detectConcepts(chords, song.sections.map((s) => s.name))
  const moments = findMoments(chords, findAmbiguousSpans(occ, (w) => ({ candidates: detectKey(w).all })))
  return overviewFor(chords, keys, detections, moments)!
}

describe('the overview, from the engine', () => {
  it('Hotel California: B minor, because its sections come to rest on Bm; a move; the major V and IV outside', () => {
    const o = overview(HOTEL_CALIFORNIA)
    expect(o.key).toEqual({ tonic: 'B', mode: 'aeolian' })
    expect(o.reason).toEqual({ kind: 'cadence', tonic: 'Bm' })
    expect(o.move ?? o.moment).not.toBeNull()
    expect(o.outside.map((x) => x.symbol)).toEqual(expect.arrayContaining(['F#', 'E']))
    expect(o.practise.length).toBeGreaterThan(0)
  })

  it('Creep: G major; the borrowed iv (Cm) is the move, linked to its page, and the thing to practise', () => {
    const o = overview(CREEP)
    expect(o.key).toEqual({ tonic: 'G', mode: 'ionian' })
    expect(o.move).toMatchObject({ concept: 'borrowed-iv', symbol: 'Cm' })
    expect(o.outside.find((x) => x.symbol === 'Cm')).toMatchObject({ numeral: 'iv', concept: 'borrowed-iv' })
    expect(o.practise[0]).toMatchObject({ concept: 'borrowed-iv', chords: ['C', 'Cm', 'G'] })
  })

  it('Toxic: a C-minor-family key, a move, and the chromatic chords outside — the bII among them', () => {
    const o = overview(TOXIC)
    expect(o.key.tonic).toBe('C')
    expect(['aeolian', 'dorian', 'phrygian']).toContain(o.key.mode)
    expect(o.move ?? o.moment).not.toBeNull()
    const outside = o.outside.map((x) => `${x.symbol} ${x.numeral}`)
    expect(outside.some((x) => /^Db/.test(x) && /bii|bII/.test(x))).toBe(true)
    expect(o.outside.length).toBeLessThanOrEqual(4)
  })

  it('a diatonic song has no outside line and still a key line', () => {
    const o = overview('[Verse]\nC  Am  F  G\nC  Am  F  G\nC')
    expect(o.outside).toEqual([])
    expect(o.key).toEqual({ tonic: 'C', mode: 'ionian' })
  })

  it('never reads the words: a sheet with placeholder text gives the same overview as its chords', () => {
    const plain = overview(CREEP)
    const worded = overview(CREEP.replace('[Verse]\n', '[Verse]\nlorem ipsum dolor\n'))
    expect(JSON.stringify(worded)).toBe(JSON.stringify(plain))
  })

  it('every language has every frame, and none of them is empty', () => {
    for (const l of LOCALES) {
      const w = overviewWords(l)
      expect(w.heading, l).toBeTruthy()
      expect(w.keyLine('K', 'r'), l).toMatch(/K/)
      for (const s of [w.colour('X', 'bII'), w.cadence('X'), w.tonic('X'), w.fits, w.moveTail('hook', 'X', 'chorus'), w.moment('X', 'r'), w.outside, w.practise, w.loop('A → B', 'chorus')]) expect(s, l).toBeTruthy()
    }
    expect(overviewWords('fr').moveTail('h', 'Db', 'chorus')).toContain('le refrain')
  })
})
