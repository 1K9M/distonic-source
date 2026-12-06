import { Note } from 'tonal'
import type { Tuning } from './fretboard'

/**
 * A playable shape on the neck.
 *
 * The detail panel previously showed every position of every chord tone, which
 * answers "where could I put my fingers" but not "what does this chord sound
 * like". Audio needs the second question answered: one fret per string, in a
 * register, with whatever doubling the shape happens to produce.
 */

export interface Voicing {
  /** Fret per string, low to high. `null` means the string is not sounded. */
  frets: (number | null)[]
  /** Scientific pitches actually sounded, low to high. */
  pitches: string[]
  /** Lowest fret used, ignoring open strings. */
  position: number
  /** Human label, e.g. "open" or "5th position". */
  label: string
}

const MAX_SPAN = 4 // frets a hand covers without shifting
const MIN_STRINGS = 3

function chromaOf(n: string) {
  return Note.chroma(n)!
}

/** The pitch sounded at a given string and fret. */
export function pitchAt(tuning: Tuning, string: number, fret: number): string {
  const midi = Note.midi(tuning.strings[string])!
  return Note.fromMidi(midi + fret)
}

/**
 * Find playable shapes for a chord, best first.
 *
 * "Best" means: sounds the root lowest, uses more strings, sits lower on the
 * neck, and spans fewer frets. Deliberately simple — a full voicing model is a
 * separate project, and this only has to be right enough that what you hear is
 * what the diagram shows.
 */
export function findVoicings(
  tuning: Tuning,
  chordNotes: string[],
  maxFret = 12,
): Voicing[] {
  if (chordNotes.length === 0) return []
  const wanted = new Set(chordNotes.map(chromaOf))
  const rootChroma = chromaOf(chordNotes[0])
  const out: Voicing[] = []

  for (let base = 0; base <= maxFret; base++) {
    // Per string, the frets in this window that land on a chord tone. Open
    // strings are always available, which is what makes open shapes possible.
    const choices: (number | null)[][] = tuning.strings.map((open, s) => {
      const openChroma = Note.chroma(open)!
      const options: (number | null)[] = [null]
      for (let f = base; f < base + MAX_SPAN; f++) {
        if (f > maxFret + MAX_SPAN) break
        if (wanted.has((openChroma + f) % 12)) options.push(f)
      }
      if (base > 0 && wanted.has(openChroma % 12)) options.push(0)
      void s
      return options
    })

    // Enumerate combinations. Six strings, few options each — small enough.
    const build = (s: number, acc: (number | null)[]) => {
      if (out.length > 400) return
      if (s === tuning.strings.length) {
        const sounded = acc.filter((f) => f !== null).length
        if (sounded < MIN_STRINGS) return
        // No gaps in the middle: a muted string between two sounded ones is
        // playable but rarely what a diagram means.
        const first = acc.findIndex((f) => f !== null)
        const last = acc.length - 1 - [...acc].reverse().findIndex((f) => f !== null)
        for (let i = first; i <= last; i++) if (acc[i] === null) return

        const pitches = acc
          .map((f, i) => (f === null ? null : pitchAt(tuning, i, f)))
          .filter((p): p is string => p !== null)
        const chromas = new Set(pitches.map(chromaOf))
        // Every chord tone has to be present, or it is a different chord.
        for (const w of wanted) if (!chromas.has(w)) return
        const lowest = pitches[0]
        out.push({
          frets: [...acc],
          pitches,
          position: Math.min(...acc.filter((f): f is number => f !== null && f > 0), 99),
          label: '',
          // score is attached below
          ...( { rootInBass: chromaOf(lowest) === rootChroma } as object),
        } as Voicing)
        return
      }
      for (const f of choices[s]) build(s + 1, [...acc, f])
    }
    build(0, [])
    if (out.length > 400) break
  }

  const scored = out.map((v) => {
    const sounded = v.frets.filter((f) => f !== null).length
    const rootInBass = chromaOf(v.pitches[0]) === rootChroma
    const used = v.frets.filter((f): f is number => f !== null && f > 0)
    const span = used.length ? Math.max(...used) - Math.min(...used) : 0
    const lowest = used.length ? Math.min(...used) : 0
    return {
      v,
      score: (rootInBass ? 100 : 0) + sounded * 10 - span * 4 - lowest * 1.5,
    }
  })

  scored.sort((a, b) => b.score - a.score)

  // Distinct shapes only.
  const seen = new Set<string>()
  const result: Voicing[] = []
  for (const { v } of scored) {
    const key = v.frets.join(',')
    if (seen.has(key)) continue
    seen.add(key)
    const used = v.frets.filter((f): f is number => f !== null && f > 0)
    const pos = used.length ? Math.min(...used) : 0
    // "Open" is not "lowest fretted note is 0" — an open E is 0,2,2,1,0,0 and
    // its lowest *fretted* note is 1. It means: uses open strings, and sits in
    // first position.
    const hasOpenString = v.frets.some((f) => f === 0)
    const highest = used.length ? Math.max(...used) : 0
    // The label is the fret pattern itself — `x02210`, the way a guitarist
    // writes a shape. Position-and-bass was tried and was worse: six voicings
    // of Am all sit in second position with A in the bass, so every button read
    // "2nd pos · A" and told you nothing about which shape you were choosing.
    void hasOpenString
    void highest
    // How a guitarist writes a shape: run the digits together while they are
    // single digits, and space them out once any fret reaches 10. Letters for
    // the tenth fret upward ("dbaadd") are a compression nobody reads.
    const frets = v.frets.map((f) => (f === null ? 'x' : String(f)))
    const pattern = v.frets.some((f) => f !== null && f > 9) ? frets.join(' ') : frets.join('')
    result.push({ ...v, position: pos, label: pattern })
    if (result.length >= 6) break
  }
  return result
}
