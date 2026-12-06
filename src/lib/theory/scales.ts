/**
 * The conventions layer, part 2: scales, the brightness order of the modes,
 * and scale degrees.
 *
 * "Two steps darker" means two places along BRIGHTNESS, each of which
 * flattens exactly one degree — the order is a convention and it is written
 * down here once (CONVENTIONS.md §5); the engine's interchange ranking and the
 * notes writer both read this table.
 */

import { above } from './interval.ts'
import { between } from './interval.ts'
import { parseNote, pcOf, spell, type Spelled } from './pitch.ts'

export const MODE_NAMES = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian'] as const
export type Mode = (typeof MODE_NAMES)[number]

/** Brightest first; each step down flattens one more degree. */
export const BRIGHTNESS: readonly Mode[] = ['lydian', 'ionian', 'mixolydian', 'dorian', 'aeolian', 'phrygian', 'locrian']

/** Every scale the engine reads a chord against, as intervals above the tonic. */
export const SCALES: Readonly<Record<string, string[]>> = {
  ionian: ['1P', '2M', '3M', '4P', '5P', '6M', '7M'],
  dorian: ['1P', '2M', '3m', '4P', '5P', '6M', '7m'],
  phrygian: ['1P', '2m', '3m', '4P', '5P', '6m', '7m'],
  lydian: ['1P', '2M', '3M', '4A', '5P', '6M', '7M'],
  mixolydian: ['1P', '2M', '3M', '4P', '5P', '6M', '7m'],
  aeolian: ['1P', '2M', '3m', '4P', '5P', '6m', '7m'],
  locrian: ['1P', '2m', '3m', '4P', '5d', '6m', '7m'],
  'harmonic minor': ['1P', '2M', '3m', '4P', '5P', '6m', '7M'],
  'melodic minor': ['1P', '2M', '3m', '4P', '5P', '6M', '7M'],
  'harmonic major': ['1P', '2M', '3M', '4P', '5P', '6m', '7M'],
}

/** The spelled notes of a scale on a tonic, or null when either is unknown. */
export function scaleNotes(tonic: string, name: string): string[] | null {
  const t = parseNote(tonic)
  const ivs = SCALES[name.toLowerCase()]
  if (!t || !ivs) return null
  return ivs.map((iv) => spell(above(t, iv)!))
}

/** Pitch classes of a scale, for membership. */
export function scalePcs(tonic: string, name: string): Set<number> | null {
  const notes = scaleNotes(tonic, name)
  return notes ? new Set(notes.map((n) => pcOf(parseNote(n)!))) : null
}

/**
 * Places along BRIGHTNESS from one mode to another: positive is darker. Null
 * when either is not one of the seven modes.
 */
export function brightnessSteps(from: string, to: string): number | null {
  const a = BRIGHTNESS.indexOf(from.toLowerCase() as Mode)
  const b = BRIGHTNESS.indexOf(to.toLowerCase() as Mode)
  return a < 0 || b < 0 ? null : b - a
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

export interface Degree {
  /** 1–7, by letter. */
  number: number
  /** Against the major scale on the tonic: −1 for ♭, +1 for ♯. */
  alteration: number
  /** `bVII`, `#IV`, `V` — uppercase, no quality. */
  numeral: string
  /** 0–11 above the tonic. */
  semitones: number
}

/**
 * Where a root sits above a tonic, by letter and alteration against the major
 * scale — the Roman-numeral convention every analysis in the corpus uses.
 */
export function degree(tonic: string | Spelled, root: string | Spelled): Degree | null {
  const iv = between(tonic, root)
  if (!iv) return null
  const number = ((iv.number - 1) % 7) + 1
  const major = [0, 2, 4, 5, 7, 9, 11][number - 1] + (iv.number > 7 ? 12 : 0)
  let alteration = iv.semitones - major
  if (alteration > 6) alteration -= 12
  if (alteration < -6) alteration += 12
  const acc = alteration < 0 ? 'b'.repeat(-alteration) : '#'.repeat(alteration)
  return { number, alteration, numeral: acc + ROMAN[number - 1], semitones: ((iv.semitones % 12) + 12) % 12 }
}

/** Circle-of-fifths distance between two pitch classes, 0–6. */
export function fifthsApart(a: number, b: number): number {
  const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]
  const d = Math.abs(FIFTHS.indexOf(((a % 12) + 12) % 12) - FIFTHS.indexOf(((b % 12) + 12) % 12))
  return Math.min(d, 12 - d)
}
