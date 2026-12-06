import { describe, expect, it } from 'vitest'
import { analyseChord } from '../analysis'
import type { TonalCentre } from '../types'

const F_MAJOR: TonalCentre = { tonic: 'F', mode: 'ionian' }
const E_PHRYGIAN: TonalCentre = { tonic: 'E', mode: 'phrygian' }

describe('secondary dominant — A7 in F major resolving to Dm', () => {
  const a = analyseChord('A7', F_MAJOR, { nextSymbol: 'Dm' })

  it('is chromatic, not diatonic', () => {
    expect(a.isDiatonic).toBe(false)
    expect(a.function).toBe('chromatic')
  })

  it('is numbered V/vi', () => {
    expect(a.romanNumeral).toBe('V/vi')
    expect(a.relationship).toBe('secondary-dominant')
  })

  it('names C# as the only note outside the key', () => {
    expect(a.nonKeyNotes).toEqual(['C#'])
  })

  it('recommends A Mixolydian b13 and D Harmonic Minor', () => {
    expect(a.chordScales).toContain('A Mixolydian b13')
    expect(a.chordScales).toContain('D Harmonic Minor')
    expect(a.chordScales[0]).toBe('A Mixolydian b13')
  })

  it('knows its quality', () => {
    expect(a.qualityCertain).toBe(true)
  })
})

describe('modal interchange — Eb in F major', () => {
  const a = analyseChord('Eb', F_MAJOR)

  it('is bVII borrowed from a parallel mode', () => {
    expect(a.romanNumeral).toBe('bVII')
    expect(a.relationship).toBe('modal-interchange')
    expect(a.function).toBe('modal')
    expect(a.isDiatonic).toBe(false)
  })

  it('cites the parallel scales it comes from', () => {
    expect(a.borrowedFrom).toContain('F mixolydian')
    expect(a.borrowedFrom).toContain('F aeolian')
  })

  it('flags Eb as the note outside the key', () => {
    expect(a.nonKeyNotes).toEqual(['Eb'])
  })

  // The rock bVII is usually voiced as a dominant 7th; that is the form that
  // drags a second foreign note (Db) in with it.
  it('flags Eb and Db once the b7 is added', () => {
    const seventh = analyseChord('Eb7', F_MAJOR)
    expect(seventh.nonKeyNotes).toEqual(['Eb', 'Db'])
    expect(seventh.romanNumeral).toBe('bVII7')
    expect(seventh.relationship).toBe('modal-interchange')
  })
})

describe('power chords in E Phrygian', () => {
  const chords = ['E5', 'F5', 'G5'].map((s) => analyseChord(s, E_PHRYGIAN))

  it('numbers them i bII bIII', () => {
    expect(chords.map((c) => c.romanNumeral)).toEqual(['i', 'bII', 'bIII'])
  })

  it('never claims to know the quality', () => {
    expect(chords.every((c) => c.qualityCertain === false)).toBe(true)
  })

  it('treats all three as diatonic to the mode', () => {
    expect(chords.every((c) => c.isDiatonic)).toBe(true)
    expect(chords.every((c) => c.nonKeyNotes.length === 0)).toBe(true)
  })

  it('calls bII the modal chord', () => {
    expect(chords[0].function).toBe('tonic')
    expect(chords[1].function).toBe('modal')
  })

  it('offers pentatonic and blues over the tonic 5', () => {
    expect(chords[0].chordScales).toContain('E Phrygian')
    expect(chords[0].chordScales).toContain('E Minor Pentatonic')
  })
})

describe('other relationships', () => {
  it('spots a tritone sub', () => {
    const a = analyseChord('Db7', { tonic: 'C', mode: 'ionian' }, { nextSymbol: 'C' })
    expect(a.relationship).toBe('tritone-sub')
    expect(a.romanNumeral).toBe('subV/I')
    expect(a.chordScales[0]).toBe('Db Lydian Dominant')
  })

  it('spots a chromatic mediant', () => {
    const a = analyseChord('E', { tonic: 'C', mode: 'ionian' })
    expect(a.relationship).toBe('chromatic-mediant')
    expect(a.function).toBe('chromatic')
    expect(a.romanNumeral).toBe('III')
  })

  it('reads a slash chord without losing the bass', () => {
    const a = analyseChord('Dm/C', F_MAJOR)
    expect(a.isDiatonic).toBe(true)
    expect(a.romanNumeral).toBe('vi/C')
    expect(a.bass).toBe('C')
  })

  it('handles a diatonic seventh', () => {
    const a = analyseChord('C7', F_MAJOR)
    expect(a.isDiatonic).toBe(true)
    expect(a.romanNumeral).toBe('V7')
    expect(a.function).toBe('dominant')
  })

  it('does not assume a quality for a sus chord', () => {
    const a = analyseChord('Csus4', F_MAJOR)
    expect(a.qualityCertain).toBe(false)
  })
})
