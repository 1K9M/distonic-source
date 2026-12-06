/**
 * The flight's words for notes and chords, in the reader's language: one
 * source for the song view and the shared reel, so a video says what the
 * screen says.
 */

import type { Locale } from '../i18n/locale'
import { noteName } from '../i18n/notes'
import type { Labels } from './render2d'
import { pcName, type FlightChord } from './timeline'

export function flightLabels(locale: Locale, chordName: (symbol: string) => string, unknown: string): Labels {
  return {
    note: (pc: number, chord: FlightChord | null) => typographic(noteName(ascii(chord?.spelling[pc] ?? pcName(pc)), locale)),
    chord: chordName,
    unknown,
  }
}

const ascii = (n: string) => n.replace(/♯/g, '#').replace(/♭/g, 'b')
/** `Bb` → `B♭`, `C#` → `C♯`; solfège names arrive typographic already. */
const typographic = (n: string) => n.replace(/^([A-G])(#+|b+)$/, (_, l: string, acc: string) => l + (acc[0] === '#' ? '♯' : '♭').repeat(acc.length))
