/**
 * How a phrase ends, from the two chords at its end: the engine's cadence
 * family. Its own file because /learn's detector (learn/detect.ts) and the
 * Worker need it without the rest of the facts.
 */

import type { AnalysedChord } from './analysis.ts'

export function cadenceKind(chord: AnalysedChord, prev?: AnalysedChord): 'perfect' | 'plagal' | 'deceptive' | 'other' {
  if (!prev) return 'other'
  // The dominant promising home and landing next door (phase 75): the
  // third member of the family the engine already named.
  if (prev.degree === 5 && chord.degree === 6 && chord.isDiatonic) return 'deceptive'
  if (chord.degree !== 1) return 'other'
  if (prev.degree === 5) return 'perfect'
  if (prev.degree === 4) return 'plagal'
  return 'other'
}
