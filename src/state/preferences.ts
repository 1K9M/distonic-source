/**
 * Settings that outlive the session.
 *
 * A thin wrapper, and worth having anyway: it puts the load and the save in
 * one place, so nothing can read preferences from storage without also writing
 * them back, and `App` stops carrying an effect whose only job is persistence.
 */

import { useCallback, useEffect, useState } from 'react'
import { loadPrefs, savePrefs, type Prefs } from '../lib/storage'

export interface Preferences {
  prefs: Prefs
  /** Change one setting. Persisted on the next paint, not on a timer. */
  set: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void
}

export function usePreferences(): Preferences {
  const [prefs, setPrefs] = useState(loadPrefs)

  useEffect(() => savePrefs(prefs), [prefs])

  const set = useCallback(
    <K extends keyof Prefs>(key: K, value: Prefs[K]) =>
      setPrefs((p) => (p[key] === value ? p : { ...p, [key]: value })),
    [],
  )

  return { prefs, set }
}
