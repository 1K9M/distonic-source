/**
 * Transpose and capo (phase 73, C2).
 *
 * Three things a chart can mean: the *original* as pasted, the *sounding*
 * chords after a transposition, and the *shapes* under a capo — shape key
 * = sounding key − capo. Symbols and fretboard shapes follow; the analysis
 * (numerals, functions, colours, explanations) is relative and does not
 * move, and neither do manual key corrections or notes, which stay
 * anchored to the original and are carried across by index.
 *
 * Transposition is done on the sheet text, token by token on chord lines
 * and inside ChordPro brackets, so everything downstream — parser, key
 * detection, analysis, voicings — simply runs on the sounding sheet.
 */

import { Note } from 'tonal'
import type { TonalCentre } from './types.ts'
import { isChordLine, isChordSymbol, isNoChord } from './parser.ts'

export const TRANSPOSE_MIN = -11
export const TRANSPOSE_MAX = 11
export const CAPO_MAX = 11

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const ROOT_RE = /^([A-G])(#{1,2}|b{1,2})?/

export type Spelling = 'sharp' | 'flat'

/** Sharp or flat, by the accidentals a sheet already uses; sharps when it uses none. */
export function spellingOf(sheet: string): Spelling {
  let sharps = 0
  let flats = 0
  for (const line of sheet.split('\n')) {
    if (!isChordLine(line) && !/\[[A-G][#b]?[^\]]*\]/.test(line)) continue
    for (const m of line.matchAll(/[A-G](#|b)(?![a-z])/g)) if (m[1] === '#') sharps++
    for (const m of line.matchAll(/[A-G]b(?![a-z])/g)) if (m[0]) flats++
  }
  return flats > sharps ? 'flat' : 'sharp'
}

function shiftNote(note: string, semitones: number, prefer: Spelling): string {
  const chroma = Note.chroma(note)
  if (chroma === undefined || chroma === null) return note
  const idx = (((chroma + semitones) % 12) + 12) % 12
  return (prefer === 'flat' ? FLATS : SHARPS)[idx]
}

/** One chord symbol, root and bass shifted, quality untouched; anything that is not a chord is returned as is. */
export function transposeSymbol(symbol: string, semitones: number, prefer?: Spelling): string {
  if (semitones === 0 || isNoChord(symbol) || !isChordSymbol(symbol)) return symbol
  const [head, bass] = symbol.split('/')
  const m = ROOT_RE.exec(head)
  if (!m) return symbol
  const spelling = prefer ?? (m[2]?.startsWith('b') ? 'flat' : m[2]?.startsWith('#') ? 'sharp' : 'sharp')
  const root = shiftNote(m[0], semitones, spelling)
  const rest = head.slice(m[0].length)
  const bassOut = bass && ROOT_RE.test(bass) ? shiftNote(bass.match(ROOT_RE)![0], semitones, spelling) + bass.replace(ROOT_RE, '') : bass
  return root + rest + (bassOut !== undefined ? '/' + bassOut : '')
}

/**
 * The whole sheet: chord tokens on chord lines and inside ChordPro brackets;
 * words, headers, capo lines and bar lines untouched. Column positions are
 * kept where the new symbol is the same length; a longer or shorter symbol
 * shifts what follows on its line by the difference, as any edit would.
 */
export function transposeSheet(sheet: string, semitones: number, prefer?: Spelling): string {
  if (semitones === 0) return sheet
  const spelling = prefer ?? spellingFor(sheet, semitones)
  return sheet
    .split('\n')
    .map((line) => {
      if (/\[[^\]]+\]/.test(line) && !/^\s*\[[^\]]+\]\s*$/.test(line)) {
        return line.replace(/\[([^\]]+)\]/g, (whole, inner: string) => (isChordSymbol(inner) ? `[${transposeSymbol(inner, semitones, spelling)}]` : whole))
      }
      if (!isChordLine(line)) return line
      return line.replace(/\S+/g, (tok) => {
        const bare = tok.replace(/[,;.]+$/, '').replace(/^\(+|\)+$/g, '')
        if (!isChordSymbol(bare) || isNoChord(bare)) return tok
        return tok.replace(bare, transposeSymbol(bare, semitones, spelling))
      })
    })
    .join('\n')
}

/**
 * Which way to spell the result. The original's accidentals decide when it
 * has any; otherwise the interval: going up by a fourth or down by a fifth
 * lands in flatter keys, and the reverse in sharper ones. This is what
 * makes the round trip exact for an ordinary sheet.
 */
function spellingFor(sheet: string, semitones: number): Spelling {
  const own = spellingOf(sheet)
  const hasAccidentals = /[A-G][#b](?![a-z])/.test(sheet)
  if (hasAccidentals) return own
  const up = ((semitones % 12) + 12) % 12
  return [1, 3, 5, 8, 10].includes(up) ? 'flat' : 'sharp'
}

export function transposeCentre(centre: TonalCentre, semitones: number, prefer?: Spelling): TonalCentre {
  if (semitones === 0) return centre
  const spelling = prefer ?? (centre.tonic.includes('b') ? 'flat' : [1, 3, 5, 8, 10].includes(((semitones % 12) + 12) % 12) ? 'flat' : 'sharp')
  return { tonic: shiftNote(centre.tonic, semitones, spelling), mode: centre.mode }
}

/** Under a capo the shapes are in the key `capo` semitones below what sounds. */
export function shapeKey(sounding: TonalCentre, capo: number): TonalCentre {
  return transposeCentre(sounding, -capo)
}
