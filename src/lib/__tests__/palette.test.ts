import { describe, expect, it } from 'vitest'
import { diatonicChords, markUsed } from '../palette'

describe('the chords a key offers', () => {
  it('builds A aeolian the way a player would write it', () => {
    const p = diatonicChords({ tonic: 'A', mode: 'aeolian' })
    expect(p.map((c) => c.numeral)).toEqual(['i', 'ii°', 'bIII', 'iv', 'v', 'bVI', 'bVII'])
    expect(p.map((c) => c.symbol)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G'])
    expect(p[0].notes).toEqual(['A', 'C', 'E'])
  })

  it('builds C ionian with no accidentals in the numerals', () => {
    const p = diatonicChords({ tonic: 'C', mode: 'ionian' })
    expect(p.map((c) => c.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'])
  })

  it('gives the modes their characteristic degree', () => {
    // Dorian's major IV is the whole point of dorian.
    const dorian = diatonicChords({ tonic: 'D', mode: 'dorian' })
    expect(dorian[3]).toMatchObject({ numeral: 'IV', symbol: 'G' })
    // Lydian's raised fourth.
    const lydian = diatonicChords({ tonic: 'F', mode: 'lydian' })
    expect(lydian.map((c) => c.numeral)).toEqual(['I', 'II', 'iii', '#iv°', 'V', 'vi', 'vii'])
    // Mixolydian's flat seventh.
    expect(diatonicChords({ tonic: 'G', mode: 'mixolydian' })[6].numeral).toBe('bVII')
    // Phrygian's flat second.
    expect(diatonicChords({ tonic: 'E', mode: 'phrygian' })[1].numeral).toBe('bII')
  })

  it('carries the seventh on every degree', () => {
    const p = diatonicChords({ tonic: 'A', mode: 'aeolian' })
    expect(p[0].seventh).toBe('Am7')
    expect(p[4].seventh).toBe('Em7')
  })

  it('spells transposed keys without accidental soup', () => {
    const p = diatonicChords({ tonic: 'Eb', mode: 'aeolian' })
    expect(p.map((c) => c.symbol)).toEqual(['Ebm', 'Fdim', 'Gb', 'Abm', 'Bbm', 'Cb', 'Db'])
  })

  it('marks what the song actually plays, by pitch class', () => {
    const p = markUsed(diatonicChords({ tonic: 'A', mode: 'aeolian' }), ['A', 'F', 'G'])
    const used = p.filter((c) => c.used).map((c) => c.symbol)
    expect(used).toEqual(['Am', 'F', 'G'])
    expect(p.find((c) => c.symbol === 'Dm')!.used).toBe(false)
  })

  it('is transposition invariant in shape', () => {
    for (const root of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
      const p = diatonicChords({ tonic: root, mode: 'aeolian' })
      expect(p.map((c) => c.numeral)).toEqual(['i', 'ii°', 'bIII', 'iv', 'v', 'bVI', 'bVII'])
      expect(p.map((c) => c.quality)).toEqual([
        'minor', 'diminished', 'major', 'minor', 'minor', 'major', 'major',
      ])
    }
  })
})
