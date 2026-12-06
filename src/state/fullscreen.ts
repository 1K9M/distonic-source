/**
 * Full screen, as one boolean the app can trust.
 *
 * The browser owns the real state: Escape leaves full screen without asking
 * us, and a tab switch can too. So the hook listens rather than remembers,
 * and `on` is what the document says — except where the browser cannot go
 * full screen at all, where `on` is our own flag and the app hides its chrome
 * as it would have anyway. Either way the caller sees the same two verbs.
 */

import { useCallback, useEffect, useState } from 'react'
import { canGoFullscreen, exitFullscreen, isFullscreen, onFullscreenChange, requestFullscreen } from '../lib/fullscreen'

export interface Fullscreen {
  on: boolean
  enter(): void
  exit(): void
  toggle(): void
}

export function useFullscreen(): Fullscreen {
  const [on, setOn] = useState(isFullscreen)
  const [fallback, setFallback] = useState(false)

  useEffect(() => onFullscreenChange(setOn), [])

  // The browser handles Escape in real full screen; the fallback has to.
  useEffect(() => {
    if (!fallback) return
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFallback(false)
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [fallback])

  const enter = useCallback(() => {
    if (!canGoFullscreen()) {
      setFallback(true)
      return
    }
    void requestFullscreen().then((went) => {
      if (!went) setFallback(true)
    })
  }, [])
  const exit = useCallback(() => {
    setFallback(false)
    void exitFullscreen()
  }, [])
  const active = on || fallback
  const toggle = useCallback(() => (active ? exit() : enter()), [active, enter, exit])

  return { on: active, enter, exit, toggle }
}
