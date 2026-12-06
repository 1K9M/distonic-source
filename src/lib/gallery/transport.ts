/**
 * The two requests the gallery needs, and the only path this directory may
 * name (guardrails.test.ts): `/g`. Publishing posts the chords-only body;
 * opening takes the id in a header — a header rather than a path so the
 * literal stays `'/g'` — and returns the entry as data.
 */

export interface GalleryEntryData {
  id: string
  title: string
  artist: string | null
  chords: string
  key: string | null
  versions?: unknown[]
  /** Other entries sharing this one's concepts (phase 75, block 5). */
  like?: unknown[]
}

/** A gallery song that uses a concept, and where (phase 75). */
export interface ConceptSongData {
  id: string
  title: string
  artist: string | null
  key: string | null
  /** Index of the chord where it happens, in playing order. */
  ordinal: number
  section: string
  symbol: string
}

/** The concept page's one answer: the songs and the count they are drawn from (phase 76, block 4). */
export interface ConceptAnswerData {
  songs: ConceptSongData[]
  /** Visible gallery songs in all. */
  total: number
  /** Of which use this concept. */
  count: number
  section: string | null
}

export interface GalleryTransport {
  publish(body: unknown): Promise<{ status: number; body: unknown }>
  get(id: string): Promise<{ status: number; body: GalleryEntryData | null }>
  /** Songs tagged with a concept and their count — the id in a header, so the path stays `/g` (phase 75). */
  learn(concept: string): Promise<{ status: number; body: ConceptAnswerData | null }>
}

export function httpGalleryTransport(): GalleryTransport {
  return {
    async publish(body) {
      try {
        const r = await fetch('/g', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          credentials: 'same-origin',
        })
        const text = await r.text()
        let parsed: unknown = null
        try {
          parsed = text ? JSON.parse(text) : null
        } catch {
          parsed = null
        }
        return { status: r.status, body: parsed }
      } catch {
        return { status: 0, body: null }
      }
    },
    async get(id) {
      try {
        const r = await fetch('/g', { headers: { 'x-gallery': id }, credentials: 'same-origin' })
        if (r.status !== 200) return { status: r.status, body: null }
        return { status: 200, body: (await r.json()) as GalleryEntryData }
      } catch {
        return { status: 0, body: null }
      }
    },
    async learn(concept) {
      try {
        const r = await fetch('/g', { headers: { 'x-learn': concept }, credentials: 'same-origin' })
        if (r.status !== 200) return { status: r.status, body: null }
        return { status: 200, body: (await r.json()) as ConceptAnswerData }
      } catch {
        return { status: 0, body: null }
      }
    },
  }
}
