/**
 * One sheet → its detections, the way the app reads it (phase 75). Used
 * by the badge, by "in your library", by the Worker at publish time and
 * by the backfill, so all four agree on what a song contains.
 */

import { analyseSong, type AnalysedChord } from '../analysis.ts'
import { centreForSection, detectKeys } from '../key.ts'
import { flattenChords, parseSong } from '../parser.ts'
import { markPivots } from '../pivot.ts'
import { MODES, type ModeName, type TonalCentre } from '../types.ts'
import { detectConcepts, type Detection } from './detect.ts'

export interface Analysed {
  chords: AnalysedChord[]
  sectionNames: string[]
  detections: Detection[]
  /** The song's home key: the override, or what the detector heard (phase 82: "songs like this" matches on it). */
  home: TonalCentre
}

/** `key` is a stored override like "B aeolian"; without one the detector decides, per section. */
export function analyseSheet(sheet: string, key?: string | { tonic: string; mode: string } | null): Analysed {
  const song = parseSong(sheet)
  const occurrences = flattenChords(song)
  const override = centreOf(key)
  const keys = detectKeys(occurrences)
  const chords = markPivots(analyseSong(occurrences, override ? () => override : (o) => centreForSection(keys, o.sectionIndex)))
  const sectionNames = song.sections.map((s) => s.name)
  return { chords, sectionNames, detections: detectConcepts(chords, sectionNames, override ?? keys.home), home: override ?? keys.home }
}

function centreOf(key: string | { tonic: string; mode: string } | null | undefined): TonalCentre | null {
  if (!key) return null
  const [tonic, mode] = typeof key === 'string' ? key.split(' ') : [key.tonic, key.mode]
  return tonic && (MODES as readonly string[]).includes(mode) ? { tonic, mode: mode as ModeName } : null
}
