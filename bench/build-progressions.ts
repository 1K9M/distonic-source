/**
 * Compile the annotated corpora into the index R6 searches.
 *
 * What ships is Roman numerals and a title. Not chord sheets, not lyrics, not
 * audio — the corpora contain none of those, and this step could not leak them
 * if it wanted to. Both licences permit redistribution with attribution, which
 * is carried in the index itself and shown in the UI.
 *
 *   RS200      CC-BY-4.0  de Clercq & Temperley
 *   Billboard  CC0        Burgoyne, Wild & Fujinaga
 *
 * RS200 has two analysts per song. Only one is taken: two readings of the same
 * song are not two pieces of evidence about what rock music does, and shipping
 * both would double every match list with a near-duplicate.
 *
 *   npx tsx bench/build-progressions.ts
 */

import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Interval, Note } from 'tonal'
import { loadRS200 } from './adapters/rs200'
import { loadBillboard } from './adapters/billboard'
import { canonical } from '../src/lib/numerals'

/**
 * Billboard annotates chord symbols against a tonic, not Roman numerals, so
 * the numerals have to be derived. Degree comes from the interval between the
 * tonic and the chord root — never from pitch-class arithmetic, because in F
 * the flat seventh is Eb and calling it D# would put it on the wrong degree.
 * Case carries quality, matching both RS200's notation and the app's.
 */
const DEGREE: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII' }

function numeralFromSymbol(symbol: string, tonic: string): string | null {
  const root = /^([A-G][b#]?)/.exec(symbol)?.[1]
  if (!root) return null
  const ivl = Interval.get(Interval.distance(Note.pitchClass(tonic), root))
  if (ivl.empty || ivl.num === undefined) return null
  const body = DEGREE[((ivl.num - 1) % 7) + 1]
  if (!body) return null
  const alt = ivl.alt ?? 0
  // Only single accidentals occur in this corpus; anything else is a spelling
  // artefact and is better dropped than guessed at.
  const accidental = alt === 0 ? '' : alt === -1 ? 'b' : alt === 1 ? '#' : null
  if (accidental === null) return null

  const rest = symbol.slice(root.length)
  const dim = /dim|o\b|m7b5/.test(rest)
  const aug = /aug|\+/.test(rest)
  const minor = dim || /^m(?!aj)/.test(rest)
  return `${accidental}${minor ? body.toLowerCase() : body}${dim ? '°' : aug ? '+' : ''}`
}

/** RS200 titles come from filenames; Billboard's are already written out. */
const SMALL = new Set(['a', 'an', 'and', 'the', 'of', 'in', 'on', 'to', 'for', 'at', 'by'])
function titleCase(title: string): string {
  if (/[A-Z]/.test(title)) return title
  return title
    .split(/\s+/)
    .map((w, i) =>
      i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ')
}

const SOURCES = [
  'Rolling Stone 200 — de Clercq & Temperley, CC-BY-4.0',
  'McGill Billboard — Burgoyne, Wild & Fujinaga, CC0',
]

/** Below this a song is an annotation fragment, not a progression. */
const MIN_LENGTH = 8

function main() {
  const songs: [string, number, number[]][] = []
  const vocab: string[] = []
  const codeOf = new Map<string, number>()
  const code = (n: string) => {
    let c = codeOf.get(n)
    if (c === undefined) {
      c = vocab.length
      vocab.push(n)
      codeOf.set(n, c)
    }
    return c
  }

  const seen = new Set<string>()
  const add = (title: string, source: number, numerals: string[]) => {
    // Runs of one repeated numeral say nothing about movement, and rock
    // annotations are full of them — a held tonic over eight bars is eight
    // identical entries. Collapse to changes.
    const changes: number[] = []
    let last = ''
    for (const raw of numerals) {
      const c = canonical(raw)
      if (c === null || c === last) continue
      changes.push(code(c))
      last = c
    }
    if (changes.length < MIN_LENGTH) return
    songs.push([title, source, changes])
  }

  for (const song of loadRS200()) {
    // One analyst per song, whichever comes first; the other is redundant here.
    const key = song.title.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    add(titleCase(song.title), 0, song.events.map((e) => e.numeral))
  }

  for (const song of loadBillboard()) {
    const key = song.title.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    add(
      song.title,
      1,
      song.events.map((e) =>
        e.symbol ? (numeralFromSymbol(e.symbol, e.key) ?? 'R') : 'R',
      ),
    )
  }

  const out = {
    built: new Date().toISOString().slice(0, 10),
    sources: Object.fromEntries(SOURCES.map((s, i) => [i, s])),
    vocab,
    songs,
  }
  const path = join(import.meta.dirname, '..', 'src', 'lib', 'progression-index.json')
  writeFileSync(path, JSON.stringify(out))
  const chords = songs.reduce((n, s) => n + s[2].length, 0)
  console.log(
    `${songs.length} songs, ${chords} chord changes, ${vocab.length} distinct numerals`,
  )
  console.log(`${(JSON.stringify(out).length / 1024).toFixed(0)}KB -> ${path}`)
}

main()
