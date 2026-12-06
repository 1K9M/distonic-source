/**
 * Liner notes as the page receives them (gallery polish 2, C): written by a
 * model offline for a gallery song, validated before they were stored
 * (liner/generate.ts), served with the entry. Read defensively here — a field
 * of the wrong shape is dropped, and a song without notes shows the template
 * text, unchanged.
 */

import type { Locale } from './i18n/locale'

export interface LinerNotes {
  /** The song's main progression and what its chords do, above the sections (D531). */
  song?: string
  /** `covers`: later sections said in the same paragraph because they repeat the same chords (D487). */
  sections: { section: string; text: string; concepts: string[]; covers?: string[] }[]
  inside: { section: string; clause: string }[]
  chords: { symbol: string; section: string; text: string; concept: string | null }[]
}

const str = (v: unknown, max = 2000): string | null => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null)
const SLUG = /^[a-z][a-z-]{1,40}$/

function one(raw: unknown): LinerNotes | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const arr = (v: unknown) => (Array.isArray(v) ? v : [])
  const sections = arr(r.sections).flatMap((x) => {
    const s = x as Record<string, unknown>
    const section = str(s?.section, 60)
    const text = str(s?.text)
    return section && text ? [{ section, text, concepts: arr(s.concepts).filter((c): c is string => typeof c === 'string' && SLUG.test(c)) }] : []
  })
  const inside = arr(r.inside).flatMap((x) => {
    const s = x as Record<string, unknown>
    const section = str(s?.section, 60)
    const clause = str(s?.clause, 400)
    return section && clause ? [{ section, clause }] : []
  })
  const chords = arr(r.chords).flatMap((x) => {
    const c = x as Record<string, unknown>
    const symbol = str(c?.symbol, 32)
    const section = str(c?.section, 60)
    const text = str(c?.text, 800)
    return symbol && section && text ? [{ symbol, section, text, concept: typeof c.concept === 'string' && SLUG.test(c.concept) ? c.concept : null }] : []
  })
  return sections.length > 0 || chords.length > 0 ? { sections, inside, chords } : null
}

/** The notes in the reader's language, else English, else null. */
export function linerFor(raw: unknown, locale: Locale): LinerNotes | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  return one(r[locale]) ?? one(r.en)
}

/** The note for one chord where it is: its symbol, in its section. */
export function chordNote(notes: LinerNotes | null, symbol: string, section: string): LinerNotes['chords'][number] | null {
  if (!notes) return null
  const s = section.toLowerCase()
  return notes.chords.find((c) => c.symbol === symbol && c.section.toLowerCase() === s) ?? null
}
