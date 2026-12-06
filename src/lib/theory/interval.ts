/**
 * The exact layer, part 2: named intervals between two spelled notes.
 *
 * Named the way a musician writes them — `m3`, `P5`, `A4`, `d7` — and always
 * ascending and simple, the convention tonal also uses, so the two can be
 * checked against each other entry by entry (CONVENTIONS.md §2). A unison
 * whose quality would be diminished is the diminished octave above instead:
 * C up to C♭ is a d8 of 11 semitones, never a "d1 of −1".
 */

import { letterSteps, parseNote, spellAbove, type Spelled, upward } from './pitch.ts'

export type Quality = 'P' | 'M' | 'm' | 'A' | 'd' | 'AA' | 'dd'

export interface Interval {
  /** 1–7, or 8–9 for the few that would otherwise have a negative size (see above). */
  number: number
  quality: Quality
  /** Ascending size, 0–12 (B♯ above C is 12; E up to F♭ is 0). */
  semitones: number
  /** `m3`, `P5`, `A4`. */
  name: string
}

const PERFECT = new Set([1, 4, 5, 8])
/** Semitones of the major or perfect interval on each generic number. */
const BASE: Record<number, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 }

function quality(number: number, diff: number): Quality | null {
  if (PERFECT.has(number)) return ({ [-2]: 'dd', [-1]: 'd', 0: 'P', 1: 'A', 2: 'AA' } as Record<number, Quality>)[diff] ?? null
  return ({ [-3]: 'dd', [-2]: 'd', [-1]: 'm', 0: 'M', 1: 'A', 2: 'AA' } as Record<number, Quality>)[diff] ?? null
}

/** The ascending simple interval from one spelled note to another, or null past doubly altered. */
export function between(from: Spelled | string, to: Spelled | string): Interval | null {
  const a = typeof from === 'string' ? parseNote(from) : from
  const b = typeof to === 'string' ? parseNote(to) : to
  if (!a || !b) return null
  const steps = letterSteps(a.letter, b.letter)
  const simple = steps + 1
  const raw = upward(spellName(a), spellName(b))
  let diff = raw - BASE[simple]
  // Normalise into −6…+5 around the major/perfect size.
  diff = ((((diff + 6) % 12) + 12) % 12) - 6
  const q = quality(simple, diff)
  if (!q) return null
  let semitones = BASE[simple] + diff
  let number = simple
  if (semitones < 0) {
    number += 7
    semitones += 12
  }
  return { number, quality: q, semitones, name: `${q}${number}` }
}

function spellName(n: Spelled): string {
  return n.letter + (n.acc > 0 ? '#'.repeat(n.acc) : 'b'.repeat(-n.acc))
}

const NAME_RE = /^(dd|AA|P|M|m|A|d)(\d{1,2})$/
const TONAL_RE = /^(\d{1,2})(dd|AA|P|M|m|A|d)$/

/** Read `m3` or tonal's `3m`; compound numbers fold to simple for spelling. */
export function parseInterval(name: string): { steps: number; semitones: number; number: number; quality: Quality } | null {
  const m = NAME_RE.exec(name) ?? (TONAL_RE.exec(name) ? [name, TONAL_RE.exec(name)![2], TONAL_RE.exec(name)![1]] : null)
  if (!m) return null
  const quality = m[1] as Quality
  const number = Number(m[2])
  if (number < 1 || number > 15) return null
  const simple = ((number - 1) % 7) + 1
  const perfect = PERFECT.has(simple)
  const offsets: Record<string, number> = perfect ? { dd: -2, d: -1, P: 0, A: 1, AA: 2 } : { dd: -3, d: -2, m: -1, M: 0, A: 1, AA: 2 }
  const off = offsets[quality]
  if (off === undefined) return null
  return { steps: number - 1, semitones: BASE[simple] + off + 12 * Math.floor((number - 1) / 7), number, quality }
}

/** The note an interval above `root` spells: C + `m3` is E♭. */
export function above(root: Spelled, name: string): Spelled | null {
  const iv = parseInterval(name)
  if (!iv) return null
  return spellAbove(root, iv.steps, iv.semitones)
}
