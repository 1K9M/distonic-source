import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { flattenChords, parseSong } from '../parser'
import { pitchOf, stackSections, tones } from '../stackRows'
import type { TonalCentre } from '../types'

const C: TonalCentre = { tonic: 'C', mode: 'ionian' }
const rows = (sheet: string, centre = C) => {
  const occ = flattenChords(parseSong(`[Verse]\n${sheet}`))
  return stackSections(analyseSong(occ, centre), ['Verse'], () => centre)[0].rows
}
const at = (r: ReturnType<typeof rows>[number]) => r.played.map((n) => `${pitchOf(n.midi)}:${n.marker}`)

describe('stack rows', () => {
  it('C G/B Am Fm: C and Am are what the key expects; G/B is G inverted; Fm is F with a foreign Ab', () => {
    const [c, gb, am, fm] = rows('C G/B Am Fm')
    expect(c.expectedChord).toBeNull()
    expect(am.expectedChord).toBeNull()
    expect(gb.expectedChord).toBeNull() // an inversion is still the chord the key expects
    expect(gb.played.some((n) => n.marker === 'octave')).toBe(true)
    expect(fm.expectedChord).toBe('F')
    expect(at(fm)).toEqual(['F3:none', 'Ab3:foreign', 'C4:none'])
    // the expected A sits on the key next to the played Ab
    expect(fm.expectedNotes.map((e) => pitchOf(e.midi))).toEqual(['A3'])
    expect(fm.atHome).toEqual({ score: 0.25, foreign: true })
    expect(c.atHome.score).toBe(1)
    expect(am.atHome.score).toBe(0.8)
  })

  it('a root outside the key: Ab in C expects the triad on the same degree (Am), root and third foreign', () => {
    const [, ab] = rows('C Ab')
    expect(ab.expectedChord).toBe('Am')
    const foreign = ab.played.filter((n) => n.marker === 'foreign').map((n) => pitchOf(n.midi).replace(/\d/, ''))
    expect(foreign.sort()).toEqual(['Ab', 'Eb'])
    expect(ab.played.find((n) => pitchOf(n.midi).startsWith('C'))?.marker).toBe('none')
    for (const n of ab.played.filter((n) => n.marker === 'foreign')) {
      const neighbour = ab.expectedNotes.some((e) => Math.abs(e.midi - n.midi) <= 2)
      expect(neighbour).toBe(true)
    }
  })

  it("a diatonic seventh is not foreign: G7's F is the key's own", () => {
    const [g7] = rows('G7')
    expect(g7.played.every((n) => n.marker !== 'foreign')).toBe(true)
    expect(g7.expectedChord).toBe('G')
  })

  it('gaps between played notes, in tones', () => {
    const [c] = rows('C')
    expect(c.gapsInTones).toEqual([2, 1.5])
    expect([2, 1.5, 2.5, 0.5].map(tones)).toEqual(['2', '1½', '2½', '½'])
  })

  it('Phrygian key: the in-key dots follow the mode', () => {
    const [r] = rows('Em F', { tonic: 'E', mode: 'phrygian' })
    expect(r.inKeyPcs).toEqual([4, 5, 7, 9, 11, 0, 2])
  })
})
