/**
 * The song-notes writer as the page loads it: one separate chunk holding the
 * payload builder, the writer, the checks and the English pool. Nothing here
 * is in the main bundle (E7); `useSongNotes` imports this on demand. Another
 * language's pool is its own chunk, fetched only by a visitor reading in it
 * (phase 92).
 */

import { buildPayload } from '../../../liner/payload.ts'
import { writeNotes } from './compose.ts'
import POOLS from './pools/en.json'
import type { Notes, Pools } from './types.ts'

const OTHER: Record<string, () => Promise<{ default: unknown }>> = {
  fr: () => import('./pools/fr.json'),
  es: () => import('./pools/es.json'),
  pt: () => import('./pools/pt.json'),
  ja: () => import('./pools/ja.json'),
}

/** The pool for a language; null for one the writer does not speak. */
export async function poolFor(lang: string): Promise<Pools | null> {
  if (lang === 'en') return POOLS as Pools
  const load = OTHER[lang]
  return load ? ((await load()).default as Pools) : null
}

export function generate(entry: { chords: string; key_override: string | null; title?: string; artist?: string | null }, pools: Pools = POOLS as Pools, solfegeChords = false): Notes {
  return writeNotes(buildPayload({ title: entry.title ?? '', artist: entry.artist ?? null, chords: entry.chords, key_override: entry.key_override }), pools, { solfegeChords })
}

export const POOLS_VERSION = (POOLS as Pools).version
