/**
 * The two things that give a non-reader an intuition fastest.
 *
 * Teaching harmony to players who cannot read music converges, across a lot of
 * different traditions, on a small number of moves. Two of them the engine did
 * not have, and they are the two that answer "why does this *sound* like that"
 * rather than "what is this called":
 *
 * 1. **Brightness.** The modes lie on one axis, from Lydian at the bright end
 *    to Locrian at the dark, each a single note flatter than the last. Almost
 *    every borrowed chord in popular music is the same chord seen from a
 *    darker or brighter shade of the same key, and saying which direction it
 *    moved is more use than naming the parent mode.
 *
 * 2. **What actually moved.** A chord change is felt as voices moving, not as
 *    two labels in sequence. "Two notes stay where they are and one falls a
 *    semitone" is a physical description a player can hear and find on the
 *    neck, and it explains smoothness in a way a Roman numeral never does.
 *
 * Neither idea is mine and neither is anyone's in particular; both are
 * standard. What is here is the arithmetic, computed per chord.
 */

import { Note } from 'tonal'
import type { AnalysedChord } from './analysis'
import { BRIGHTNESS as ORDER } from './theory/scales.ts'
import type { ModeName, TonalCentre } from './types'

/**
 * The modes in one order, brightest first.
 *
 * Each step down flattens exactly one more degree, which is why the sequence
 * works as a dial rather than a list: moving one place darker is always the
 * same size of change. The order lives in theory/ (CONVENTIONS.md §5).
 */
export const BRIGHTNESS: readonly ModeName[] = ORDER

export interface Brightness {
  /** How many steps darker (positive) or brighter (negative) than the key. */
  steps: number
  /** The parallel mode this chord would be at home in. */
  mode: ModeName
  direction: 'darker' | 'brighter'
}

/**
 * Where a borrowed chord sits relative to the key it was borrowed into.
 *
 * Returns null when the chord is in the key, or when nothing it is diatonic to
 * is a parallel mode of this tonic — a genuinely chromatic chord has no shade
 * to be a shade of, and pretending otherwise would be a nicer sentence than
 * the truth.
 */
export function brightness(chord: AnalysedChord, centre: TonalCentre): Brightness | null {
  if (chord.isDiatonic || chord.borrowedFrom.length === 0) return null
  const here = BRIGHTNESS.indexOf(centre.mode)
  if (here < 0) return null

  let best: Brightness | null = null
  for (const parallel of chord.borrowedFrom) {
    const [tonic, name] = parallel.split(/\s+/)
    if (Note.chroma(tonic) !== Note.chroma(centre.tonic)) continue
    const there = BRIGHTNESS.indexOf(name?.toLowerCase() as ModeName)
    if (there < 0) continue
    const steps = there - here
    if (steps === 0) continue
    // The nearest shade is the one worth naming; a chord diatonic to several
    // parallel modes is best explained by the smallest move that reaches it.
    if (!best || Math.abs(steps) < Math.abs(best.steps))
      best = {
        steps: Math.abs(steps),
        mode: name.toLowerCase() as ModeName,
        direction: steps > 0 ? 'darker' : 'brighter',
      }
  }
  return best
}

export interface VoiceLeading {
  /** Pitch classes held from the previous chord. */
  common: string[]
  /** Voices that move, with the distance in semitones and the direction. */
  moves: { from: string; to: string; semitones: number }[]
  /** The largest single move, which is what makes a change feel abrupt. */
  largest: number
  /** True when nothing moves more than a whole tone. */
  smooth: boolean
}

/**
 * What moves between two chords, and what stays.
 *
 * Each note of the new chord is paired with the nearest note of the old one,
 * which is not a claim about how anybody voiced it — it is the smallest
 * account of the change, and it matches what the ear picks out.
 */
export function voiceLeading(prev: AnalysedChord, chord: AnalysedChord): VoiceLeading | null {
  const from = prev.notes.map((n) => Note.pitchClass(n))
  const to = chord.notes.map((n) => Note.pitchClass(n))
  if (from.length === 0 || to.length === 0) return null

  const fromChroma = new Set(from.map((n) => Note.chroma(n)))
  const common = to.filter((n) => fromChroma.has(Note.chroma(n)))

  const moves: VoiceLeading['moves'] = []
  for (const n of to) {
    if (fromChroma.has(Note.chroma(n))) continue
    let nearest: { from: string; semitones: number } | null = null
    for (const f of from) {
      if (to.some((t) => Note.chroma(t) === Note.chroma(f))) continue
      const a = Note.chroma(f)
      const b = Note.chroma(n)
      if (a === undefined || b === undefined) continue
      const raw = Math.abs(a - b)
      const d = Math.min(raw, 12 - raw)
      if (!nearest || d < nearest.semitones) nearest = { from: f, semitones: d }
    }
    if (nearest) moves.push({ from: nearest.from, to: n, semitones: nearest.semitones })
  }

  const largest = moves.reduce((m, v) => Math.max(m, v.semitones), 0)
  return { common, moves, largest, smooth: largest > 0 && largest <= 2 }
}

/** "a semitone", "a whole tone", "three semitones". */
export function distanceWords(semitones: number): string {
  if (semitones === 1) return 'a semitone'
  if (semitones === 2) return 'a whole tone'
  return `${semitones} semitones`
}
