import { cloneElement, isValidElement, useEffect, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

/** Long enough for `.drawer-out` (180ms) to finish. */
export const LEAVE_MS = 200

type Drawer = ReactElement<{ leaving?: boolean }>

/**
 * Keeps the chord drawer on screen for its slide-out after App stops rendering
 * it (D394). The last drawer shown is replayed with `leaving`, so closing it —
 * or clearing the selection it described — slides out the chord the reader was
 * looking at rather than cutting to nothing.
 */
export function DrawerPresence({ children }: { children: ReactNode }) {
  const shown = isValidElement(children) ? (children as Drawer) : null
  const [last, setLast] = useState<Drawer | null>(null)
  if (shown && shown !== last) setLast(shown)

  const closing = shown === null && last !== null
  useEffect(() => {
    if (!closing) return
    const id = window.setTimeout(() => setLast(null), LEAVE_MS)
    return () => window.clearTimeout(id)
  }, [closing])

  if (shown) return shown
  return last ? cloneElement(last, { leaving: true }) : null
}
