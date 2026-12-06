/**
 * What the reader is looking at.
 *
 * Four pieces of state that only make sense together: the chord chosen, the
 * chord merely pointed at, a palette chord being previewed on the neck, and
 * the move being traced across other songs. They were four unrelated names in
 * a file of twenty-three, with one rule between them living in a bare effect.
 *
 * That rule is the reason this is a unit rather than four `useState` calls:
 * choosing a chord cancels a palette preview. They are two answers to the same
 * question — "what should the fretboard draw?" — and the fretboard can only
 * draw one, so the state that decides has to be the state that enforces it.
 */

import { useCallback, useState } from 'react'
import type { PaletteChord } from '../lib/palette'

export interface Selection {
  /** Index of the chosen chord, or null. */
  selected: number | null
  /**
   * A chord under the pointer, lit without being selected.
   *
   * Both devices have a gesture for it now: hover on a pointer, press-and-hold
   * on a finger. What they share is meaning — show me that one, I am not done
   * with where I am.
   */
  hovered: number | null
  /** A chord in the key palette being pointed at, drawn on the neck. */
  preview: PaletteChord | null
  /** The chord whose move is being traced through other songs. */
  finding: number | null

  select: (index: number | null) => void
  setHovered: (index: number | null) => void
  setPreview: (chord: PaletteChord | null) => void
  setFinding: (index: number | null) => void
  /** Escape, and anything else that means "never mind". */
  clear: () => void
}

export function useSelection(): Selection {
  const [selected, setSelected] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [preview, setPreview] = useState<PaletteChord | null>(null)
  const [finding, setFinding] = useState<number | null>(null)

  /*
    Choosing a chord cancels a palette preview, in the same update rather than
    in an effect that runs after the paint. As an effect it was a frame of the
    neck showing the previewed chord while the panel already showed the chosen
    one — small, but the kind of flicker nobody can describe well enough to
    file.
  */
  const select = useCallback((index: number | null) => {
    setSelected(index)
    setPreview(null)
  }, [])

  const clear = useCallback(() => {
    setSelected(null)
    setPreview(null)
  }, [])

  return {
    selected,
    hovered,
    preview,
    finding,
    select,
    setHovered,
    setPreview,
    setFinding,
    clear,
  }
}
