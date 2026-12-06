/**
 * The music data behind a concept page (phase 77, Appendix B): the seven
 * natural chords of a key, what a chord is made of, and how one chord's
 * notes move into the next. All of it is computed from the key, never
 * typed, so the key box, the chips, the chord cards, the What-changes
 * table and the fretboard arrows are one source and agree in every key.
 *
 * Interval sizes are frets (semitones): minor 3rd 3, major 3rd 4, perfect
 * 5th 7, minor 7th 10. Voice leading maps each note of the first chord to
 * the nearest note of the second — ties go down — and calls a note the
 * second chord brings in "added".
 */

import { Chord, Note } from 'tonal'
import { keyScale, minorScale, spellDegree, type Spelled } from './progression.ts'

export type Quality = 'major' | 'minor' | 'dim' | 'min7' | 'dom7'

export interface KeyChord {
  symbol: string
  numeral: string
  quality: Quality
  notes: string[]
  /** 1–7 */
  degree: number
}

const NUMERALS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']
const MINOR_NUMERALS = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']

/** The seven triads of a major key, spelled from its scale. */
export function keyTriads(key: string, minor = false): KeyChord[] {
  const scale = minor ? minorScale(key) : keyScale(key)
  return scale.map((root, i) => {
    const third = scale[(i + 2) % 7]
    const fifth = scale[(i + 4) % 7]
    const q = qualityOf([root, third, fifth])
    const symbol = `${root}${q === 'minor' ? 'm' : q === 'dim' ? '°' : ''}`
    return { symbol, numeral: (minor ? MINOR_NUMERALS : NUMERALS)[i], quality: q, notes: [root, third, fifth], degree: i + 1 }
  })
}

const semis = (a: string, b: string) => (((Note.chroma(b) ?? 0) - (Note.chroma(a) ?? 0)) % 12 + 12) % 12

export function qualityOf(notes: string[]): Quality {
  const third = semis(notes[0], notes[1])
  const fifth = semis(notes[0], notes[2])
  if (notes.length >= 4) {
    const seventh = semis(notes[0], notes[3])
    if (third === 4 && seventh === 10) return 'dom7'
    if (third === 3 && seventh === 10) return 'min7'
  }
  if (fifth === 6) return 'dim'
  return third === 3 ? 'minor' : 'major'
}

/** The notes of a chord symbol, root first, `°` accepted for diminished. */
export function chordNotes(symbol: string): string[] {
  const s = symbol.replace('°', 'dim')
  const notes = Chord.get(s).notes
  if (notes.length === 0) throw new Error(`no chord for ${symbol}`)
  return notes
}

export interface IntervalFact {
  note: string
  frets: number
  /** 'root' | 'minor 3rd' | 'major 3rd' | 'flat 5th' | '5th' | 'minor 7th' | 'major 7th' */
  name: string
}

const INTERVAL_NAMES: Record<number, string> = { 0: 'root', 3: 'minor 3rd', 4: 'major 3rd', 6: 'flat 5th', 7: '5th', 10: 'minor 7th', 11: 'major 7th' }

export function intervalsOf(notes: string[]): IntervalFact[] {
  return notes.map((n) => {
    const frets = semis(notes[0], n)
    return { note: n, frets, name: INTERVAL_NAMES[frets] ?? `${frets} frets` }
  })
}

/** Where a chord sits in a key: its numeral if it is one of the seven, else null. */
export function numeralIn(symbol: string, key: string, minor = false): string | null {
  const notes = chordNotes(symbol)
  const chromas = notes.slice(0, 3).map((n) => Note.chroma(n)).join(',')
  const hit = keyTriads(key, minor).find((k) => k.notes.map((n) => Note.chroma(n)).join(',') === chromas)
  return hit ? hit.numeral : null
}

export interface Move {
  from: string
  to: string
  /** Positive up, negative down, 0 stays. */
  frets: number
}

export interface Leading {
  /** One entry per note of the first chord, in its order. */
  moves: Move[]
  /** Notes of the second chord no note of the first went to. */
  added: string[]
}

/**
 * Each note of `from` to the nearest note of `to` (by chroma, ≤ 6 frets
 * either way); a tie goes down. What nothing reached is "added".
 */
export function voiceLeading(from: string[], to: string[]): Leading {
  const reached = new Set<number>()
  const moves = from.map((f) => {
    let best: { to: string; frets: number } | null = null
    to.forEach((t, i) => {
      const up = semis(f, t)
      const d = up <= 6 ? up : up - 12
      if (best === null || Math.abs(d) < Math.abs(best.frets) || (Math.abs(d) === Math.abs(best.frets) && d < best.frets)) {
        best = { to: t, frets: d }
        reached.add(i)
      }
    })
    // The winner's index, for "added" bookkeeping.
    const i = to.indexOf(best!.to)
    reached.add(i)
    return { from: f, to: best!.to, frets: best!.frets }
  })
  const used = new Set(moves.map((m) => m.to))
  // "Added" is a note the second chord brings in beyond the first's size — a
  // 7th on top, a root underneath — not a triad tone two voices skipped.
  const added = to.length > from.length ? to.filter((t) => !used.has(t)) : []
  return { moves, added }
}

/** A chip's data on one page: the spelled chord plus what the key makes of it. */
export interface ChipData extends Spelled {
  numeral: string
  quality: Quality
  /** True when the chord is not one of the key's seven. */
  outside: boolean
}

export function chipData(degree: string, key: string, numeralOverride?: string, minor = false): ChipData | null {
  const s = spellDegree(degree, key)
  if (!s) return null
  const natural = numeralIn(s.symbol, key, minor)
  const quality = qualityOf(s.notes)
  return { ...s, numeral: numeralOverride ?? natural ?? degree, quality, outside: natural === null }
}

/** The lifted key for the second half of a key-lift progression. */
export function liftedKey(key: string, liftBy: number): string {
  return Note.simplify(Note.transpose(key, liftBy === 1 ? '2m' : '2M'))
}
