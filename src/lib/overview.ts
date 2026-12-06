/**
 * The song's overview (gallery polish, block 1): four short lines, always on
 * screen above the chord map, built from what the engine already found —
 * no model, no network — so every song has one today.
 *
 *   1. the key, and one reason the engine heard it there
 *   2. the defining move: the highest-ranked concept the song uses
 *   3. the chords from outside the key, with their numerals
 *   4. what to practise next, from 2 and 3
 *
 * Facts here, words in `i18n/overview.ts`: the same split as summary.ts and
 * the chord composer. Reads chord symbols, numerals, keys and section names
 * — never a word of what was pasted.
 */

import type { AnalysedChord } from './analysis.ts'
import type { SongKeys } from './key.ts'
import { badgeFor, type Detection } from './learn/detect.ts'
import type { ConceptId } from './learn/concepts.ts'
import type { Moment } from './interest.ts'
import { characteristicChord } from './summary.ts'
import type { TonalCentre } from './types.ts'

export type KeyReason =
  /** A modal key: the chord that makes it that mode, and the song plays it. */
  | { kind: 'colour'; symbol: string; numeral: string }
  /** Most sections come to rest on the tonic chord. */
  | { kind: 'cadence'; tonic: string }
  /** The tonic chord is the one it keeps coming back to. */
  | { kind: 'tonic'; tonic: string }
  /** Nothing stronger: every chord fits the scale. */
  | { kind: 'fits' }

export interface OutsideChord {
  symbol: string
  numeral: string
  /** A /learn page about exactly this, when one exists. */
  concept: ConceptId | null
  ordinal: number
  section: string
}

export interface Practise {
  concept: ConceptId | null
  /** The chords to loop, in playing order. */
  chords: string[]
  section: string
}

export interface Overview {
  key: TonalCentre
  reason: KeyReason
  /** The one concept the song is known for, and where it happens. */
  move: { concept: ConceptId; symbol: string; section: string } | null
  /** When no concept was detected: the engine's most interesting moment instead. */
  moment: Moment | null
  outside: OutsideChord[]
  practise: Practise[]
}

const MODAL = new Set(['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'])

/** A /learn page for an outside chord, only where one is about exactly it. */
export function conceptForOutside(c: AnalysedChord): ConceptId | null {
  if (c.relationship === 'secondary-dominant') return 'secondary-dominant'
  if (c.relationship === 'modal-interchange') {
    if (/^iv(?![a-z])/.test(c.romanNumeral)) return 'borrowed-iv'
    if (/^bVII(?![a-z])/.test(c.romanNumeral)) return 'flat-seven'
  }
  return null
}

function reasonFor(chords: AnalysedChord[], keys: SongKeys): KeyReason {
  const home = keys.home
  const inHome = chords.filter((c) => c.centre.tonic === home.tonic && c.centre.mode === home.mode)
  const tonic = inHome.find((c) => c.degree === 1 && c.isDiatonic)
  if (MODAL.has(home.mode)) {
    const colour = characteristicChord(inHome, home.mode)
    if (colour) return { kind: 'colour', symbol: colour.symbol, numeral: colour.numeral }
  }
  if (!tonic) return { kind: 'fits' }
  const ends = chords.filter((c) => c.occurrence.isSectionEnd)
  const restHome = ends.filter((c) => c.degree === 1 && c.centre.tonic === home.tonic).length
  if (ends.length >= 2 && restHome * 2 >= ends.length) return { kind: 'cadence', tonic: tonic.symbol }
  return { kind: 'tonic', tonic: tonic.symbol }
}

export function overviewFor(chords: AnalysedChord[], keys: SongKeys, detections: Detection[], moments: Moment[] = []): Overview | null {
  if (chords.length === 0) return null
  const badge = badgeFor(detections)
  const move = badge ? { concept: badge.concept, symbol: badge.symbol, section: chords[badge.ordinal]?.occurrence.sectionName ?? '' } : null
  const moment = move ? null : (moments.find((m) => m.reason.kind !== 'ambiguous') ?? null)

  const outside: OutsideChord[] = []
  const seen = new Set<string>()
  chords.forEach((c, i) => {
    if (c.isDiatonic || seen.has(c.symbol) || outside.length >= 4) return
    seen.add(c.symbol)
    outside.push({ symbol: c.symbol, numeral: c.romanNumeral, concept: conceptForOutside(c), ordinal: i, section: c.occurrence.sectionName })
  })

  // Practise: the defining move with the chord before it, then the first outside chord in its context.
  const practise: Practise[] = []
  const around = (i: number, before: number, after: number) =>
    chords
      .slice(Math.max(0, i - before), i + after + 1)
      .map((c) => c.symbol)
      .filter((s, k, all) => k === 0 || s !== all[k - 1])
  if (badge) practise.push({ concept: badge.concept, chords: around(badge.ordinal, 1, 1), section: move!.section })
  const firstOut = outside.find((o) => !badge || o.symbol !== badge.symbol)
  if (firstOut && practise.length < 2) practise.push({ concept: firstOut.concept, chords: around(firstOut.ordinal, 1, 1), section: firstOut.section })

  return { key: keys.home, reason: reasonFor(chords, keys), move, moment, outside, practise }
}
