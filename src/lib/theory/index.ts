/**
 * theory/: the one implementation of musical arithmetic everything else
 * imports (song-notes pilot, workstream A). Three layers, kept apart:
 *
 *   exact         pitch.ts, interval.ts, voice.ts — pitch classes, directed
 *                 and shortest distances, spelling, named intervals
 *   conventions   chords.ts, scales.ts, CONVENTIONS.md — what a symbol means,
 *                 spelling rules, the brightness order, ambiguity
 *   interpretations stay in the engine (borrowing, function, tonic, readings)
 *
 * No tonal import anywhere under this directory; tonal is its test oracle.
 */

export * from './pitch.ts'
export * from './interval.ts'
export * from './chords.ts'
export * from './scales.ts'
export * from './voice.ts'
