/** The A/B pair of a concept, spelled in a key, and where B differs from A (phase 75). */

import type { Concept } from './concepts.ts'
import { spell, spellLift, type Spelled } from './progression.ts'

/** One bar per chord at this tempo is about a second and a half: four chords in six seconds. */
export const AB_BPM = 160

/** The page's key: C, the one everyone can spell, unless the reader picks another. */
export const DEFAULT_KEY = 'C'

export function progressions(concept: Concept, key: string): { plain: (Spelled | null)[]; withMove: (Spelled | null)[] } {
  return {
    plain: spell(concept.plain, key),
    withMove: concept.liftBy ? spellLift(concept.withMove, key, concept.liftBy) : spell(concept.withMove, key),
  }
}

/**
 * Positions in B that carry the move: a chord that differs from A at that
 * slot and does not appear in A at all — so a IV–iv–I's closing I is not
 * marked merely for having moved one slot along.
 */
export function changedPositions(plain: (Spelled | null)[], withMove: (Spelled | null)[]): Set<number> {
  const out = new Set<number>()
  const inPlain = new Set(plain.flatMap((c) => (c ? [c.symbol] : [])))
  withMove.forEach((c, i) => {
    if (c && c.symbol !== plain[i]?.symbol && !inPlain.has(c.symbol)) out.add(i)
  })
  return out
}
