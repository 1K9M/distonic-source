/**
 * Hand-written fixtures for theory/ — the first line of defence, ahead of the
 * cross-check. Each block is one promise CONVENTIONS.md makes.
 */

import { describe, expect, it } from 'vitest'
import {
  AMBIGUOUS, BRIGHTNESS, between, brightnessSteps, chordTones, degree, inChord, memberOf, nearestMoves,
  parseNote, pc, pretty, readChord, scaleNotes, shortest, signed, spell, upward,
} from '../index.ts'
import { countWord, intervalWords, sizeWords } from '../words.en.ts'

describe('spelled notes', () => {
  it('reads every accidental form and keeps the spelling', () => {
    expect(spell(parseNote('C#')!)).toBe('C#')
    expect(spell(parseNote('D♯')!)).toBe('D#')
    expect(spell(parseNote('E♭')!)).toBe('Eb')
    expect(spell(parseNote('Fx')!)).toBe('F##')
    expect(spell(parseNote('Bbb')!)).toBe('Bbb')
    expect(pretty('Eb')).toBe('E♭')
    expect(pretty('F##')).toBe('F♯♯')
  })
  it('refuses what is not a note', () => {
    for (const s of ['', 'H', 'C4', 'Cm', 'b', '#C', 'X']) expect(parseNote(s)).toBeNull()
  })
  it('wraps at the octave: B♯ is 0, C♭ is 11, E♯ is F, F♭ is E', () => {
    expect(pc('B#')).toBe(0)
    expect(pc('Cb')).toBe(11)
    expect(pc('E#')).toBe(pc('F'))
    expect(pc('Fb')).toBe(pc('E'))
    expect(pc('B##')).toBe(1)
    expect(pc('Cbb')).toBe(10)
  })
})

describe('distances: directed against shortest', () => {
  it('upward is 0–11, signed is −5…+6, shortest is 0–6', () => {
    expect(upward('C', 'B')).toBe(11)
    expect(signed('C', 'B')).toBe(-1)
    expect(shortest('C', 'B')).toBe(1)
    expect(upward('B', 'C')).toBe(1)
    expect(signed('C', 'F#')).toBe(6)
    expect(signed('F#', 'C')).toBe(6) // the tritone is always "up": CONVENTIONS §2
    expect(signed('G', 'C')).toBe(5)
    expect(signed('C', 'G')).toBe(-5)
  })
  it('F♯ to F♭ is a whole tone, not a semitone (a known failure of the prose drafts)', () => {
    expect(shortest('F#', 'Fb')).toBe(2)
    expect(signed('F#', 'Fb')).toBe(-2)
    expect(sizeWords(shortest('F#', 'Fb'))).toBe('a whole tone')
    expect(between('F#', 'Fb')!.name).toBe('dd8')
  })
  it('D major to D♭ minor moves −1, −2, −1', () => {
    const moves = nearestMoves(chordTones('D')!, chordTones('Dbm')!)
    expect(moves.map((m) => [m.from, m.to, m.semitones])).toEqual([
      ['D', 'Db', -1],
      ['F#', 'Fb', -2],
      ['A', 'Ab', -1],
    ])
  })
  it('a hold across a respelling is a hold, and says so', () => {
    const [m] = nearestMoves(['D#'], ['Eb'])
    expect(m).toMatchObject({ semitones: 0, respelled: true })
  })
})

describe('named intervals, ascending and simple', () => {
  const cases: [string, string, string, number][] = [
    ['C', 'C', 'P1', 0], ['C', 'Db', 'm2', 1], ['C', 'D', 'M2', 2], ['C', 'D#', 'A2', 3], ['C', 'Eb', 'm3', 3],
    ['C', 'E', 'M3', 4], ['C', 'F', 'P4', 5], ['C', 'F#', 'A4', 6], ['C', 'Gb', 'd5', 6], ['C', 'G', 'P5', 7],
    ['C', 'Ab', 'm6', 8], ['C', 'A', 'M6', 9], ['C', 'Bb', 'm7', 10], ['C', 'B', 'M7', 11], ['C', 'Bbb', 'd7', 9],
    ['B', 'C', 'm2', 1], ['E', 'Fb', 'd2', 0], ['C', 'B#', 'A7', 12], ['C', 'Cb', 'd8', 11], ['C', 'C#', 'A1', 1],
    ['G#', 'B#', 'M3', 4], ['Db', 'Fb', 'm3', 3], ['B', 'F', 'd5', 6], ['F', 'B', 'A4', 6],
  ]
  for (const [a, b, name, semis] of cases)
    it(`${a} up to ${b} is ${name} (${semis})`, () => {
      expect(between(a, b)).toMatchObject({ name, semitones: semis })
    })
  it('has words for its names', () => {
    expect(intervalWords('m3')).toBe('minor third')
    expect(intervalWords('A4')).toBe('augmented fourth')
    expect(sizeWords(1)).toBe('a semitone')
    expect(sizeWords(-2)).toBe('a whole tone')
    expect(sizeWords(3)).toBe('three semitones')
    expect(sizeWords(6)).toBe('a tritone')
    expect(countWord(3)).toBe('three')
  })
})

