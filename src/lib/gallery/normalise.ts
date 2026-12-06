/**
 * What makes two published charts the same song (phase 72; identity v2 in
 * phase 82, P3).
 *
 * One pure module, used by the server as the authority (server/gallery.mjs
 * imports this very file — that is the "mirror") and by the client to know
 * what it will be told. Two normalisers, for two jobs:
 *
 *   - `identityKey(title, artist)` — strict. NFKC, casefold, every letter,
 *     mark and digit of every script kept, whitespace collapsed. Diacritics,
 *     articles, "feat." and qualifiers all stay: `Beyoncé` is not `Beyonce`
 *     here, and `夜に駆ける` is itself rather than an empty string (v1 kept
 *     ASCII only, so every Japanese title folded to nothing and two Japanese
 *     artists collided). Used for ownership, duplicates and grouping.
 *   - `searchAlias(text)` — loose. Diacritics dropped, a leading "the" off an
 *     artist, "feat./ft." and what follows, bracketed qualifiers and
 *     punctuation gone. Used only to find candidates and rank autocomplete,
 *     never to decide that two things are the same.
 *
 * "Unknown artist" is a display fallback, not identity: an entry with no
 * artist is grouped on its own (see `groupKeyOf`), so two songs that share a
 * title and lack an artist are two songs.
 *
 * `chordKey` re-spells every chord one way and keeps the structure (headers,
 * capo, bar lines, repeats); the fingerprint is identity and chords
 * together. Extensions are kept: `Am7` for `Am` is a different version.
 */

/** Bumped when either normaliser changes; stored beside keys built with it. */
export const NORMALISER_VERSION = 2

/** The display fallback for a missing artist, and every spelling of it that means "none". */
export const UNKNOWN_ARTIST = 'Unknown artist'
const UNKNOWN_SPELLINGS = new Set(['unknown artist', 'unknown', 'artiste inconnu', 'artista desconocido', 'artista desconhecido', '不明なアーティスト', 'n/a', '-', '?'])

/** NFKC and a full case fold (ß → ss, final sigma), letters/marks/digits of any script, single spaces. */
export function identityPart(s: string): string {
  return (s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ς/g, 'σ')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
}

/** The artist as identity: '' for none, or for any spelling of "unknown". */
export function artistIdentity(artist: string | null | undefined): string {
  const a = identityPart(artist ?? '')
  return UNKNOWN_SPELLINGS.has(a) || UNKNOWN_SPELLINGS.has((artist ?? '').trim().toLowerCase()) ? '' : a
}

/** `<title>|<artist>`, strict. An empty title stays empty so the caller can refuse it. */
export function identityKey(title: string, artist: string | null | undefined): string {
  return `${identityPart(title)}|${artistIdentity(artist)}`
}

/** True when the entry names no artist (after "Unknown artist" and its translations are read as none). */
export const hasNoArtist = (artist: string | null | undefined): boolean => artistIdentity(artist) === ''

/**
 * The group a published chart belongs to. With an artist it is the identity;
 * without one it is the identity plus the entry's own id, so no two
 * artist-less entries are ever grouped by title alone.
 */
export function groupKeyOf(title: string, artist: string | null | undefined, entryId: string): string {
  const k = identityKey(title, artist)
  return hasNoArtist(artist) ? `${k}~${entryId}` : k
}

const FEAT_RE = /\s(?:feat\.?|ft\.?|featuring)\s.*$/iu

/**
 * The loose form, for finding candidates. `artist: true` also drops a
 * leading "the". Latin diacritics go; other scripts' marks (a Japanese
 * dakuten, a Devanagari vowel sign) stay, because they are letters there.
 */
export function searchAlias(text: string | null | undefined, { artist = false }: { artist?: boolean } = {}): string {
  let s = (text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[([{［（【][^)\]}］）】]*[)\]}］）】]/gu, ' ')
    .replace(FEAT_RE, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/ß/g, 'ss')
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
  if (artist) s = s.replace(/^the\s+/, '')
  return s
}

