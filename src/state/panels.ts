/**
 * The four things that are either open or shut.
 *
 * The moments rail, the notes index, the About dialog, and — on a phone — the
 * header's control cluster. None of them knows about the music; they are the
 * app's furniture, and they were sitting in the same scope as the song, the
 * key overrides and the audio engine, where they added four names to a file
 * that already had twenty-three.
 *
 * Grouped because they answer one question ("what is on screen right now?"),
 * not because they are the same type. The rail and the notes index are also
 * mutually exclusive on a narrow screen, and having them in one place is what
 * would let that rule live somewhere other than in the caller's head.
 */

import { useCallback, useState } from 'react'

export interface Panels {
  railOpen: boolean
  notesOpen: boolean
  aboutOpen: boolean
  menuOpen: boolean
  /** Opens the rail and shuts the notes index — they compete for one slot. */
  toggleRail: () => void
  /** Opens the notes index and shuts the rail. */
  toggleNotes: () => void
  closeRail: () => void
  closeNotes: () => void
  setAboutOpen: (v: boolean) => void
  setMenuOpen: (v: boolean | ((prev: boolean) => boolean)) => void
  closeAll: () => void
}

export function usePanels(): Panels {
  // The rail was permanent and ate 224px of a screen that is already dense.
  // It is worth having on demand and not worth having always.
  const [railOpen, setRailOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  /** Phone only: the header's control cluster, collapsed by default. */
  const [menuOpen, setMenuOpen] = useState(false)

  /*
    The two side panels occupy the same slot, so opening one shuts the other.
    That rule was written out at both call sites and existed nowhere as a rule
    — which is how a third panel would have quietly broken it.
  */
  const toggleRail = useCallback(() => {
    setRailOpen((v) => !v)
    setNotesOpen(false)
  }, [])

  const toggleNotes = useCallback(() => {
    setNotesOpen((v) => !v)
    setRailOpen(false)
  }, [])

  const closeRail = useCallback(() => setRailOpen(false), [])
  const closeNotes = useCallback(() => setNotesOpen(false), [])

  const closeAll = useCallback(() => {
    setRailOpen(false)
    setNotesOpen(false)
    setAboutOpen(false)
    setMenuOpen(false)
  }, [])

  return {
    railOpen,
    notesOpen,
    aboutOpen,
    menuOpen,
    toggleRail,
    toggleNotes,
    closeRail,
    closeNotes,
    setAboutOpen,
    setMenuOpen,
    closeAll,
  }
}
