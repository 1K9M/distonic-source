/**
 * Exact arithmetic on two chords' tones: what each tone of one chord does to
 * reach the next — holds, is respelled, or moves by a stated number of
 * semitones in a stated direction.
 *
 * This is the smallest account of the change, not a claim about any voicing
 * (CONVENTIONS.md §6): every tone goes to the nearest tone of the next chord;
 * ties go to the same chord member (root to root, third to third), then down.
 * It is the one implementation behind the liner payload's voice-leading, the
 * chord-tone paths and the notes checker.
 */

import { parseNote, pcOf, signed, spell, type Spelled } from './pitch.ts'

export interface ToneMove {
  from: string
  to: string
  /** −6…+6; 0 is a hold. */
  semitones: number
  /** Same pitch class, different spelling (D♯ held as E♭). */
  respelled: boolean
}

/**
 * Each tone of `a` to its nearest tone in `b`. `maxStep` drops moves larger
 * than that many semitones (a tone that leaps has no nearest neighbour worth
 * naming). Tones that cannot be read are skipped.
 */
export function nearestMoves(a: string[], b: string[], maxStep = 6): ToneMove[] {
  const out: ToneMove[] = []
  const bs = b.map((n) => parseNote(n)).filter((n): n is Spelled => !!n)
  a.forEach((x, i) => {
    const sx = parseNote(x)
    if (!sx || bs.length === 0) return
    let best: { to: Spelled; d: number; same: boolean } | null = null
    bs.forEach((y, j) => {
      const d = signed(spell(sx), spell(y))
      const same = j === i
      if (
        !best ||
        Math.abs(d) < Math.abs(best.d) ||
        (Math.abs(d) === Math.abs(best.d) && same && !best.same) ||
        (Math.abs(d) === Math.abs(best.d) && same === best.same && d < best.d)
      )
        best = { to: y, d, same }
    })
    const b0 = best as { to: Spelled; d: number; same: boolean } | null
    if (!b0 || Math.abs(b0.d) > maxStep) return
    out.push({ from: spell(sx), to: spell(b0.to), semitones: b0.d, respelled: b0.d === 0 && (sx.letter !== b0.to.letter || sx.acc !== b0.to.acc) })
  })
  return out
}

/** Pitch-class identity for two spelled names. */
export function samePitch(a: string, b: string): boolean {
  const x = parseNote(a)
  const y = parseNote(b)
  return !!x && !!y && pcOf(x) === pcOf(y)
}
