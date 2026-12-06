import { describe, expect, it } from 'vitest'
import { Chord } from 'tonal'
import { chordBoxWindow } from '../../components/ChordBox'
import { tuningById, TUNINGS } from '../fretboard'
import { findVoicings } from '../voicing'

/** The grid the box draws. Must match ChordBox. */
const FRETS = 4

describe('the chord box window', () => {
  it('draws from the nut when the whole shape fits there', () => {
    expect(chordBoxWindow([null, 0, 2, 2, 1, 0])).toEqual({ base: 1, atNut: true })
    expect(chordBoxWindow([3, 2, 0, 0, 0, 3])).toEqual({ base: 1, atNut: true })
  })

  it('slides the window up when the shape reaches past the fourth fret', () => {
    // The bug: decided on the LOWEST fret, so this was drawn from the nut and
    // its fifth-fret dots landed on a row that does not exist.
    expect(chordBoxWindow([5, 3, 2, 2, 5, 5])).toEqual({ base: 2, atNut: false })
    expect(chordBoxWindow([3, 5, 5, 4, 3, 3])).toEqual({ base: 3, atNut: false })
  })

  it('copes with a shape that is all open or all muted', () => {
    expect(chordBoxWindow([0, 0, 0, 0, 0, 0])).toEqual({ base: 1, atNut: true })
    expect(chordBoxWindow([null, null, null, null, null, null])).toEqual({ base: 1, atNut: true })
  })

  it('puts every dot of every shape the app can draw inside the grid', () => {
    const symbols = [
      'Am', 'F', 'C', 'G', 'E7', 'Dsus4', 'A7sus4', 'Em7', 'Cmaj7', 'Bb', 'Abm',
      'Dm', 'F#m7b5', 'Bdim', 'Caug', 'Gsus2', 'Ebm7', 'B7', 'Amaj7', 'Dm6',
    ]
    let checked = 0
    for (const t of TUNINGS) {
      for (const sym of symbols) {
        const notes = Chord.get(sym).notes
        if (notes.length === 0) continue
        for (const v of findVoicings(tuningById(t.id), notes)) {
          const { base } = chordBoxWindow(v.frets)
          for (const f of v.frets) {
            if (f === null || f === 0) continue
            const row = f - base + 1
            expect(row, `${t.id} ${sym} ${v.frets.join(',')} fret ${f}`).toBeGreaterThanOrEqual(1)
            expect(row, `${t.id} ${sym} ${v.frets.join(',')} fret ${f}`).toBeLessThanOrEqual(FRETS)
          }
          checked += 1
        }
      }
    }
    // Guard against the loop silently checking nothing.
    expect(checked).toBeGreaterThan(100)
  })
})