/** Every accepted chord-symbol family, on C, with its spelled tones. */
const CHORDS: [string, string][] = [
  ['C', 'C E G'], ['CM', 'C E G'], ['Cmaj', 'C E G'], ['Cm', 'C Eb G'], ['Cmin', 'C Eb G'], ['C-', 'C Eb G'],
  ['C5', 'C G'], ['Cdim', 'C Eb Gb'], ['C°', 'C Eb Gb'], ['Caug', 'C E G#'], ['C+', 'C E G#'],
  ['Csus4', 'C F G'], ['Csus', 'C F G'], ['Csus2', 'C D G'], ['Csus24', 'C D F G'],
  ['C6', 'C E G A'], ['Cm6', 'C Eb G A'], ['C6/9', 'C E G A D'], ['C69', 'C E G A D'], ['Cm69', 'C Eb G A D'],
  ['C7', 'C E G Bb'], ['Cmaj7', 'C E G B'], ['CM7', 'C E G B'], ['CΔ', 'C E G B'], ['Cm7', 'C Eb G Bb'], ['C-7', 'C Eb G Bb'],
  ['CmMaj7', 'C Eb G B'], ['Cdim7', 'C Eb Gb Bbb'], ['C°7', 'C Eb Gb Bbb'], ['Cm7b5', 'C Eb Gb Bb'], ['Cø', 'C Eb Gb Bb'],
  ['C7#5', 'C E G# Bb'], ['C+7', 'C E G# Bb'], ['Cmaj7#5', 'C E G# B'], ['C7b5', 'C E Gb Bb'],
  ['C7sus4', 'C F G Bb'], ['C7sus', 'C F G Bb'], ['C9', 'C E G Bb D'], ['Cmaj9', 'C E G B D'], ['Cm9', 'C Eb G Bb D'],
  ['CmMaj9', 'C Eb G B D'], ['Cadd9', 'C E G D'], ['Cadd2', 'C E G D'], ['Cmadd9', 'C Eb G D'], ['C9sus4', 'C F G Bb D'],
  ['C7b9', 'C E G Bb Db'], ['C7#9', 'C E G Bb D#'], ['C7#11', 'C E G Bb F#'], ['C9#11', 'C E G Bb D F#'],
  ['Cmaj7#11', 'C E G B F#'], ['Cmaj9#11', 'C E G B D F#'], ['C11', 'C G Bb D F'], ['Cm11', 'C Eb G Bb D F'],
  ['Cm7add11', 'C Eb G Bb F'], ['C13', 'C E G Bb D A'], ['Cmaj13', 'C E G B D A'], ['Cm13', 'C Eb G Bb D A'],
  ['C13b9', 'C E G Bb Db A'], ['C13#11', 'C E G Bb D F# A'], ['C7b13', 'C E Bb Ab'], ['C7b9b13', 'C E G Bb Db Ab'],
  ['C7#9#11', 'C E G Bb D# F#'], ['C7b9#11', 'C E G Bb Db F#'], ['C9#5', 'C E G# Bb D'], ['C7#5b9', 'C E G# Bb Db'],
  ['C7no5', 'C E Bb'], ['Cm#5', 'C Eb G#'], ['Cm7#5', 'C Eb G# Bb'], ['Cm9b5', 'C Eb Gb Bb D'],
]

