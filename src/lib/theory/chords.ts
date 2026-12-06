/**
 * The conventions layer, part 1: what each accepted chord symbol means.
 *
 * One table, one reading per suffix, every entry cross-checked against tonal
 * (the library the engine parses with) so the notes writer and the drawer can
 * never list different tones for the same chord. Where the two differ on
 * purpose the difference is listed in CONVENTIONS.md §3 and pinned by a
 * fixture. A suffix that could mean two chords is *ambiguous*: its reading is
 * kept as a list and nothing downstream states its tones (§4).
 */

import { above } from './interval.ts'
import { parseNote, pcOf, spell, type Spelled } from './pitch.ts'

export interface Family {
  /** The canonical suffix: `m7`, `maj7`, `7sus4`. */
  id: string
  aliases: string[]
  intervals: string[]
  /** False for power chords, sus chords and the 11th: no third, no major/minor claim. */
  third: boolean
}

const F = (id: string, aliases: string[], intervals: string, third = true): Family => ({ id, aliases: [id, ...aliases], intervals: intervals.split(' '), third })

/** Every chord family the notes writer will state tones for. */
export const FAMILIES: readonly Family[] = [
  F('', ['M', 'maj', '^'], '1P 3M 5P'),
  F('m', ['min', '-'], '1P 3m 5P'),
  F('5', [], '1P 5P', false),
  F('dim', ['°'], '1P 3m 5d'),
  F('aug', ['+', '+5'], '1P 3M 5A'),
  F('sus4', ['sus'], '1P 4P 5P', false),
  F('sus2', [], '1P 2M 5P', false),
  F('sus24', ['sus4add9'], '1P 2M 4P 5P', false),
  F('6', ['M6', 'add6', 'add13'], '1P 3M 5P 6M'),
  F('m6', ['-6'], '1P 3m 5P 6M'),
  F('69', ['6/9', '6add9', 'M69'], '1P 3M 5P 6M 9M'),
  F('m69', ['-69'], '1P 3m 5P 6M 9M'),
  F('7', ['dom'], '1P 3M 5P 7m'),
  F('maj7', ['M7', 'Maj7', 'Δ', 'ma7', '^7'], '1P 3M 5P 7M'),
  F('m7', ['min7', 'mi7', '-7'], '1P 3m 5P 7m'),
  F('mMaj7', ['mM7', 'm/maj7', 'm/ma7', 'm/M7', '-maj7'], '1P 3m 5P 7M'),
  F('dim7', ['°7', 'o7'], '1P 3m 5d 7d'),
  F('m7b5', ['ø', '-7b5', 'h7'], '1P 3m 5d 7m'),
  F('7#5', ['+7', '7+', '7aug', 'aug7'], '1P 3M 5A 7m'),
  F('maj7#5', ['maj7+5', '+maj7'], '1P 3M 5A 7M'),
  F('7b5', [], '1P 3M 5d 7m'),
  F('7sus4', ['7sus'], '1P 4P 5P 7m', false),
  F('9', [], '1P 3M 5P 7m 9M'),
  F('maj9', ['^9'], '1P 3M 5P 7M 9M'),
  F('m9', ['-9'], '1P 3m 5P 7m 9M'),
  F('mMaj9', ['mM9', '-^9'], '1P 3m 5P 7M 9M'),
  F('add9', ['Madd9', 'add2'], '1P 3M 5P 9M'),
  F('madd9', [], '1P 3m 5P 9M'),
  F('9sus4', ['9sus'], '1P 4P 5P 7m 9M', false),
  F('7b9', [], '1P 3M 5P 7m 9m'),
  F('7#9', [], '1P 3M 5P 7m 9A'),
  F('7#11', ['7#4'], '1P 3M 5P 7m 11A'),
  F('9#11', ['9+4', '9#4'], '1P 3M 5P 7m 9M 11A'),
  F('maj7#11', ['M7#11', 'maj#4', '^7#11'], '1P 3M 5P 7M 11A'),
  F('maj9#11', ['^9#11'], '1P 3M 5P 7M 9M 11A'),
  F('11', [], '1P 5P 7m 9M 11P', false),
  F('m11', ['-11'], '1P 3m 5P 7m 9M 11P'),
  F('m7add11', ['m7add4'], '1P 3m 5P 7m 11P'),
  F('13', [], '1P 3M 5P 7m 9M 13M'),
  F('maj13', ['Maj13', '^13'], '1P 3M 5P 7M 9M 13M'),
  F('m13', ['-13'], '1P 3m 5P 7m 9M 13M'),
  F('13b9', [], '1P 3M 5P 7m 9m 13M'),
  F('13#11', ['13+4', '13#4'], '1P 3M 5P 7m 9M 11A 13M'),
  F('7b13', [], '1P 3M 7m 13m'),
  F('7b9b13', [], '1P 3M 5P 7m 9m 13m'),
  F('7#9#11', ['7b5#9', '7#9b5'], '1P 3M 5P 7m 9A 11A'),
  F('7b9#11', ['7b5b9', '7b9b5'], '1P 3M 5P 7m 9m 11A'),
  F('9#5', ['9+'], '1P 3M 5A 7m 9M'),
  F('7#5b9', ['7b9#5'], '1P 3M 5A 7m 9m'),
  F('7no5', [], '1P 3M 7m'),
  F('m#5', ['-#5', 'm+'], '1P 3m 5A'),
  // Spelled from the symbol: the #5 is an augmented fifth. tonal writes a ♭6 (CONVENTIONS.md §3).
  F('m7#5', [], '1P 3m 5A 7m'),
  // The ninth is a ninth. tonal lists it as a second (CONVENTIONS.md §3); same notes.
  F('m9b5', [], '1P 3m 5d 7m 9M'),
]

