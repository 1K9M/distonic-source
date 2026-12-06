/**
 * Which language the app is speaking.
 *
 * Ordered by where the players are: English, then Spanish and Portuguese —
 * Brazil in particular is one of the largest guitar-learning populations
 * online — then Japanese and French.
 *
 * A locale is a preference, not a guess about a person: it is detected from
 * the browser once, then remembered, and always changeable.
 */

export const LOCALES = ['en', 'es', 'pt', 'ja', 'fr'] as const
export type Locale = (typeof LOCALES)[number]

export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
  ja: '日本語',
  fr: 'Français',
}

const KEY = 'harmony.locale.v1'

function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v)
}

/**
 * The browser's preference, narrowed to something we speak.
 *
 * `pt-BR` and `pt-PT` both land on `pt`: the differences that matter here are
 * vocabulary rather than grammar, and shipping one Portuguese well beats
 * shipping two badly.
 */
export function detectLocale(): Locale {
  if (typeof navigator === 'undefined') return 'en'
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag?.toLowerCase().split('-')[0]
    if (isLocale(base)) return base
  }
  return 'en'
}

export function loadLocale(): Locale {
  try {
    const stored = localStorage.getItem(KEY)
    if (isLocale(stored)) return stored
  } catch {
    /* private mode */
  }
  return detectLocale()
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(KEY, locale)
  } catch {
    /* quota, private mode */
  }
}

/**
 * The chosen locale, cached.
 *
 * `loadLocale()` reads storage, and the composer asks which language it is
 * writing in once per chord — on a long song that is hundreds of synchronous
 * `localStorage` reads per render. This is the same answer without the cost.
 *
 * `setLocale` in `./useLocale` writes through to it, so the cache cannot go
 * stale: there is no other way to change the language.
 */
let cached: Locale | null = null

export function currentLocale(): Locale {
  return (cached ??= loadLocale())
}

export function cacheLocale(locale: Locale): void {
  cached = locale
}
