import { useEffect, useState } from 'react'

/**
 * True on phone-width screens. Drives the one structural difference in the
 * layout: the detail panel is a side drawer on a desktop and a full-screen
 * sheet on a phone, because 46vw of a 393px screen is 180px and a fretboard
 * does not fit in 180px.
 */
const QUERY = '(max-width: 767px)'

export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(
    () => typeof matchMedia === 'function' && matchMedia(QUERY).matches,
  )
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const mq = matchMedia(QUERY)
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}

/**
 * The song view's three sizes (song-view remodel).
 *
 * `useNarrow` answers one question — is this a phone — which was enough when
 * the only structural choice was panel-or-sheet. The stage has three: at
 * 1280 and up everything is as specified; between 900 and 1280 the hint goes
 * and the pills drop their numerals; below 900 the drawer becomes a sheet and
 * the cards shrink. Read from `matchMedia` rather than a resize listener, so
 * nothing re-renders while a window is being dragged.
 */
export type Size = 'sm' | 'md' | 'lg'

const MD = '(min-width: 900px)'
const LG = '(min-width: 1280px)'

function readSize(): Size {
  if (typeof matchMedia !== 'function') return 'lg'
  if (matchMedia(LG).matches) return 'lg'
  if (matchMedia(MD).matches) return 'md'
  return 'sm'
}

export function useSize(): Size {
  const [size, setSize] = useState<Size>(readSize)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const on = () => setSize(readSize())
    on()
    const a = matchMedia(MD)
    const b = matchMedia(LG)
    a.addEventListener('change', on)
    b.addEventListener('change', on)
    return () => {
      a.removeEventListener('change', on)
      b.removeEventListener('change', on)
    }
  }, [])
  return size
}
