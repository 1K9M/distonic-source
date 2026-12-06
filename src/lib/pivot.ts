import { Note } from 'tonal'
import { analyseChord } from './analysis.ts'
import type { AnalysedChord } from './analysis.ts'
import { centreNotes } from './key.ts'
import type { TonalCentre } from './types'

/**
 * Pivot chords at a modulation.
 *
 * When a song changes key, one chord usually belongs to both keys at once and
 * acts as the hinge: it is heard in the old key and reinterpreted in the new
 * one. That chord is the modulation. Marking it turns "the bridge is in Eb"
 * into "here is the bar where it stopped being C", which is the thing you
 * actually want to see on the page.
 *
 * Not every modulation has one. A direct (or "phrase") modulation just lands in
 * the new key with nothing shared, and that is worth saying explicitly rather
 * than leaving a gap where a pivot would be.
 */

export interface Pivot {
  from: TonalCentre
  to: TonalCentre
  /** How the chord reads in the outgoing key, e.g. "IV". */
  fromNumeral: string
  /** How the same chord reads in the incoming key, e.g. "I". */
  toNumeral: string
  /** No chord belonged to both keys — the change is abrupt. */
  direct: boolean
}

/** How far either side of the seam to look for a chord shared by both keys. */
const LOOK_BACK = 4
const LOOK_FORWARD = 2

function isDiatonicTo(symbol: string, centre: TonalCentre): boolean {
  const scale = new Set(centreNotes(centre).map((n) => Note.chroma(n)!))
  const a = analyseChord(symbol, centre)
  return a.notes.length > 0 && a.notes.every((n) => scale.has(Note.chroma(n)!))
}

/**
 * Annotate the chord at each modulation seam. Returns a new array; the input
 * is not mutated.
 */
export function markPivots(chords: AnalysedChord[]): AnalysedChord[] {
  if (chords.length === 0) return chords
  const pivots = new Map<number, Pivot>()

  // Section boundaries, in playing order.
  const seams: { index: number; from: TonalCentre; to: TonalCentre }[] = []
  for (let i = 1; i < chords.length; i++) {
    const prev = chords[i - 1]
    const cur = chords[i]
    if (cur.occurrence.sectionIndex === prev.occurrence.sectionIndex) continue
    if (cur.centre.tonic === prev.centre.tonic && cur.centre.mode === prev.centre.mode) continue
    seams.push({ index: i, from: prev.centre, to: cur.centre })
  }

  for (const seam of seams) {
    const start = Math.max(0, seam.index - LOOK_BACK)
    const end = Math.min(chords.length, seam.index + LOOK_FORWARD)

    // Prefer the latest chord before the seam that belongs to both keys: the
    // hinge is heard in the old key first and only reinterpreted afterwards.
    let found = -1
    for (let i = seam.index - 1; i >= start; i--) {
      if (isDiatonicTo(chords[i].symbol, seam.from) && isDiatonicTo(chords[i].symbol, seam.to)) {
        found = i
        break
      }
    }
    if (found < 0) {
      for (let i = seam.index; i < end; i++) {
        if (isDiatonicTo(chords[i].symbol, seam.from) && isDiatonicTo(chords[i].symbol, seam.to)) {
          found = i
          break
        }
      }
    }

    if (found >= 0) {
      pivots.set(found, {
        from: seam.from,
        to: seam.to,
        fromNumeral: analyseChord(chords[found].symbol, seam.from).romanNumeral,
        toNumeral: analyseChord(chords[found].symbol, seam.to).romanNumeral,
        direct: false,
      })
    } else {
      // Nothing shared: the key just changes. Mark the arrival so the seam is
      // still visible rather than silently absent.
      pivots.set(seam.index, {
        from: seam.from,
        to: seam.to,
        fromNumeral: analyseChord(chords[seam.index].symbol, seam.from).romanNumeral,
        toNumeral: chords[seam.index].romanNumeral,
        direct: true,
      })
    }
  }

  if (pivots.size === 0) return chords
  return chords.map((c, i) => (pivots.has(i) ? { ...c, pivot: pivots.get(i) } : c))
}
