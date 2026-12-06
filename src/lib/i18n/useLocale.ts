/**
 * The chosen language, and the words that go with it.
 *
 * A hook rather than a context provider: the locale is one value read in a
 * handful of places, and threading a provider through the tree would be
 * ceremony around a `useState` plus a `localStorage` write. The listener is
 * what makes it a hook at all — two components reading the language must not
 * disagree after the selector changes it, and a bare `useState` in each of
 * them would.
 */

import { useCallback, useEffect, useState } from 'react'
import { chromeFor, type Chrome } from './chrome'
import { chordName } from './notes'
import { cacheLocale, loadLocale, saveLocale, type Locale } from './locale'

type Listener = (l: Locale) => void
const listeners = new Set<Listener>()
let current: Locale | null = null

function get(): Locale {
  return (current ??= loadLocale())
}

/** Change the language everywhere at once. */
export function setLocale(locale: Locale): void {
  current = locale
  cacheLocale(locale)
  saveLocale(locale)
  /*
    Also on the document, so the page announces its language to a screen
    reader and to the browser's own translation prompt — which should stop
    offering to translate a page that is already in the reader's language.
  */
  if (typeof document !== 'undefined') document.documentElement.lang = locale
  for (const fn of listeners) fn(locale)
}

export function useLocale(): { locale: Locale; t: Chrome; setLocale: (l: Locale) => void } {
  const [locale, set] = useState<Locale>(get)

  useEffect(() => {
    listeners.add(set)
    return () => void listeners.delete(set)
  }, [])

  // Kept out of the render path: setting it during render would be a write
  // during someone else's render, and it only has to happen once per change.
  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = locale
  }, [locale])

  return { locale, t: chromeFor(locale), setLocale: useCallback(setLocale, []) }
}

/**
 * How chord symbols should be printed, alongside which language to print in.
 *
 * A preference rather than a locale, but it belongs here: it is a question
 * about how names are written, it changes for the same reasons the language
 * does, and every component that draws a chord symbol already reaches for
 * `useLocale`. Threading a `solfegeChords` prop through both ribbons, the
 * detail panel and the palette would be six more props carrying one bit.
 *
 * `App` publishes it from its stored preferences; nothing else writes it.
 */
let solfege = false
const solfegeListeners = new Set<(v: boolean) => void>()

/** The current setting, for prose composed outside React. */
export function solfegeOn(): boolean {
  return solfege
}

export function setSolfegeChords(on: boolean): void {
  if (on === solfege) return
  solfege = on
  for (const fn of solfegeListeners) fn(on)
}

/** `format(symbol)` — letters, or solfège where the reader asked for it. */
export function useChordName(): (symbol: string) => string {
  const { locale } = useLocale()
  const [on, setOn] = useState(solfege)
  useEffect(() => {
    solfegeListeners.add(setOn)
    return () => void solfegeListeners.delete(setOn)
  }, [])
  return useCallback((symbol: string) => chordName(symbol, locale, on), [locale, on])
}
