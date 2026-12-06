/**
 * Why does this chord work here, rather than the one the key predicts?
 *
 * The analyser was good at saying *what* a chord is — `iv`, diatonic, no third
 * — and said almost nothing about why anyone would play it. A suspended fourth
 * on the fourth degree got one line: "no third, the numeral is inferred". True,
 * and useless.
 *
 * The facts here are the ones a teacher reaches for:
 *
 *   - what the key predicted on this root, and exactly which note was swapped
 *   - what that swapped note is *in the key*, which is usually the whole answer
 *   - whether the chord commits to major or minor at all
 *   - whether a suspension resolves, or just moves on
 *   - whether the notes are, in fact, still inside the tonic chord extended
 *
 * All computed. Nothing here knows about any particular song.
 */

import { Interval, Mode, Note } from 'tonal'
import type { AnalysedChord } from './analysis'
import { diatonicChords } from './palette'
import type { TonalCentre } from './types'

export interface NoteRole {
  note: string
  /** Where it sits in the key: "1", "b3", "4", "b7", "#4". */
  degree: string
  /** What it is *within the chord*: "minor 3rd", "4th". A different question. */
  chordRole: string
  inKey: boolean
}

/** The scale degree of a note against the key, spelled not calculated. */
export function degreeIn(note: string, centre: TonalCentre): string {
  const ivl = Interval.get(Interval.distance(Note.pitchClass(centre.tonic), Note.pitchClass(note)))
  if (ivl.empty || ivl.num === undefined) return '?'
  const step = ((ivl.num - 1) % 7) + 1
  const alt = ivl.alt ?? 0
  const mark = alt === 0 ? '' : alt < 0 ? 'b'.repeat(-alt) : '#'.repeat(alt)
  return `${mark}${step}`
}

const CHORD_ROLES: Record<number, string> = {
  0: 'root',
  1: 'flat 9th',
  2: '2nd',
  3: 'minor 3rd',
  4: 'major 3rd',
  5: '4th',
  6: 'flat 5th',
  7: '5th',
  8: 'sharp 5th',
  9: '6th',
  10: 'flat 7th',
  11: 'major 7th',
}

function roleOf(note: string, centre: TonalCentre, scale: Set<string>, root: string): NoteRole {
  const semis = Interval.semitones(Interval.distance(Note.pitchClass(root), Note.pitchClass(note))) ?? 0
  return {
    note: Note.pitchClass(note),
    degree: degreeIn(note, centre),
    chordRole: CHORD_ROLES[((semis % 12) + 12) % 12] ?? '',
    inKey: scale.has(String(Note.chroma(note))),
  }
}

export interface Substitution {
  /** The diatonic chord on this root — what the key predicted. */
  expected: string
  expectedNumeral: string
  /** Notes this chord has that the predicted one does not. */
  added: NoteRole[]
  /** Notes the predicted chord has that this one drops. */
  removed: NoteRole[]
  /** True when every note is in the key even though the chord is not the triad. */
  allInKey: boolean
}

/**
 * What the key predicted on this root, and what was played instead.
 *
 * Returns null when the root is not a degree of the key at all — a borrowed or
 * chromatic root has no diatonic chord to be compared with, and the existing
 * relationship analysis already explains those.
 */
export function substitution(chord: AnalysedChord, centre: TonalCentre): Substitution | null {
  const palette = diatonicChords(centre)
  const rootChroma = Note.chroma(chord.root)
  const expected = palette.find((p) => Note.chroma(p.notes[0]) === rootChroma)
  if (!expected) return null

  const scale = new Set(Mode.notes(centre.mode, Note.pitchClass(centre.tonic)).map((n) => String(Note.chroma(n))))
  const mine = new Set(chord.notes.map((n) => Note.chroma(n)))
  const theirs = new Set(expected.notes.map((n) => Note.chroma(n)))

  const added = chord.notes
    .filter((n) => !theirs.has(Note.chroma(n)))
    .map((n) => roleOf(n, centre, scale, chord.root))
  const removed = expected.notes
    .filter((n) => !mine.has(Note.chroma(n)))
    .map((n) => roleOf(n, centre, scale, chord.root))

  if (added.length === 0 && removed.length === 0) return null
  return {
    expected: expected.symbol,
    expectedNumeral: expected.numeral,
    added,
    removed,
    allInKey: added.every((r) => r.inKey),
  }
}

export interface Suspension {
  kind: 'sus2' | 'sus4'
  /** The note standing in for the third. */
  suspended: NoteRole
  /** The third it displaces, and what the chord would have been with it. */
  displaces: { note: string; quality: 'major' | 'minor' }
  /**
   * Where it goes. `resolves` means the next chord supplies the third over the
   * same root; `moves on` is the modal reading, where the fourth is a colour
   * rather than a tension waiting to be discharged.
   */
  resolution: 'resolves' | 'moves on' | 'unknown'
}

