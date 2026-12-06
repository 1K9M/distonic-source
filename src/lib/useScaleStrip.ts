import { useCallback, useState } from 'react'

/**
 * Phase 91, block 2: whether the phone's scale strip is open. Folded by
 * default; the choice is kept per browser, and a browser that will not
 * store it still opens and closes the strip.
 */
const KEY = 'distonic.scaleStrip'

export function useScaleStrip(): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'open'
    } catch {
      return false
    }
  })
  const toggle = useCallback(() => {
    setOpen((v) => {
      try {
        localStorage.setItem(KEY, v ? 'closed' : 'open')
      } catch {
        // Private mode: the strip still opens, it just is not remembered.
      }
      return !v
    })
  }, [])
  return [open, toggle]
}
