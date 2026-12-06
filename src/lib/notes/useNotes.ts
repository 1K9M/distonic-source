/**
 * Song notes for whatever is on screen (song-notes pilot, C6): the gallery's
 * cached set when one was served for this chart, else written here, in the
 * browser, from the chart — the same function either way, so a private song
 * gets exactly what it would get published. In the visitor's language
 * (phase 92): a served set is English, so another language is written here.
 */

import { useEffect, useState } from 'react'
import type { LinerNotes } from '../liner.ts'

export interface SongNotes extends LinerNotes {
  writer: 'notes-v1'
  keyLine?: string
  /** Said once, under the key line (review A1). */
  convention?: string
}

/** A served set, when it is this writer's and has the shape the page renders. */
export function servedNotes(raw: unknown, lang = 'en'): SongNotes | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { writer?: unknown } & Record<string, unknown>
  if (r.writer !== 'notes-v1' || !r[lang] || typeof r[lang] !== 'object') return null
  const en = r[lang] as Partial<SongNotes>
  if (!Array.isArray(en.sections) || !Array.isArray(en.inside) || !Array.isArray(en.chords)) return null
  return { writer: 'notes-v1', sections: en.sections, inside: en.inside, chords: en.chords, ...(typeof en.song === 'string' ? { song: en.song } : {}), ...(typeof en.convention === 'string' ? { convention: en.convention } : {}) }
}

export function useSongNotes(enabled: boolean, chart: string, key: string | null, served: unknown, lang = 'en', solfegeChords = false): SongNotes | null {
  const cached = enabled ? servedNotes(served, lang) : null
  const [local, setLocal] = useState<{ chart: string; key: string | null; lang: string; solfege: boolean; notes: SongNotes | null } | null>(null)
  useEffect(() => {
    if (!enabled || cached || !chart.trim()) return
    let live = true
    void import('./load.ts').then(async ({ generate, poolFor }) => {
      const pools = await poolFor(lang).catch(() => null)
      if (!live) return
      try {
        if (!pools) throw new Error(`no pool for ${lang}`)
        const n = generate({ chords: chart, key_override: key }, pools, solfegeChords)
        setLocal({ chart, key, lang, solfege: solfegeChords, notes: { writer: 'notes-v1', ...(n.song ? { song: n.song } : {}), sections: n.sections, inside: n.inside, chords: n.chords, keyLine: n.keyLine, convention: n.convention } })
      } catch {
        // A chart the writer cannot read keeps the template text.
        setLocal({ chart, key, lang, solfege: solfegeChords, notes: null })
      }
    })
    return () => {
      live = false
    }
  }, [enabled, cached, chart, key, lang, solfegeChords])
  if (!enabled) return null
  if (cached) return cached
  return local && local.chart === chart && local.key === key && local.lang === lang && local.solfege === solfegeChords ? local.notes : null
}
