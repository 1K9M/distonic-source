/**
 * The one chord to point the camera at (phase 74, §4).
 *
 * A launch clip shows a single moment of insight, so it needs a single
 * chord: the one whose explanation is most worth reading. Priority, in
 * order, first occurrence wins so the answer is the same every run:
 *
 *   1. borrowed from a parallel mode (modal interchange)
 *   2. a secondary dominant
 *   3. the hinge chord of a key change
 *   4. the diatonic chord the song plays least
 *   5. the IV
 *
 * Pure over the analysis; nothing here reads a sheet. The same function
 * can drive a card image or a one-sentence caption later.
 */

import type { AnalysedChord } from './analysis'

export type ShowcaseReason = 'borrowed' | 'secondary' | 'pivot' | 'rare' | 'subdominant'

export interface Showcase {
  chord: AnalysedChord
  reason: ShowcaseReason
}

export function pickShowcaseChord(chords: AnalysedChord[]): Showcase | null {
  const known = chords.filter((c) => c.relationship !== 'unknown')
  if (known.length === 0) return null

  const first = (test: (c: AnalysedChord) => boolean) => known.find(test)

  // The minor key's V rides with the borrowed chords here: it is the same
  // thing to point a clip at — the one chord that is not in the key. The
  // caption copy that calls it "borrowed" is still owed a correction.
  const borrowed = first(
    (c) => c.relationship === 'modal-interchange' || c.relationship === 'minor-dominant',
  )
  if (borrowed) return { chord: borrowed, reason: 'borrowed' }

  const secondary = first((c) => c.relationship === 'secondary-dominant')
  if (secondary) return { chord: secondary, reason: 'secondary' }

  const pivot = first((c) => c.pivot !== undefined)
  if (pivot) return { chord: pivot, reason: 'pivot' }

  // The rarest diatonic chord, by symbol, that is not the tonic — the
  // tonic is where the clip starts. Ties go to whichever came first.
  const diatonic = known.filter((c) => c.isDiatonic && c.degree !== 1)
  if (diatonic.length > 0) {
    const counts = new Map<string, number>()
    for (const c of diatonic) counts.set(c.symbol, (counts.get(c.symbol) ?? 0) + 1)
    const rarest = diatonic.reduce((best, c) => (counts.get(c.symbol)! < counts.get(best.symbol)! ? c : best))
    const sub = diatonic.find((c) => c.degree === 4)
    // Something the song plays once is a moment; a palette used evenly is not, and the IV reads better.
    if (counts.get(rarest.symbol)! < counts.get(sub?.symbol ?? '')! || !sub) return { chord: rarest, reason: 'rare' }
    return { chord: sub, reason: 'subdominant' }
  }

  // Nothing but the tonic, or nothing diatonic at all: no moment to show.
  return null
}
