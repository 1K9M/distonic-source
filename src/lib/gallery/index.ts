/**
 * The gallery (phase 71): publish the chords of a song to a public page.
 *
 * What leaves the browser is built here from the parsed song's chords and
 * the columns they sit at — never from the words. This directory does not
 * read them (guardrails.test.ts forbids the word), and the body it sends has
 * no field that could carry them; the server refuses any line that is not
 * chord grammar besides. A private share link (D367) is still the way to
 * send a friend the whole sheet.
 */

import type { ModeName, Song, TonalCentre } from '../types'
import { MODES } from '../types'
import { type GalleryEntryData, type GalleryTransport, httpGalleryTransport } from './transport'

export const SITE = 'https://distonic.app'
const ID = /^[a-km-zA-HJ-NP-Z2-9]{8}$/

/**
 * The closed vocabulary a published header may use (phase 82, P1). A
 * heading is the one place a person's own words could ride along with the
 * chords — `[Private rehearsal note]` is a section name to the parser — so
 * before anything is sent, every name is mapped to one of these, with the
 * number the heading carried if it carried one. Anything not recognisably
 * structure becomes `Section N`, N its place in the song. The localised
 * name the reader sees is drawn on this side and never sent.
 */
export const SECTION_KINDS = ['intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'solo', 'interlude', 'outro', 'section'] as const
export type SectionKind = (typeof SECTION_KINDS)[number]

const KIND_WORDS: [RegExp, SectionKind][] = [
  [/^(?:pre[-\s]?(?:chorus|refrain|hook)|prechorus|build|b\s?melo|bメロ)$/, 'pre-chorus'],
  [/^(?:intro|introduction|intro riff|opening)$/, 'intro'],
  [/^(?:verse|verso|couplet|strophe|estrofa|a\s?melo|aメロ)$/, 'verse'],
  [/^(?:chorus|refrain|hook|estribillo|coro|refrão|ritornello|サビ)$/, 'chorus'],
  [/^(?:bridge|middle|middle\s?8|middle eight|pont|puente|ponte|cメロ)$/, 'bridge'],
  [/^(?:solo|guitar solo|piano solo|keyboard solo|sax solo|lead)$/, 'solo'],
  [/^(?:interlude|instrumental|break|breakdown|link|turnaround|vamp|riff|interludio|間奏)$/, 'interlude'],
  [/^(?:outro|coda|ending|end|tag|fade|fade out|final|fin)$/, 'outro'],
]

const title = (k: SectionKind) => (k === 'pre-chorus' ? 'Pre-chorus' : k.charAt(0).toUpperCase() + k.slice(1))

/** A section name as it may leave the browser: a word from the closed list, and a number. */
export function publishedSectionName(name: string, position: number): string {
  const n = name.normalize('NFKC').toLowerCase().replace(/[:：]+$/, '').replace(/\s+/g, ' ').trim()
  // A trailing number or roman numeral, or a repeat mark like (x2), is structure; keep the number only.
  const m = /^(.*?)(?:\s*(\d{1,2}))?(?:\s*\(?x?\d\)?|\s*x\d)?$/.exec(n)
  let word = (m?.[1] ?? n).replace(/[^\p{L}\p{N}\s-]/gu, '').trim()
  let num = m?.[2]
  const roman = /^(.*\S)\s+(i{1,3}|iv|v|vi{1,3}|ix|x)$/.exec(word)
  if (!num && roman && !/^middle$/.test(roman[1])) {
    word = roman[1]
    num = String(['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'].indexOf(roman[2]) + 1)
  }
  if (word === 'middle' && num === '8') num = undefined
  const kind = KIND_WORDS.find(([re]) => re.test(word))?.[1]
  if (!kind) return `Section ${position}`
  return num ? `${title(kind)} ${Number(num)}` : title(kind)
}

/**
 * Headers and chord lines, in the song's order, with each chord at the
 * column it was typed at, so the Sheet view keeps its spacing. A ChordPro
 * line yields one chord line at the columns the chords sat over. Headers go
 * through `publishedSectionName` — nothing typed as a heading is sent as typed.
 */
export function chordsOnly(song: Song): string {
  const out: string[] = []
  let position = 0
  for (const section of song.sections) {
    const lines = section.lines.filter((l) => l.chords.length > 0)
    if (lines.length === 0) continue
    position++
    if (out.length > 0) out.push('')
    if (section.name !== 'Song') out.push(`[${publishedSectionName(section.name, position)}]`)
    for (const line of lines) {
      let text = ''
      for (const c of line.chords) {
        const at = Math.max(c.charIndex, text.length === 0 ? 0 : text.length + 1)
        text = text.padEnd(at, ' ') + c.symbol
      }
      out.push(text)
    }
  }
  return out.join('\n')
}

/** A title line of the sheet, split into the song and who sings it when the shape is obvious. */
export function guessNames(title: string): { title: string; artist: string } {
  const t = title.trim()
  if (!t || /^untitled/i.test(t)) return { title: '', artist: '' }
  const dash = /^(.+?)\s+[-–—]\s+(.+)$/.exec(t)
  if (dash) return { title: dash[1].trim(), artist: dash[2].trim() }
  const by = /^(.+?)\s+by\s+(.+)$/i.exec(t)
  if (by) return { title: by[1].trim(), artist: by[2].trim() }
  return { title: t, artist: '' }
}

export type PublishOutcome = { ok: true; id: string; url: string; existing: boolean } | { ok: false; reason: string; line?: number }

export async function publish(
  { song, title, artist, centre }: { song: Song; title: string; artist: string; centre: TonalCentre | null },
  transport: GalleryTransport = httpGalleryTransport(),
): Promise<PublishOutcome> {
  const body = {
    title: title.trim(),
    artist: artist.trim() || null,
    chords: chordsOnly(song),
    key: centre ? { tonic: centre.tonic, mode: centre.mode } : null,
  }
  const r = await transport.publish(body)
  const b = (r.body ?? {}) as { id?: unknown; reason?: unknown; line?: unknown }
  if ((r.status === 200 || r.status === 201) && typeof b.id === 'string') return { ok: true, id: b.id, url: `${SITE}/g/${b.id}`, existing: r.status === 200 }
  if (r.status === 0) return { ok: false, reason: 'network' }
  if (r.status === 429) return { ok: false, reason: 'quota' }
  const reason = typeof b.reason === 'string' ? b.reason : `http-${r.status}`
  return typeof b.line === 'number' ? { ok: false, reason, line: b.line } : { ok: false, reason }
}

/** The id in `/g/<id>` or `/g/<id>/<slug>`, or null. */
export function galleryInAddress(): string | null {
  const m = /^\/g\/([a-km-zA-HJ-NP-Z2-9]{8})(?:\/[a-z0-9-]*)?$/.exec(location.pathname)
  return m ? m[1] : null
}

export interface OtherVersion {
  id: string
  title: string
  artist: string | null
  key: string | null
  opened: number
}

export interface LikeSong {
  id: string
  title: string
  artist: string | null
}

export interface OpenedEntry {
  sheet: string
  title: string
  artist: string | null
  centre: TonalCentre | null
  /** The song's other visible versions (phase 72), most opened first. */
  versions: OtherVersion[]
  /** Songs sharing this one's concepts (phase 75), most shared first. */
  like: LikeSong[]
  /** Gallery polish 2, C: the model-written notes, every language, unread until shown (src/lib/liner.ts). */
  liner?: unknown
}

const centreOf = (key: string | null): TonalCentre | null => {
  if (!key) return null
  const [tonic, mode] = key.split(' ')
  return tonic && (MODES as readonly string[]).includes(mode) ? { tonic, mode: mode as ModeName } : null
}

/** The entry as a sheet the app can analyse — shown, not kept, like the landing song (D368). */
export async function openEntry(id: string, transport: GalleryTransport = httpGalleryTransport(), attempts = 3): Promise<OpenedEntry | null> {
  if (!ID.test(id)) return null
  // A dropped request on a fresh load must not leave the landing page under a song's title (phase 76, block 6): try again, twice.
  let r = await transport.get(id)
  for (let i = 1; i < attempts && r.status !== 200 && r.status !== 404; i++) {
    await new Promise((res) => setTimeout(res, 300 * i))
    r = await transport.get(id)
  }
  const e: GalleryEntryData | null = r.status === 200 ? r.body : null
  if (!e || typeof e.chords !== 'string' || typeof e.title !== 'string') return null
  const versions: OtherVersion[] = []
  for (const raw of Array.isArray(e.versions) ? e.versions : []) {
    const v = raw as Partial<OtherVersion> | null
    if (!v || typeof v.id !== 'string' || typeof v.title !== 'string') continue
    versions.push({ id: v.id, title: v.title, artist: typeof v.artist === 'string' ? v.artist : null, key: typeof v.key === 'string' ? v.key : null, opened: typeof v.opened === 'number' ? v.opened : 0 })
  }
  const like: LikeSong[] = []
  for (const raw of Array.isArray(e.like) ? e.like : []) {
    const v = raw as Partial<LikeSong> | null
    if (!v || typeof v.id !== 'string' || !ID.test(v.id) || typeof v.title !== 'string') continue
    like.push({ id: v.id, title: v.title, artist: typeof v.artist === 'string' ? v.artist : null })
  }
  return { sheet: e.chords, title: e.title, artist: typeof e.artist === 'string' ? e.artist : null, centre: centreOf(e.key), versions, like: like.slice(0, 3), ...((e as { liner?: unknown }).liner ? { liner: (e as { liner?: unknown }).liner } : {}) }
}

// ------------------------------------------------------------------ learn ---

import type { ConceptAnswerData, ConceptSongData } from './transport'
export type { ConceptAnswerData, ConceptSongData }

const CONCEPT = /^[a-z][a-z-]{1,40}$/

export interface ConceptSongs {
  songs: ConceptSongData[]
  /** Share of visible gallery songs that use the concept, 0–100; null when the gallery has none. */
  pct: number | null
  section: string | null
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * The songs a concept page lists and the share they are drawn from, from
 * one answer, so the two agree (phase 76, block 4). A failed request is
 * retried twice and then reported as `null` — the page shows a retry, not
 * "no songs". An empty list is a real answer.
 */
export async function conceptSongs(concept: string, transport: GalleryTransport = httpGalleryTransport(), attempts = 3): Promise<ConceptSongs | null> {
  if (!CONCEPT.test(concept)) return null
  for (let i = 0; i < attempts; i++) {
    const r = await transport.learn(concept)
    if (r.status === 404) return null
    if (r.status === 200 && r.body && Array.isArray(r.body.songs)) {
      const songs = r.body.songs
        .filter((s) => s && ID.test(String(s.id)) && typeof s.title === 'string')
        .slice(0, 3)
        .map((s) => ({ id: s.id, title: s.title, artist: typeof s.artist === 'string' ? s.artist : null, key: typeof s.key === 'string' ? s.key : null, ordinal: Number(s.ordinal) || 0, section: typeof s.section === 'string' ? s.section : '', symbol: typeof s.symbol === 'string' ? s.symbol : '' }))
      const total = Number(r.body.total) || 0
      const count = Number(r.body.count) || 0
      return { songs, pct: total > 0 && count > 0 ? Math.round((100 * count) / total) : null, section: typeof r.body.section === 'string' ? r.body.section : null }
    }
    if (i < attempts - 1) await wait(300 * (i + 1))
  }
  return null
}

/** The server's slug rule, mirrored so a link lands on the canonical address without a redirect. */
function slugOf(title: string, artist: string | null): string {
  const s = `${title} ${artist ?? ''}`.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return s.slice(0, 80).replace(/-+$/, '') || 'chords'
}

/** The deep link into a gallery page at the chord where it happens (§5): the fragment, which the server never sees. */
export function entryLink(song: { id: string; title: string; artist: string | null; ordinal: number }): string {
  return `/g/${song.id}/${slugOf(song.title, song.artist)}#at=${song.ordinal}`
}

/** The chord a gallery deep link points at, or null. */
export function atInAddress(): number | null {
  const m = /^#at=(\d{1,5})$/.exec(location.hash)
  return m ? Number(m[1]) : null
}
