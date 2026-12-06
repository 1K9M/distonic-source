/**
 * Degrees to chords, in any key (phase 75, §2). `I IV V I` in G is
 * `G C D G`; `I IV iv I` is `G C Cm G`; `I bVII IV I` is `G F C G`;
 * `ii7 V7 I` is `Am7 D7 G`. Upper case major, lower case minor, an
 * accidental before the degree, an extension after it. The same spelling
 * feeds the player, the fretboard diff and the quiz, so a page never
 * writes a chord symbol by hand.
 */

import { Chord, Note } from 'tonal'
import { stackPitches } from '../audio.ts'

/** Semitones above the tonic for each degree of the major scale. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7 }

/** Keys the quiz draws from: guitar-friendly, open shapes. */
export const QUIZ_KEYS = ['C', 'G', 'D', 'A', 'E', 'F'] as const

export interface Spelled {
  degree: string
  symbol: string
  root: string
  /** Pitch classes, root first. */
  notes: string[]
  /** Pitches with octaves, for the audio engine. */
  pitches: string[]
}

/** One degree in one key, or null for a bar line. */
export function spellDegree(degree: string, key: string): Spelled | null {
  if (degree === '|') return null
  const m = /^([b#]?)([ivIV]+)(.*)$/.exec(degree)
  if (!m) throw new Error(`not a degree: ${degree}`)
  const [, acc, roman, ext] = m
  const n = ROMAN[roman.toLowerCase()]
  if (!n) throw new Error(`not a degree: ${degree}`)
  const minor = roman === roman.toLowerCase()
  const shift = MAJOR[n - 1] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0)
  const root = spellRoot(key, shift, acc)
  const symbol = `${root}${minor ? 'm' : ''}${ext}`
  const notes = Chord.get(symbol).notes
  if (notes.length === 0) throw new Error(`no chord for ${symbol}`)
  return { degree, symbol, root, notes, pitches: stackPitches(notes) }
}

/**
 * The root's spelling follows the key: a flat degree keeps a flat name
 * (Bb in C, not A#), a sharp one a sharp, and the rest take the major
 * scale's own letters.
 */
function spellRoot(key: string, semitones: number, acc: string): string {
  const chroma = (Note.chroma(key)! + semitones + 12) % 12
  const sharps = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const flats = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
  if (acc === 'b') return flats[chroma]
  if (acc === '#') return sharps[chroma]
  // Diatonic: prefer the name the key's scale uses; F major has a Bb, G major an F#.
  const flatKey = key.includes('b') || key === 'F'
  return (flatKey ? flats : sharps)[chroma]
}

export function spell(degrees: string[], key: string): (Spelled | null)[] {
  return degrees.map((d) => spellDegree(d, key))
}

/** Symbols only, bar lines dropped — what a chip row shows. */
export function symbols(degrees: string[], key: string): string[] {
  return spell(degrees, key).flatMap((s) => (s ? [s.symbol] : []))
}

/**
 * A key-lift's second half is the same loop a step up: spelled in the
 * lifted key, after the bar line.
 */
export function spellLift(degrees: string[], key: string, liftBy: number): (Spelled | null)[] {
  const bar = degrees.indexOf('|')
  if (bar < 0) return spell(degrees, key)
  const up = Note.transpose(key, liftBy === 1 ? '2m' : '2M')
  return [...spell(degrees.slice(0, bar), key), null, ...spell(degrees.slice(bar + 1), Note.simplify(up))]
}

/** The scale-degree names (`b6`, `#4`, `7`) as notes in a key, for lighting the fretboard. */
export function toneNotes(tones: string[], key: string): string[] {
  return tones.map((t) => {
    const m = /^([b#]?)([1-7])$/.exec(t)
    if (!m) return t
    const shift = MAJOR[Number(m[2]) - 1] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0)
    return spellRoot(key, shift, m[1])
  })
}

/** The major scale of the key, for the fretboard's scale layer. */
export function keyScale(key: string): string[] {
  return MAJOR.map((s) => spellRoot(key, s, ''))
}

/** The natural minor scale on `key` (2026-10-04, for a concept shown in a minor key): its 3rd, 6th and 7th keep flat names. */
export function minorScale(key: string): string[] {
  return [0, 2, 3, 5, 7, 8, 10].map((s, i) => spellRoot(key, s, i === 2 || i === 5 || i === 6 ? 'b' : ''))
}