/** The group key as phase 72 wrote it (v1), kept only so the backfill can report what moved. */
const QUALIFIERS = ['feat', 'ft', 'featuring', 'live', 'acoustic', 'remaster', 'remastered', 'version', 'demo', 'cover', 'unplugged', 'karaoke', 'instrumental', 'edit', 'mix']
const QUALIFIER_RE = new RegExp(`\\s+(?:${QUALIFIERS.join('|')})\\b.*$`, 'i')
const foldV1 = (s: string): string =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
    .replace(/\s+[-–—]\s+.*$/, ' ')
    .replace(QUALIFIER_RE, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
export function songKeyV1(title: string, artist: string | null | undefined): string {
  const t = foldV1(title ?? '').replace(/\s/g, '')
  const a = foldV1(artist ?? '').replace(/^the\s+/, '').replace(/\s/g, '')
  return `${t}|${a}`
}

/** The identity used for fingerprints and grouping. Phase 72 called it the song key. */
export const songKeyOf = identityKey

const ENHARMONIC: Record<string, string> = { 'A#': 'Bb', Db: 'C#', 'D#': 'Eb', Gb: 'F#', Ab: 'G#' }
const NOTE_RE = /^([A-G])(#{1,2}|b{1,2})?/

const spellNote = (n: string): string => ENHARMONIC[n] ?? n

/** Enharmonics one way, quality aliases folded, extensions kept, the bass note likewise. */
export function canonicalChord(symbol: string): string {
  const [head, bass] = symbol.split('/')
  const m = NOTE_RE.exec(head)
  if (!m) return symbol
  const root = spellNote(m[1] + (m[2] ?? ''))
  let q = head.slice(m[0].length)
  q = q
    .replace(/^(?:min|mi)(?![a-z])/i, 'm')
    .replace(/^-/, 'm')
    .replace(/^(?:M7|Maj7|MAJ7|Δ7|∆7|Δ|∆)/, 'maj7')
    .replace(/^\+/, 'aug')
    .replace(/^(?:°|o)(?=\d|$)/, 'dim')
  const bassPart = bass ? '/' + (NOTE_RE.test(bass) ? spellNote(bass.replace(NOTE_RE, (_, n, acc) => n + (acc ?? ''))) + bass.replace(NOTE_RE, '') : bass) : ''
  return root + q + bassPart
}

/** Extensions and alterations dropped: the triad quality and the bass only. */
export function bareChord(symbol: string): string {
  const c = canonicalChord(symbol)
  const [head, bass] = c.split('/')
  const m = NOTE_RE.exec(head)
  if (!m) return c
  const q = head.slice(m[0].length)
  const triad = /^dim/.test(q) ? 'dim' : /^aug/.test(q) ? 'aug' : /^m(?!aj)/.test(q) ? 'm' : ''
  return m[0] + triad + (bass ? '/' + bass : '')
}

const HEADER_RE = /^[[({]?\s*([a-z][a-z\s-]*?)\s*(\d+)?\s*[\])}]?\s*:?$/i
const NOISE_RE = /^(\|+|:\|+|\|+:|x\d+|\d+x|%|\/+|-+|=+|~+|\*+|\(\s*(?:x?\d+x?|repeat|rpt)\s*\)|\(\s*\d+\s*\))$/i

function chordLines(chords: string, spell: (s: string) => string): string {
  const out: string[] = []
  for (const raw of chords.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim().replace(/\s+/g, ' ')
    if (!line) continue
    if (/^capo\b/i.test(line)) {
      out.push(line.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' '))
      continue
    }
    const h = HEADER_RE.exec(line)
    if (h && !/^[A-G]/.test(line.replace(/^[[({]/, '')) ) {
      out.push(`${h[1].toLowerCase().replace(/\s+/g, ' ').trim()}${h[2] ? ` ${h[2]}` : ''}`)
      continue
    }
    out.push(line.split(' ').map((tok) => (NOISE_RE.test(tok) ? tok : spell(tok.replace(/[,;.]+$/, '')))).join(' '))
  }
  return out.join('\n')
}

export const chordKeyOf = (chords: string): string => chordLines(chords, canonicalChord)
export const bareKeyOf = (chords: string): string => chordLines(chords, bareChord)

async function sha256(s: string): Promise<string> {
  const bytes = new TextEncoder().encode(s)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface Normalised {
  songKey: string
  chordKey: string
  /** chordKey with extensions stripped — the canonical rule's "same chart differing by voicing". */
  bareKey: string
  fingerprint: string
}

export async function normaliseSong({ title, artist, chords }: { title: string; artist: string | null | undefined; chords: string }): Promise<Normalised> {
  const songKey = songKeyOf(title, artist)
  const chordKey = chordKeyOf(chords)
  return { songKey, chordKey, bareKey: bareKeyOf(chords), fingerprint: await sha256(`${songKey}\n${chordKey}`) }
}
