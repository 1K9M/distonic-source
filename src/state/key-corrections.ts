/**
 * The keys the player has fixed by hand.
 *
 * Detection picks the wrong rotation of the right scale for about a fifth of
 * songs, and the player usually knows which chord is home — so the app has to
 * be correctable. There are two grains of correction and they are genuinely
 * different: one for the whole song, and one for a section, because a song
 * that modulates should not need the whole thing overridden to fix a bridge.
 *
 * `editing` is here rather than with the other UI state because the dialog it
 * opens exists only to produce a section correction. Which section is being
 * edited is a fact about the correction in progress, not about the furniture.
 */

import { useCallback, useState } from 'react'
import type { TonalCentre } from '../lib/types'

export interface KeyCorrections {
  /** The whole song's key, set by hand. Null means trust detection. */
  override: TonalCentre | null
  /** Per-section keys set by hand, by section index. */
  sections: Map<number, TonalCentre>
  /** The section whose key is being chosen, if the dialog is open. */
  editing: number | null

  setOverride: (centre: TonalCentre | null) => void
  edit: (sectionIndex: number | null) => void
  /** Set or, with null, clear one section's key. Closes the dialog either way. */
  pick: (sectionIndex: number, centre: TonalCentre | null) => void
  /** Forget every correction — a different song is being loaded. */
  reset: () => void
}

export function useKeyCorrections(): KeyCorrections {
  const [override, setOverride] = useState<TonalCentre | null>(null)
  const [sections, setSections] = useState<Map<number, TonalCentre>>(new Map())
  const [editing, setEditing] = useState<number | null>(null)

  const pick = useCallback((sectionIndex: number, centre: TonalCentre | null) => {
    setSections((m) => {
      const next = new Map(m)
      if (centre) next.set(sectionIndex, centre)
      else next.delete(sectionIndex)
      return next
    })
    setEditing(null)
  }, [])

  const reset = useCallback(() => {
    setOverride(null)
    setSections(new Map())
    setEditing(null)
  }, [])

  return {
    override,
    sections,
    editing,
    setOverride,
    edit: useCallback((sectionIndex: number | null) => setEditing(sectionIndex), []),
    pick,
    reset,
  }
}
