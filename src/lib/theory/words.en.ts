/**
 * English words for exact values. A frame or pool entry never contains these
 * as text: the realiser inserts them from here, so "a semitone" can only
 * appear where a distance of one semitone was computed (CONVENTIONS.md §7).
 */

const SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** A distance by its size: "a semitone", "a whole tone", "three semitones", "a tritone". */
export function sizeWords(semitones: number): string {
  const n = Math.abs(semitones)
  if (n === 1) return 'a semitone'
  if (n === 2) return 'a whole tone'
  if (n === 6) return 'a tritone'
  return `${SMALL[n] ?? n} semitones`
}

/** "up" / "down" for a signed distance; empty for a hold. */
export function directionWord(semitones: number): string {
  return semitones > 0 ? 'up' : semitones < 0 ? 'down' : ''
}

const QUALITY: Record<string, string> = { P: 'perfect', M: 'major', m: 'minor', A: 'augmented', d: 'diminished', AA: 'doubly augmented', dd: 'doubly diminished' }
const NUMBER: Record<number, string> = { 1: 'unison', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'octave', 9: 'ninth', 11: 'eleventh', 13: 'thirteenth' }

/** "minor third" for `m3`. */
export function intervalWords(name: string): string {
  const m = /^(dd|AA|P|M|m|A|d)(\d{1,2})$/.exec(name)
  if (!m) return name
  return `${QUALITY[m[1]]} ${NUMBER[Number(m[2])] ?? `${m[2]}th`}`
}

/** A count, as a word up to twelve. */
export function countWord(n: number): string {
  return SMALL[n] ?? String(n)
}

/** Every phrase `sizeWords` can produce, for the checker. */
export const SIZE_PHRASES = [1, 2, 3, 4, 5, 6].map(sizeWords)