/**
 * A suspension, and whether it ever lands.
 *
 * The distinction matters more than the label does. A sus4 that resolves is a
 * delayed third; a sus4 that never resolves is not tension at all, it is a
 * chord that has declined to be major or minor — which is why the same shape
 * that sounds unfinished in one idiom sounds like a drone in another.
 */
export function suspension(
  chord: AnalysedChord,
  centre: TonalCentre,
  next?: AnalysedChord,
): Suspension | null {
  const root = Note.pitchClass(chord.root)
  const intervals = chord.notes.map((n) => Interval.distance(root, Note.pitchClass(n)))
  const semis = (i: string) => Interval.semitones(i) ?? -1
  const has = (n: number) => intervals.some((i) => ((semis(i) % 12) + 12) % 12 === n)
  if (has(3) || has(4)) return null // a third is present; nothing is suspended

  const kind = has(5) ? 'sus4' : has(2) ? 'sus2' : null
  if (!kind) return null // a power chord: no third and nothing standing in for it

  const scale = new Set(Mode.notes(centre.mode, Note.pitchClass(centre.tonic)).map((n) => String(Note.chroma(n))))
  const suspendedNote = chord.notes.find((n) => {
    const s = ((semis(Interval.distance(root, Note.pitchClass(n))) % 12) + 12) % 12
    return s === (kind === 'sus4' ? 5 : 2)
  })!

  // Which third the key would have put here — that is what is being withheld.
  const diatonic = diatonicChords(centre).find((p) => Note.chroma(p.notes[0]) === Note.chroma(root))
  const quality: 'major' | 'minor' = diatonic?.quality === 'major' ? 'major' : 'minor'
  const third = Note.transpose(root, quality === 'major' ? '3M' : '3m')

  let resolution: Suspension['resolution'] = 'unknown'
  if (next) {
    const sameRoot = Note.chroma(next.root) === Note.chroma(root)
    const hasThird = next.notes.some((n) => Note.chroma(n) === Note.chroma(third))
    resolution = sameRoot && hasThird ? 'resolves' : 'moves on'
  }

  return {
    kind,
    suspended: roleOf(suspendedNote, centre, scale, root),
    displaces: { note: Note.pitchClass(third), quality },
    resolution,
  }
}

/** The tonic chord stacked up in thirds, as far as the mode allows. */
const STACK = [
  { size: 3, name: 'triad' },
  { size: 4, name: 'seventh' },
  { size: 5, name: 'ninth' },
  { size: 6, name: 'eleventh' },
  { size: 7, name: 'thirteenth' },
]

export interface TonicOverlap {
  /** Notes shared with the plain tonic triad. */
  sharedWithTriad: string[]
  /**
   * Set when every note of this chord is inside the tonic stacked that far —
   * the chord is a fragment of an extended tonic, so the harmony has not
   * actually left home even though the bass has.
   */
  insideTonic: { name: string; symbol: string } | null
}

export function tonicOverlap(chord: AnalysedChord, centre: TonalCentre): TonicOverlap {
  const tonic = Note.pitchClass(centre.tonic)
  const scale = Mode.notes(centre.mode, tonic)
  const mine = chord.notes.map((n) => Note.chroma(n))

  const stackNotes = (size: number) =>
    Array.from({ length: size }, (_, i) => scale[(i * 2) % 7])
  const triad = stackNotes(3).map((n) => Note.chroma(n))
  const sharedWithTriad = chord.notes.filter((n) => triad.includes(Note.chroma(n))).map((n) => Note.pitchClass(n))

  let insideTonic: TonicOverlap['insideTonic'] = null
  // The triad itself is not an interesting answer — that is just "this is the
  // tonic chord". Only extensions say something the numeral did not. But not
  // every extension: stacked to the 13th the tonic holds all seven notes of
  // the key, so every chord was "inside the tonic" (A inside Bm11, G inside
  // Bm13), which says nothing. A chord with a third is the tonic extended only
  // within its seventh (D inside Bm7); a chord without one — a sus or power
  // chord, heard as the tonic coloured — up to the 11th, never the 13th
  // (2026-10-01).
  for (const level of STACK.slice(1, chord.qualityCertain ? 2 : 4)) {
    const set = stackNotes(level.size).map((n) => Note.chroma(n))
    if (mine.every((c) => set.includes(c))) {
      const quality = diatonicChords(centre).find((p) => p.degree === 1)
      insideTonic = {
        name: level.name,
        symbol: `${tonic}${quality?.quality === 'minor' ? 'm' : ''}${
          level.size === 4 ? '7' : level.size === 5 ? '9' : level.size === 6 ? '11' : '13'
        }`,
      }
      break
    }
  }
  /*
    Nothing to report when the chord is the tonic itself. The whole point of
    the observation is that the bass has moved while the harmony has not — on
    a chord rooted at home, the bass has not moved, and saying it had was
    plainly wrong for every power chord on the tonic.
  */
  if (Note.chroma(chord.root) === Note.chroma(tonic)) insideTonic = null
  if (chord.notes.length === 3 && sharedWithTriad.length === 3) insideTonic = null
  return { sharedWithTriad, insideTonic }
}
