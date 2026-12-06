/** The realisers by language (phase 92). */
import type { Words } from '../words.ts'
import { en } from './en.ts'
import { ES, es } from './es.ts'
import { FR, fr } from './fr.ts'
import { ja } from './ja.ts'
import { PT, pt } from './pt.ts'
import { makeRomance, type RomanceTable } from './romance.ts'

export const WORDS: Record<string, Words> = { en, fr, es, pt, ja }

const TABLES: Record<string, RomanceTable> = { fr: FR, es: ES, pt: PT }
const SOLFEGE: Record<string, Words> = {}

/** The words for a language; `solfegeChords` names chord roots in solfège, as the page does by default in French, Spanish and Portuguese. */
export function wordsFor(lang: string | undefined, solfegeChords = false): Words {
  if (solfegeChords && lang && TABLES[lang]) return (SOLFEGE[lang] ??= makeRomance(TABLES[lang], true))
  return (lang && WORDS[lang]) || en
}
