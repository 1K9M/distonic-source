/**
 * Press and hold a chord to look at it without going there.
 *
 * A mouse can point at something without committing to it; a finger cannot,
 * which is why the hover preview was desktop-only at first. But the gesture a
 * finger *does* have is the hold, and it means the same thing: show me that
 * one, I am not done with where I am.
 *
 * That distinction is the whole point on a phone, where tapping a chord
 * scrolls the detail panel to it and loses your place. A hold lights the
 * keyboard and the notes and changes nothing else; lifting puts it back.
 *
 * Two details that decide whether it feels broken:
 *
 *   - A hold that has fired must swallow the click that follows it, or the
 *     preview ends by selecting the very chord you were only peeking at.
 *   - A finger that moves is scrolling, not holding. Cancelling on movement
 *     is what stops the ribbon becoming impossible to scroll past.
 */

import { useCallback, useEffect, useRef } from 'react'

/** Long enough not to fire while scrolling, short enough not to feel stuck. */
const HOLD_MS = 350

/** A finger that travels further than this was never holding still. */
const SLOP_PX = 10

export interface LongPressHandlers {
  onTouchStart: (e: React.TouchEvent) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: () => void
  onTouchCancel: () => void
  onContextMenu: (e: React.SyntheticEvent) => void
}

/**
 * @param onPreview called with true when the hold fires, false when it ends
 * @param enabled   off on a pointer device, where hover already does this
 */
export function useLongPress(
  onPreview: ((on: boolean) => void) | undefined,
  enabled: boolean,
): { handlers: LongPressHandlers; swallowClick: () => boolean } {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }, [])

  // A component unmounting mid-hold must not fire into a dead tree.
  useEffect(() => clear, [clear])

  const end = useCallback(() => {
    clear()
    origin.current = null
    if (fired.current) onPreview?.(false)
    // `fired` is deliberately left set: the click that follows this touch has
    // not happened yet, and swallowClick is what reads it.
  }, [clear, onPreview])

  const handlers: LongPressHandlers = {
    onTouchStart: (e) => {
      if (!enabled || !onPreview) return
      const t = e.touches[0]
      if (!t) return
      origin.current = { x: t.clientX, y: t.clientY }
      fired.current = false
      clear()
      timer.current = setTimeout(() => {
        fired.current = true
        onPreview(true)
        // A short tick, where the platform offers one, so the hold is felt
        // rather than only seen — the finger is covering what it revealed.
        navigator.vibrate?.(8)
      }, HOLD_MS)
    },
    onTouchMove: (e) => {
      const start = origin.current
      const t = e.touches[0]
      if (!start || !t) return
      if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > SLOP_PX) {
        // Scrolling. If the preview had already opened, close it.
        if (fired.current) {
          fired.current = false
          onPreview?.(false)
        }
        clear()
        origin.current = null
      }
    },
    onTouchEnd: end,
    onTouchCancel: end,
    // Otherwise iOS raises the copy/share callout over the chord being held.
    onContextMenu: (e) => {
      if (enabled) e.preventDefault()
    },
  }

  /** True if a hold just happened, meaning the click after it is not a tap. */
  const swallowClick = useCallback(() => {
    if (!fired.current) return false
    fired.current = false
    return true
  }, [])

  return { handlers, swallowClick }
}

/**
 * The same gesture, for a list whose items are rendered inline.
 *
 * `useLongPress` sits inside one item; this sits above a whole row of them and
 * hands out handlers per index. Both exist because the two ribbons are built
 * differently — the vertical one has a real ChordRow component, the horizontal
 * one maps buttons inline, and a hook cannot be called inside that map.
 *
 * One instance is enough: a hold is one finger, and a second finger arriving
 * mid-hold is not a gesture this needs to model.
 */
export function useLongPressList(
  onPreview: ((index: number | null) => void) | undefined,
  enabled: boolean,
): { handlersFor: (index: number) => LongPressHandlers; swallowClick: () => boolean } {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }, [])

  useEffect(() => clear, [clear])

  const end = useCallback(() => {
    clear()
    origin.current = null
    if (fired.current) onPreview?.(null)
  }, [clear, onPreview])

  const handlersFor = useCallback(
    (index: number): LongPressHandlers => ({
      onTouchStart: (e) => {
        if (!enabled || !onPreview) return
        const t = e.touches[0]
        if (!t) return
        origin.current = { x: t.clientX, y: t.clientY }
        fired.current = false
        clear()
        timer.current = setTimeout(() => {
          fired.current = true
          onPreview(index)
          navigator.vibrate?.(8)
        }, HOLD_MS)
      },
      onTouchMove: (e) => {
        const start = origin.current
        const t = e.touches[0]
        if (!start || !t) return
        if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > SLOP_PX) {
          if (fired.current) {
            fired.current = false
            onPreview?.(null)
          }
          clear()
          origin.current = null
        }
      },
      onTouchEnd: end,
      onTouchCancel: end,
      onContextMenu: (e) => {
        if (enabled) e.preventDefault()
      },
    }),
    [clear, enabled, end, onPreview],
  )

  const swallowClick = useCallback(() => {
    if (!fired.current) return false
    fired.current = false
    return true
  }, [])

  return { handlersFor, swallowClick }
}
