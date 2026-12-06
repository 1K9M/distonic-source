/**
 * Build the song-identification index, compiled into the bundle at build time.
 *
 * The app cannot fetch — `connect-src 'none'` — so recognition has to ship with
 * it. That makes size a design input, and it is why the index stores interval
 * shapes rather than chords.
 *
 * TRANSPOSITION INVARIANCE is the whole trick. The same song in a different key
 * is the same song, so nothing absolute can be stored. Each progression becomes
 * a sequence of (semitones from the previous root, quality), which is identical
 * whether it was played in E or in Ab.
 *
 * Sources: RS200 (CC-BY-4.0, attribution required and displayed in the app) and
 * McGill Billboard (CC0). Titles and chord shapes only — no lyrics.
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Note } from 'tonal'
import { loadRS200 } from './adapters/rs200'
import { loadBillboard } from './adapters/billboard'

/** Consecutive roots reduced to intervals, with a coarse quality flag. */
function shapeOf(symbols: string[]): string {
  const out: string[] = []
  let previous: number | null = null
  for (const s of symbols) {
    const root = s.match(/^[A-G][b#]*/)?.[0]
    if (!root) continue
    const c = Note.chroma(root)
    if (c === undefined) continue
    // Quality reduced to minor-or-not: the corpora disagree constantly about
    // sevenths and extensions, and matching on them would reject correct hits.
    const minor = /^[A-G][b#]*m(?!aj)/.test(s) ? 'm' : ''
    if (previous !== null) out.push(`${(((c - previous) % 12) + 12) % 12}${minor}`)
    previous = c
  }
  return out.join('.')
}

const N = 8 // n-gram length: long enough to be distinctive, short enough to hit
const STRIDE = 2 // index every other n-gram; a paste produces plenty to hit with

/**
 * Grams are hashed to short keys. Stored verbatim the index was 738 KB against
 * a 320 KB bundle, and the literal interval string is never needed — only
 * whether two of them are equal.
 */
export function hashGram(gram: string): string {
  let h = 2166136261
  for (let i = 0; i < gram.length; i++) {
    h ^= gram.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

export function ngrams(symbols: string[], n = N, stride = 1): string[] {
  const roots = symbols.filter((s) => /^[A-G]/.test(s))
  const out: string[] = []
  for (let i = 0; i + n <= roots.length; i += stride) out.push(hashGram(shapeOf(roots.slice(i, i + n))))
  return out
}

interface Entry { t: string; a: string; s: string }

const songs = new Map<string, Entry>()
let nextId = 0
const shortId = new Map<string, string>()
const idFor = (k: string) => {
  if (!shortId.has(k)) shortId.set(k, (nextId++).toString(36))
  return shortId.get(k)!
}

for (const song of loadRS200()) {
  if (song.analyst !== 'dt') continue // one analysis per song is enough here
  const symbols = song.events.map((e) => e.symbol).filter((s): s is string => !!s)
  if (symbols.length < N) continue
  const title = song.title.replace(/\b\w/g, (c) => c.toUpperCase())
  songs.set(idFor(`rs:${song.id}`), { t: title, a: 'R', s: symbols.join(' ') })
}

for (const song of loadBillboard()) {
  const symbols = song.events.map((e) => e.symbol).filter((s): s is string => !!s)
  if (symbols.length < N || !song.title) continue
  songs.set(idFor(`bb:${song.id}`), { t: song.title, a: 'B', s: symbols.join(' ') })
}

// Invert to an n-gram -> song lookup, which is what matching actually needs.
const index = new Map<string, string[]>()
const titles: Record<string, [string, string]> = {}

for (const [id, entry] of songs) {
  titles[id] = [entry.t, entry.a]
  for (const gram of new Set(ngrams(entry.s.split(' '), N, STRIDE))) {
    const list = index.get(gram) ?? []
    if (list.length < 4) list.push(id) // a gram in dozens of songs identifies none
    index.set(gram, list)
  }
}

// Drop grams that are too common to identify anything — I-IV-V-I appears
// everywhere and matching on it would name every song the same.
for (const [gram, list] of index) if (list.length > 3) index.delete(gram)

const out = {
  built: new Date().toISOString().slice(0, 10),
  songs: titles,
  grams: Object.fromEntries(index),
}

const dest = join(import.meta.dirname, '..', 'src', 'lib', 'song-index.json')
writeFileSync(dest, JSON.stringify(out))
const bytes = readFileSync(dest).length

console.log(`songs indexed:   ${songs.size}`)
console.log(`distinctive grams: ${index.size}`)
console.log(`index size:      ${(bytes / 1024).toFixed(0)} KB`)
void existsSync
void readdirSync
