/**
 * Which phrasebook speaks which language.
 *
 * The one place that knows the set. `PROSE_LOCALES` in the chrome catalogue is
 * derived from it, so the selector's "still in English" notice cannot drift
 * out of step with what is actually implemented — the notice disappears for a
 * language on the same commit that gives it a phrasebook, or not at all.
 */

import type { Locale } from '../i18n/locale'
import type { Phrases } from './phrases'
import { en } from './en.phrases'
import { es } from './es.phrases'
import { fr } from './fr.phrases'
import { ja } from './ja.phrases'
import { pt } from './pt.phrases'

const BOOKS: Partial<Record<Locale, Phrases>> = { en, es, fr, ja, pt }

export function phrasesFor(locale: Locale): Phrases {
  return BOOKS[locale] ?? en
}

/** Languages whose explanations are translated, not just their menus. */
export function translatedProse(): Locale[] {
  return Object.keys(BOOKS) as Locale[]
}
