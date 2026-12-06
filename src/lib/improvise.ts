import { Note, Scale } from 'tonal'
import type { ModeName, TonalCentre } from './types'

/**
 * What to play over a key, and which notes to be careful with.
 *
 * The neck already draws the key's seven notes. That answers "what fits" and
 * leaves the question a self-taught player actually has — *what do I play* —
 * to be inferred from a diagram. This names it.
 *
 * The pentatonic is the useful half of the advice. It is the same scale with
 * the two notes removed that carry the most obligation: in a major key the
 * fourth and the seventh, in a minor key the second and the sixth. Those are
 * not wrong notes, and calling them wrong would be a lie — they are the ones
 * that want to move somewhere, which is what makes them worth landing on
 * deliberately and worth avoiding by accident.
 *
 * There is a catch, and hiding it would make this advice actively bad. In
 * every mode except Ionian and Aeolian, one of the two notes the pentatonic
 * drops is the note that *defines the mode* — Mixolydian's flat seventh,
 * Dorian's natural sixth, Lydian's sharp fourth, Phrygian's flat second. Play
 * the pentatonic over those and you are safe and you sound like nothing in
 * particular, because the one note carrying the colour is the one you left
 * out. So the advice names it rather than letting it be discovered.
 */

const PENTATONIC: Partial<Record<ModeName, 'major' | 'minor'>> = {
  ionian: 'major',
  lydian: 'major',
  mixolydian: 'major',
  aeolian: 'minor',
  dorian: 'minor',
  phrygian: 'minor',
  // Locrian has no stable pentatonic worth naming: its fifth is diminished,
  // so the shape that makes a pentatonic safe is the thing it is missing.
}

export interface ImproviseAdvice {
  /** The seven notes of the key — the ones already lit on the neck. */
  scale: string[]
  /** The safer subset, or null where the mode has none worth naming. */
  pentatonic: { kind: 'major' | 'minor'; tonic: string; notes: string[] } | null
  /** The two the pentatonic leaves out. Not wrong — the ones that pull. */
  careful: string[]
  /**
   * The note that makes this mode itself, when the pentatonic drops it.
   * Null for Ionian and Aeolian, which have no colour note to lose.
   */
  characteristic: string | null
}

/** Which scale degree carries the mode's identity, 0-indexed. */
const COLOUR_DEGREE: Partial<Record<ModeName, number>> = {
  lydian: 3, // the sharp fourth
  mixolydian: 6, // the flat seventh
  dorian: 5, // the natural sixth
  phrygian: 1, // the flat second
}

export function improviseOver(centre: TonalCentre): ImproviseAdvice {
  const scale = Scale.get(`${centre.tonic} ${centre.mode}`).notes
  const kind = PENTATONIC[centre.mode]
  const none = { scale, pentatonic: null, careful: [], characteristic: null }
  if (!kind || scale.length === 0) return none

  const notes = Scale.get(`${centre.tonic} ${kind} pentatonic`).notes
  if (notes.length === 0) return none

  const inPentatonic = new Set(notes.map((n) => Note.chroma(n)))
  const careful = scale.filter((n) => !inPentatonic.has(Note.chroma(n)))

  const degree = COLOUR_DEGREE[centre.mode]
  const colour = degree === undefined ? null : (scale[degree] ?? null)

  return {
    scale,
    pentatonic: { kind, tonic: centre.tonic, notes },
    careful,
    // Only when the pentatonic actually loses it — otherwise there is nothing
    // to warn about and saying so would be noise.
    characteristic: colour && careful.includes(colour) ? colour : null,
  }
}
