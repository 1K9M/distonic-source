/** /learn's strings by locale (phase 75); EN is the owner's text, the others follow its keys. */

import { en, type ConceptText, type LearnStrings } from './learn.en.ts'
import { fr } from './learn.fr.ts'
import { es } from './learn.es.ts'
import { pt } from './learn.pt.ts'
import { ja } from './learn.ja.ts'
import type { Locale } from './locale.ts'

export type { ConceptText, LearnStrings }

const ALL: Record<Locale, LearnStrings> = { en, fr, es, pt, ja }

export function learnStrings(locale: Locale): LearnStrings {
  return ALL[locale] ?? en
}

/** `{n}`-style placeholders, the way chrome.ts fills them. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m))
}
