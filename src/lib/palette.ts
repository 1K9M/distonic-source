/**
 * Every chord the key offers, and which of them this song actually uses.
 *
 * "A Aeolian" names a set of seven notes; what a player wants to see is the
 * seven chords those notes build, in order, with the ones already in the song
 * marked. That turns a key label into something you can play out of.
 *
 * Sevenths are included because the triad alone is a partial answer — in
 * Aeolian the difference between i and i7 is most of the sound — but they are
 * kept as a separate field rather than a separate row, so the palette stays
 * seven wide however it is displayed.
 */

import { Mode, Note } from 'tonal'
import { functionForDegree } from './analysis'
import type { HarmonicFunction, ModeName, TonalCentre } from './types'

export interface PaletteChord {
  /** Scale degree, 1-7. */
  degree: number
  /** Roman numeral in the mode, case carrying quality. */
  numeral: string
  /** The triad, e.g. "Am". */
  symbol: string
  /** The seventh built on the same degree, e.g. "Am7". */
  seventh: string
  quality: 'major' | 'minor' | 'diminished' | 'augmented'
  /** What the degree does in this mode — the ribbon's colour comes from this. */
  function: HarmonicFunction
  notes: string[]
  /** True where this song plays it. Set by the caller, not derived here. */
  used?: boolean
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

function qualityOf(symbol: string, root: string): PaletteChord['quality'] {
  const rest = symbol.slice(root.length)
  if (rest.startsWith('dim') || rest === 'o' || rest.includes('°')) return 'diminished'
  if (rest.startsWith('aug') || rest.includes('+')) return 'augmented'
  if (/^m(?!aj)/.test(rest)) return 'minor'
  return 'major'
}

/**
 * The seven chords of a mode.
 *
 * Numerals are built from the degree and the quality rather than from the
 * chord symbol, because the same numeral has to line up with the ones the
 * analyser writes on the ribbon — reading `bIII` here and `III` there would
 * make the palette look like a different key from the song.
 */
export function diatonicChords(centre: TonalCentre): PaletteChord[] {
  const tonic = Note.pitchClass(centre.tonic)
  const triads = Mode.triads(centre.mode, tonic)
  const sevenths = Mode.seventhChords(centre.mode, tonic)
  const scale = Mode.notes(centre.mode, tonic)
  // Degrees are named against the major scale on the same tonic, so a minor
  // third reads as bIII rather than III — the spelling the ribbon uses.
  const major = Mode.notes('ionian' as ModeName, tonic)

  return triads.map((symbol, i) => {
    const root = scale[i]
    const quality = qualityOf(symbol, root)
    const alt = accidental(major[i], root)
    const body = NUMERALS[i]
    const numeral =
      alt +
      (quality === 'minor' || quality === 'diminished' ? body.toLowerCase() : body) +
      (quality === 'diminished' ? '°' : quality === 'augmented' ? '+' : '')
    return {
      degree: i + 1,
      function: functionForDegree(centre.mode, i + 1),
      numeral,
      symbol,
      seventh: sevenths[i],
      quality,
      notes: chordTones(symbol, root, quality),
    }
  })
}

/** How the mode's degree is spelled against the major scale's. */
function accidental(majorNote: string, modeNote: string): string {
  const a = Note.chroma(majorNote)
  const b = Note.chroma(modeNote)
  if (a === undefined || b === undefined) return ''
  const diff = (((b - a + 6) % 12) + 12) % 12
  return diff === 5 ? 'b' : diff === 7 ? '#' : ''
}

function chordTones(symbol: string, root: string, quality: PaletteChord['quality']): string[] {
  void symbol
  const third = Note.transpose(root, quality === 'major' || quality === 'augmented' ? '3M' : '3m')
  const fifth = Note.transpose(
    root,
    quality === 'diminished' ? '5d' : quality === 'augmented' ? '5A' : '5P',
  )
  return [root, third, fifth]
}

/** Mark the palette against what the song plays, matched by pitch class. */
export function markUsed(palette: PaletteChord[], roots: string[]): PaletteChord[] {
  const played = new Set(roots.map((r) => Note.chroma(r)).filter((c) => c !== undefined))
  return palette.map((c) => ({ ...c, used: played.has(Note.chroma(c.notes[0])!) }))
}