/**
 * Suffixes that name more than one chord. The engine's parser (tonal) picks
 * one; the notes writer states nothing about their tones (CONVENTIONS.md §4).
 */
export const AMBIGUOUS: Readonly<Record<string, string[]>> = {
  '2': ['add9', 'sus2'],
  alt: ['7#5#9', '7b9', '7#9', '7b5', '7b13'],
  '7alt': ['7#5#9', '7b9', '7#9', '7b5', '7b13'],
  alt7: ['7#5#9', '7b9', '7#9', '7b5', '7b13'],
}

const BY_ALIAS = new Map<string, Family>()
for (const f of FAMILIES) for (const a of f.aliases) BY_ALIAS.set(a, f)

export type ChordReading =
  | { kind: 'chord'; symbol: string; root: Spelled; bass: Spelled | null; family: Family; tones: Spelled[] }
  | { kind: 'ambiguous'; symbol: string; root: Spelled; bass: Spelled | null; readings: string[] }
  | { kind: 'unsupported'; symbol: string; reason: string }

const SYMBOL_RE = /^([A-G](?:##|bb|#|b|♯|♭)?)(.*)$/u

/**
 * Read a chord symbol. En dashes are hyphens, as in the engine's parser; `Δ`
 * is an alias of maj7 (the parser rewrites it to exactly that); a slash is a
 * bass only when a note follows it, so `C6/9` stays a six-nine.
 */
export function readChord(raw: string): ChordReading {
  const symbol = raw.replace(/[–—]/g, '-').trim()
  if (!symbol) return { kind: 'unsupported', symbol: raw, reason: 'empty' }
  let body = symbol
  let bass: Spelled | null = null
  const slash = symbol.lastIndexOf('/')
  if (slash > 0) {
    const b = parseNote(symbol.slice(slash + 1))
    if (b && /^[A-G]/.test(symbol.slice(slash + 1))) {
      bass = b
      body = symbol.slice(0, slash)
    }
  }
  const m = SYMBOL_RE.exec(body)
  if (!m) return { kind: 'unsupported', symbol, reason: 'no root' }
  const root = parseNote(m[1])
  if (!root) return { kind: 'unsupported', symbol, reason: 'no root' }
  const suffix = m[2].replace(/^\((.*)\)$/, '$1')
  if (AMBIGUOUS[suffix]) return { kind: 'ambiguous', symbol, root, bass, readings: AMBIGUOUS[suffix] }
  const family = BY_ALIAS.get(suffix)
  if (!family) return { kind: 'unsupported', symbol, reason: `unknown suffix "${suffix}"` }
  const tones = family.intervals.map((iv) => above(root, iv)!)
  return { kind: 'chord', symbol, root, bass, family, tones }
}

/**
 * The tones as the engine lists them: in root position, or — with a bass —
 * starting from the bass, rotated when it is a chord tone and added in front
 * when it is not. That is tonal's order, and the drawer shows it. A bass that
 * is a chord tone under another spelling (F♯/B♭) is that tone, written as the
 * bass is written — one pitch, not two; an upper extension in the bass (the D
 * of C9/D) moves to the front on its own and is listed once (CONVENTIONS.md §3).
 */
export function soundingTones(r: Extract<ChordReading, { kind: 'chord' }>): Spelled[] {
  if (!r.bass) return r.tones
  const i = r.tones.findIndex((t) => pcOf(t) === pcOf(r.bass!))
  if (i < 0) return [r.bass, ...r.tones]
  // An inversion rotates; an extension in the bass (the D of C9/D) moves to the front alone.
  if (Number(r.family.intervals[i].replace(/\D/g, '')) > 7) return [r.bass, ...r.tones.filter((_, k) => k !== i)]
  return [r.bass, ...r.tones.slice(i + 1), ...r.tones.slice(0, i)]
}

/** ASCII tone names for a symbol, or null when the symbol is ambiguous or unsupported. */
export function chordTones(symbol: string): string[] | null {
  const r = readChord(symbol)
  return r.kind === 'chord' ? soundingTones(r).map(spell) : null
}

/** Is the note (by pitch class) one of the chord's tones? Null when the chord's tones are not known. */
export function inChord(note: string, symbol: string): boolean | null {
  const n = parseNote(note)
  const r = readChord(symbol)
  if (!n || r.kind !== 'chord') return null
  return soundingTones(r).some((t) => pcOf(t) === pcOf(n))
}

/** The chord member a tone is, by interval above the root: `3m`-style names from the table. */
export function memberOf(note: string, symbol: string): string | null {
  const n = parseNote(note)
  const r = readChord(symbol)
  if (!n || r.kind !== 'chord') return null
  const i = r.tones.findIndex((t) => pcOf(t) === pcOf(n))
  return i < 0 ? null : r.family.intervals[i]
}