describe('chord symbols — every accepted family', () => {
  for (const [sym, tones] of CHORDS)
    it(`${sym} is ${tones}`, () => {
      expect(chordTones(sym)?.join(' ')).toBe(tones)
    })
  it('spells on awkward roots without collapsing the spelling', () => {
    expect(chordTones('F#')?.join(' ')).toBe('F# A# C#')
    expect(chordTones('Gb')?.join(' ')).toBe('Gb Bb Db')
    expect(chordTones('Dbm')?.join(' ')).toBe('Db Fb Ab')
    expect(chordTones('B#aug')?.join(' ')).toBe('B# D## F###')
    expect(chordTones('Cbdim7')?.join(' ')).toBe('Cb Ebb Gbb Bbbb')
    expect(chordTones('G#aug')?.join(' ')).toBe('G# B# D##')
  })
  it('puts the bass first: rotated when it is a chord tone, added when it is not', () => {
    expect(chordTones('C/E')?.join(' ')).toBe('E G C')
    expect(chordTones('C/F#')?.join(' ')).toBe('F# C E G')
    expect(chordTones('Cm7/G')?.join(' ')).toBe('G Bb C Eb')
    expect(readChord('C/E')).toMatchObject({ kind: 'chord', bass: { letter: 'E', acc: 0 } })
    // CONVENTIONS §3: an enharmonic bass is the chord tone, spelled as the bass (tonal: Bb F# A# C#).
    expect(chordTones('F#/Bb')?.join(' ')).toBe('Bb C# F#')
    // CONVENTIONS §3: an extension in the bass moves to the front once (tonal: D C E G Bb D).
    expect(chordTones('C9/D')?.join(' ')).toBe('D C E G Bb')
    expect(chordTones('C6/9')?.join(' ')).toBe('C E G A D')
  })
  it('keeps ambiguity: C2 and C7alt are ambiguous, and no tones are stated', () => {
    expect(readChord('C2')).toMatchObject({ kind: 'ambiguous', readings: AMBIGUOUS['2'] })
    expect(readChord('C7alt').kind).toBe('ambiguous')
    expect(chordTones('C2')).toBeNull()
    expect(inChord('D', 'C2')).toBeNull()
  })
  it('refuses unsupported input rather than guessing', () => {
    for (const s of ['', 'H7', 'Cfoo', 'C7(b9,#11)', 'N.C.', 'Cmi'] as const) expect(readChord(s).kind).toBe('unsupported')
  })
  it('knows membership by pitch class and the member by interval', () => {
    expect(inChord('D#', 'B')).toBe(true)
    expect(inChord('Eb', 'B')).toBe(true)
    expect(inChord('E', 'B')).toBe(false)
    expect(memberOf('Eb', 'Cm')).toBe('3m')
    expect(memberOf('D#', 'B')).toBe('3M')
  })
})

describe('scales, brightness, degrees', () => {
  it('spells the modes on a tonic', () => {
    expect(scaleNotes('C', 'phrygian')?.join(' ')).toBe('C Db Eb F G Ab Bb')
    expect(scaleNotes('B', 'aeolian')?.join(' ')).toBe('B C# D E F# G A')
    expect(scaleNotes('F#', 'dorian')?.join(' ')).toBe('F# G# A B C# D# E')
    expect(scaleNotes('C', 'harmonic minor')?.join(' ')).toBe('C D Eb F G Ab B')
  })
  it('orders brightness Lydian → Locrian, each step one flat more', () => {
    expect(BRIGHTNESS).toEqual(['lydian', 'ionian', 'mixolydian', 'dorian', 'aeolian', 'phrygian', 'locrian'])
    expect(brightnessSteps('ionian', 'aeolian')).toBe(3)
    expect(brightnessSteps('dorian', 'ionian')).toBe(-2)
    expect(brightnessSteps('ionian', 'harmonic minor')).toBeNull()
    for (let i = 0; i + 1 < BRIGHTNESS.length; i++) {
      const a = scaleNotes('C', BRIGHTNESS[i])!.map((n) => pc(n)!)
      const b = scaleNotes('C', BRIGHTNESS[i + 1])!.map((n) => pc(n)!)
      expect(a.filter((x, k) => x !== b[k]).length).toBe(1)
    }
  })
  it('names degrees against the major scale on the tonic', () => {
    expect(degree('C', 'Bb')?.numeral).toBe('bVII')
    expect(degree('C', 'Db')?.numeral).toBe('bII')
    expect(degree('C', 'F#')?.numeral).toBe('#IV')
    expect(degree('G', 'B')?.numeral).toBe('III')
    expect(degree('G', 'C')?.numeral).toBe('IV')
    expect(degree('B', 'F#')?.numeral).toBe('V')
    expect(degree('C', 'Cb')?.numeral).toBe('bI')
  })
})

describe('the Creep reference path, re-derived', () => {
  it('D on G, D♯ on B, E on C, E♭ on Cm, D on G', () => {
    expect(inChord('D', 'G')).toBe(true)
    expect(inChord('D#', 'B')).toBe(true)
    expect(inChord('E', 'C')).toBe(true)
    expect(inChord('Eb', 'Cm')).toBe(true)
    expect([signed('D', 'D#'), signed('D#', 'E'), signed('E', 'Eb'), signed('Eb', 'D')]).toEqual([1, 1, -1, -1])
    // Two outside chords, one pitch spelled two ways.
    expect(pc('D#')).toBe(pc('Eb'))
  })
})
