/**
 * The exact layer, part 1: spelled notes and the distances between them.
 *
 * A note is a letter plus an accidental count, never a number — "D♯" and "E♭"
 * are the same key on a piano and different notes in a sentence, and the
 * song-notes writer says which one a chord spells (theory/CONVENTIONS.md §1).
 * Nothing here imports tonal: tonal is the independent check this layer is
 * tested against (theory/__tests__/crosscheck.test.ts), so it cannot also be
 * the implementation.
 */

export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'

export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

/** Pitch class of each natural. */
export const NATURAL_PC: Readonly<Record<Letter, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export interface Spelled {
  letter: Letter
  /** Sharps positive, flats negative: C♯ is +1, B♭♭ is −2. */
  acc: number
}

const NOTE_RE = /^([A-G])((?:#|♯|x|𝄪|b|♭|𝄫)*)$/u

/**
 * Read a note name: `C`, `C#`, `Db`, `F##`, `Cx`, `Bbb`, `E♭`, `D♯`. Returns
 * null for anything else — an octave number, a chord suffix, an empty string.
 * The letter is uppercase only: a lone `b` is a flat sign, never the note B.
 */
export function parseNote(name: string): Spelled | null {
  const m = NOTE_RE.exec(name.trim())
  if (!m) return null
  const letter = m[1] as Letter
  let acc = 0
  for (const ch of m[2]) {
    if (ch === '#' || ch === '♯') acc += 1
    else if (ch === 'x' || ch === '𝄪') acc += 2
    else if (ch === 'b' || ch === '♭') acc -= 1
    else if (ch === '𝄫') acc -= 2
  }
  return { letter, acc }
}

export const mod12 = (n: number) => ((n % 12) + 12) % 12

/** 0–11. B♯ is 0 and C♭ is 11: pitch classes wrap at the octave. */
export function pcOf(n: Spelled): number {
  return mod12(NATURAL_PC[n.letter] + n.acc)
}

/** Pitch class of a note name, or null when it is not one. */
export function pc(name: string): number | null {
  const n = parseNote(name)
  return n ? pcOf(n) : null
}

/** ASCII spelling, the engine's: `C#`, `Eb`, `F##`, `Bbb`. */
export function spell(n: Spelled): string {
  return n.letter + (n.acc > 0 ? '#'.repeat(n.acc) : 'b'.repeat(-n.acc))
}

/** Typographic spelling, for prose: `C♯`, `E♭`, `F♯♯`. */
export function pretty(n: Spelled | string): string {
  const s = typeof n === 'string' ? parseNote(n) : n
  if (!s) return String(n)
  return s.letter + (s.acc > 0 ? '♯'.repeat(s.acc) : '♭'.repeat(-s.acc))
}

/** Same pitch class, whatever the spelling. */
export function samePc(a: string, b: string): boolean {
  const x = pc(a)
  return x !== null && x === pc(b)
}

/** Same letter and accidental. */
export function sameSpelling(a: string, b: string): boolean {
  const x = parseNote(a)
  const y = parseNote(b)
  return !!x && !!y && x.letter === y.letter && x.acc === y.acc
}

function must(name: string): number {
  const p = pc(name)
  if (p === null) throw new Error(`not a note: ${name}`)
  return p
}

/** Semitones going up from `from` to `to`, 0–11. */
export function upward(from: string, to: string): number {
  return mod12(must(to) - must(from))
}

/**
 * The shorter way round, signed: −5…+6. The tritone is +6 — up — by
 * convention (CONVENTIONS.md §2), because it has no shorter way.
 */
export function signed(from: string, to: string): number {
  const u = upward(from, to)
  return u > 6 ? u - 12 : u
}

/** Size of the shorter way round, 0–6. */
export function shortest(from: string, to: string): number {
  return Math.abs(signed(from, to))
}

/** Letter steps going up from one letter to another, 0–6. */
export function letterSteps(from: Letter, to: Letter): number {
  return (LETTERS.indexOf(to) - LETTERS.indexOf(from) + 7) % 7
}

/**
 * The note `steps` letters above `from` whose pitch class is `semitones` above
 * it: the spelling an interval implies. C + (2 letters, 3 semitones) is E♭.
 */
export function spellAbove(from: Spelled, steps: number, semitones: number): Spelled {
  const letter = LETTERS[(LETTERS.indexOf(from.letter) + ((steps % 7) + 7)) % 7]
  const target = mod12(pcOf(from) + semitones)
  let acc = mod12(target - NATURAL_PC[letter])
  if (acc > 6) acc -= 12
  return { letter, acc }
}
