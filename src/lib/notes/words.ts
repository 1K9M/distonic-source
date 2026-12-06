/**
 * The words a language needs to turn plan values into text. The plan builds
 * every value with theory/ and asks a `Words` for how to say it; a frame
 * never contains a note name, an interval word or a count as text
 * (theory/CONVENTIONS.md §7). English is the only one in the pilot.
 */

import type { TheoryValue } from './types.ts'

/** A chord-tone path: each step's note, its chord, and the step in semitones from the one before. */
export interface PathValue {
  steps: { note: string; chord: string; step: number }[]
  closed: boolean
}

/** What the key line says, as facts (phase 92: the sentence is the language's). */
export interface KeyLineFacts {
  tonic: string
  mode: string
  reason: { kind: 'colour'; symbol: string; numeral: string } | { kind: 'cadence'; tonic: string } | { kind: 'tonic'; tonic: string } | { kind: 'other' }
  /** A close runner-up, when there is one. */
  runnerUp: { tonic: string; mode: string } | null
  /** The runner-up has the same notes (a mode of the same scale). */
  samePitches: boolean
}

export interface Words {
  lang: string
  /** Between two sentences of a paragraph: a space, or nothing in Japanese. */
  gap: string
  /** Last touch on a finished sentence: French spaces its colons and semicolons. */
  typeset?: (text: string) => string
  /** A note name; `chord` says where an odd spelling comes from: "E (spelled F♭ in Dbm)". */
  note(n: string, chord?: string): string
  notes(ns: string[]): string
  interval(semitones: number): string
  direction(semitones: number): string
  count(n: number): string
  ordinal(n: number): string
  numeral(n: string): string
  chord(symbol: string): string
  chords(symbols: string[]): string
  section(name: string): string
  key(tonic: string, mode: string): string
  scale(name: string): string
  position(p: { nth: number; count: number; line: number; lines: number; sectionEnd: boolean; sectionStart: boolean; occurrence: number; occurrences: number; nextSection?: string | null }, section: string): string
  steps(n: number, direction: 'darker' | 'brighter'): string
  cadence(kind: string): string
  list(items: string[]): string
  /** A chord's notes as a compact list: B-D♯-F♯. */
  tones(notes: string[]): string
  /** A scale's notes: G A B♭ C D E♭ F. */
  scaleNotes(notes: string[]): string
  /** What a numeral names, for its first appearance in a song; null when there is nothing plain to say. */
  gloss(numeral: string, target?: string | null): string | null
  /** "two half-steps up, then two back down" for a path's steps. */
  riseFall(ups: number, downs: number, semitoneSteps: boolean): string
  /** "B (B-D♯-F♯) brings a D♯ and Cm (C-E♭-G) an E♭, neither of which the key has" */
  outsideDetail(items: { chord: string; notes: string[]; outside: string[] }[]): string
  /** Phase 92: everything else the writer prints, so compose and plan hold no language. */
  /** Which side of its target a tone sits: "below" when it moves up to it. */
  side(semitones: number): string
  /** "the key", said after the key line names it. */
  theKey: string
  /** A section name that comes round more than once, by which time round: "the second chorus". */
  sectionAt(phrase: string, occurrence: number, occurrences: number): string
  /** "D on G, up to D♯ on B, …", every note and direction pushed to `inserted`. */
  path(v: PathValue, inserted: TheoryValue[]): string
  /** Agreement a hole cannot promise ("one chords" → "one chord"). */
  agree(text: string): string
  capital(text: string): string
  /** "Read B as…" → "read B as…"; a chord symbol keeps its capital. */
  lowerFirst(text: string): string
  glossNumerals(text: string, glossed: Set<string>, target: (numeral: string) => string | null): { text: string; added: string[] }
  keyLine(k: KeyLineFacts): string
  convention: string
  /** The drawer's sentence, said where it is: "Here in verse 2, …". */
  drawer(sectionWritten: string, text: string): string
  /** A paragraph that opens on its path says where it is: "In the verse, follow…". */
  pathLead(sectionWritten: string, text: string): string
  /** The song's main progression, said once above the sections (D531): the chords, their numerals, how often, what each does. */
  songLine(v: { chords: string[]; numerals: string[]; times: number; roles: { chord: string; role: string }[] }): string
  /** What an in-key chord does in the key, from its harmonic function. */
  role(fn: string, degree: number): string | null
}
