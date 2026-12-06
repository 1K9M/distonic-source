import { Note } from 'tonal'
import INDEX from './song-index.json'

/**
 * Name a song from its chords alone.
 *
 * The index ships in the bundle because the app cannot fetch — `connect-src
 * 'none'` — and it stores interval shapes rather than chords so that a song
 * transposed to any key still matches. Roughly 1,100 songs from RS200
 * (CC-BY-4.0) and McGill Billboard (CC0): titles and chord shapes only, never
 * lyrics.
 *
 * It will usually find nothing, and that is the expected outcome. 1,100 songs
 * is a rounding error against everything anyone might paste, so a miss is not a
 * failure — it just means the sheet is saved untitled.
 */

const N = 8
const STRIDE = 1 // dense on the query side: more chances to hit a sparse index

/** Must match `bench/build-index.ts` exactly or nothing will ever match. */
function hashGram(gram: string): string {
  let h = 2166136261
  for (let i = 0; i < gram.length; i++) {
    h ^= gram.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

function shapeOf(symbols: string[]): string {
  const out: string[] = []
  let previous: number | null = null
  for (const s of symbols) {
    const root = s.match(/^[A-G][b#]*/)?.[0]
    if (!root) continue
    const c = Note.chroma(root)
    if (c === undefined) continue
    const minor = /^[A-G][b#]*m(?!aj)/.test(s) ? 'm' : ''
    if (previous !== null) out.push(`${(((c - previous) % 12) + 12) % 12}${minor}`)
    previous = c
  }
  return out.join('.')
}

export interface Identification {
  title: string
  /** Which corpus it came from, for the attribution CC-BY requires. */
  source: 'RS200' | 'Billboard'
  /** Distinctive shapes shared with the match. */
  hits: number
  /** 0-1. Not a probability — a share of the query's shapes that matched. */
  confidence: number
}

// The JSON's inferred literal types are too narrow to index generically.
const SONGS = INDEX.songs as unknown as Record<string, [string, string]>
const GRAMS = INDEX.grams as unknown as Record<string, string[]>

/** How many distinctive shapes must line up before a name is claimed. */
const MIN_HITS = 4

export function identifySong(symbols: string[]): Identification | null {
  const roots = symbols.filter((s) => /^[A-G]/.test(s))
  if (roots.length < N) return null

  /**
   * DISTINCT shapes, not occurrences.
   *
   * A four-chord loop played twelve times produces the same n-gram twelve
   * times. Counting those as twelve pieces of evidence let a plain I-V-vi-IV
   * — which is thousands of songs — confidently name one of them. It is one
   * piece of evidence repeated, and a repeated coincidence is still a
   * coincidence.
   */
  const distinctGrams = new Set<string>()
  for (let i = 0; i + N <= roots.length; i += STRIDE) {
    distinctGrams.add(hashGram(shapeOf(roots.slice(i, i + N))))
  }
  const queried = distinctGrams.size
  if (queried === 0) return null

  const counts = new Map<string, number>()
  for (const gram of distinctGrams) {
    for (const id of GRAMS[gram] ?? []) counts.set(id, (counts.get(id) ?? 0) + 1)
  }

  const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1])
  if (!best || best[1] < MIN_HITS) return null

  const entry = SONGS[best[0]]
  if (!entry) return null
  return {
    title: entry[0],
    source: entry[1] === 'R' ? 'RS200' : 'Billboard',
    hits: best[1],
    confidence: Math.min(1, best[1] / Math.max(1, queried)),
  }
}
