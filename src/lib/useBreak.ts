import { useEffect, useState } from 'react'

/**
 * Phase 91 (flag `ui.mobile`): the song page's three widths.
 *
 *   phone   < 640px   the mobile layout — header, insight, chords, play bar
 *   tablet  640–1023  the desktop layout, with the chord panel as a bottom sheet
 *   desk    ≥ 1024    unchanged
 *
 * Read from `matchMedia`, like `useSize`, so nothing re-renders while a
 * window is dragged except across a boundary.
 */
export type Break = 'phone' | 'tablet' | 'desk'

const PHONE = '(max-width: 639px)'
const TABLET = '(max-width: 1023px)'

function read(): Break {
  if (typeof matchMedia !== 'function') return 'desk'
  if (matchMedia(PHONE).matches) return 'phone'
  if (matchMedia(TABLET).matches) return 'tablet'
  return 'desk'
}

export function useBreak(): Break {
  const [b, setB] = useState<Break>(read)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const on = () => setB(read())
    on()
    const a = matchMedia(PHONE)
    const z = matchMedia(TABLET)
    a.addEventListener('change', on)
    z.addEventListener('change', on)
    return () => {
      a.removeEventListener('change', on)
      z.removeEventListener('change', on)
    }
  }, [])
  return b
}
