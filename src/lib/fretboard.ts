import { Note } from 'tonal'

/**
 * Fretboard geometry. Strings are listed low-to-high, which is the order they
 * get drawn bottom-to-top, matching how you look at the neck in your lap.
 */

export interface Tuning {
  id: string
  name: string
  /** Scientific pitch, low string first. */
  strings: string[]
}

export const TUNINGS: Tuning[] = [
  { id: 'e-standard', name: 'E standard', strings: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { id: 'eb-standard', name: 'Eb standard', strings: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
  { id: 'drop-d', name: 'Drop D', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { id: 'drop-c', name: 'Drop C', strings: ['C2', 'G2', 'C3', 'F3', 'A3', 'D4'] },
]

export const FRET_COUNT = 15

/** Frets that get an inlay dot; 12 gets two. */
export const INLAYS = [3, 5, 7, 9, 12, 15]

export interface FretPosition {
  string: number // 0 = lowest
  fret: number // 0 = open
  chroma: number
  /** Spelled to match whatever scale asked for it, so you read Eb not D#. */
  name: string
}

const SEMITONE_INTERVALS = [
  '1P', '2m', '2M', '3m', '3M', '4P', '5d', '5P', '6m', '6M', '7m', '7M',
  '8P', '9m', '9M', '10m',
]

/**
 * Every position on the neck, with each pitch class spelled the way the given
 * note pool spells it. Spelling matters: a player reading "D#" in a flat key
 * has to translate, and translation is friction.
 */
export function fretPositions(tuning: Tuning, spellingPool: string[]): FretPosition[] {
  const spelling = new Map<number, string>()
  for (const n of spellingPool) {
    const c = Note.chroma(n)
    if (c !== undefined && !spelling.has(c)) spelling.set(c, Note.pitchClass(n))
  }

  const out: FretPosition[] = []
  tuning.strings.forEach((open, string) => {
    const openChroma = Note.chroma(open)!
    for (let fret = 0; fret <= FRET_COUNT; fret++) {
      const chroma = (openChroma + fret) % 12
      const fallback = Note.pitchClass(
        Note.transpose(open, SEMITONE_INTERVALS[fret] ?? '1P'),
      )
      out.push({ string, fret, chroma, name: spelling.get(chroma) ?? fallback })
    }
  })
  return out
}

export function tuningById(id: string): Tuning {
  return TUNINGS.find((t) => t.id === id) ?? TUNINGS[0]
}
