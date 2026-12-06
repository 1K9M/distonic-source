/**
 * `make smoke-books` — the engine against the keys the owner's books give
 * (phase 86, Block 2). Two sets, each a list of corpus songs with a key a
 * published analysis states:
 *
 *   library     every catalogue song matched to Billboard or RS200 where a
 *               book states the recording key (crosscheck's keyed rows);
 *               pass = engine home tonic is one of the books' tonics
 *   books-keys  the 65 frozen rows of bench/readings/books-keys.json (phase
 *               82's rescue set); pass = engine home tonic is the book's,
 *               or the annotator's where no book gives one
 *
 * A metric, not an assertion: it prints failures and exits 0. The gate
 * compares the failure count between blocks.
 *
 *   npx tsx bench/smoke-books.ts [--out FILE]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Note } from 'tonal'
import { detectKeys } from '../src/lib/key'
import type { BenchSong } from './adapters/rs200'
import { benchOccurrences } from './keybench'
import { matchCatalogue, type CatSong } from './library/match'
import { slug } from './library/build'
import { loadForReporting } from './split'

const HERE = import.meta.dirname
const pcOf = (k: string) => {
  const c = Note.chroma(k.replace(/♭/g, 'b').replace(/♯/g, '#'))
  return c === undefined || Number.isNaN(c) ? null : c
}
const homeOf = (s: BenchSong) => {
  const occ = benchOccurrences(s)
  return occ.length < 4 ? null : detectKeys(occ).home
}

export interface SmokeRow { set: 'library' | 'books-keys'; song: string; split: string; want: string; got: string; pass: boolean }

export function runSmoke(): SmokeRow[] {
  const { tuning, heldOut } = loadForReporting()
  const split = new Map<BenchSong, string>()
  tuning.forEach((s) => split.set(s, 'tuning'))
  heldOut.forEach((s) => split.set(s, 'held-out'))
  const corpus = [...tuning, ...heldOut]
  const out: SmokeRow[] = []

  const catalogue: CatSong[] = JSON.parse(readFileSync(join(HERE, 'library', 'catalogue.json'), 'utf8')).songs
  for (const m of matchCatalogue(catalogue, corpus).matches) {
    const books = m.song.claims.filter((c) => c.key && c.key.pc !== null && c.key.pc !== undefined)
    if (!books.length) continue
    const home = homeOf(m.versions[0])
    if (!home) continue
    const want = new Set(books.map((b) => b.key!.pc as number))
    out.push({
      set: 'library',
      song: `${m.song.artist} — ${m.song.title} (${m.corpus})`,
      split: split.get(m.versions[0])!,
      want: [...want].map((p) => NAMES[p]).join('/'),
      got: `${home.tonic} ${home.mode}`,
      pass: want.has(pcOf(home.tonic)!),
    })
  }

  const frozen = JSON.parse(readFileSync(join(HERE, 'readings', 'books-keys.json'), 'utf8')).rows as {
    artist: string; title: string; corpus: 'rs200' | 'billboard'; annotator: string; books: { tonic: string }[]
  }[]
  const byKey = new Map<string, BenchSong[]>()
  for (const s of corpus) {
    const k = `${s.corpus}|${slug(s.title)}`
    byKey.set(k, [...(byKey.get(k) ?? []), s])
  }
  for (const r of frozen) {
    let versions = byKey.get(`${r.corpus}|${slug(r.title)}`) ?? []
    if (r.corpus === 'billboard') versions = versions.filter((v) => slug(v.artist ?? '') === slug(r.artist))
    versions = [...versions].sort((a, b) => a.analyst.localeCompare(b.analyst))
    const wantTonic = r.books[0]?.tonic ?? r.annotator
    const song = `${r.artist} — ${r.title} (${r.corpus})`
    const home = versions[0] ? homeOf(versions[0]) : null
    if (!home) {
      out.push({ set: 'books-keys', song, split: '—', want: wantTonic, got: 'not matched', pass: false })
      continue
    }
    out.push({
      set: 'books-keys',
      song,
      split: split.get(versions[0])!,
      want: wantTonic,
      got: `${home.tonic} ${home.mode}`,
      pass: pcOf(home.tonic) === pcOf(wantTonic),
    })
  }
  return out
}

const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

export function smokeSummary(rows: SmokeRow[]) {
  const of = (set: SmokeRow['set']) => {
    const s = rows.filter((r) => r.set === set)
    return { n: s.length, pass: s.filter((r) => r.pass).length, fail: s.filter((r) => !r.pass).length }
  }
  const library = of('library')
  const booksKeys = of('books-keys')
  return { library, booksKeys, failures: library.fail + booksKeys.fail }
}

function main() {
  const rows = runSmoke()
  const sum = smokeSummary(rows)
  console.log(`smoke-books  library ${sum.library.pass}/${sum.library.n}   books-keys ${sum.booksKeys.pass}/${sum.booksKeys.n}   failures ${sum.failures}`)
  for (const r of rows.filter((r) => !r.pass)) console.log(`  FAIL ${r.set.padEnd(10)} ${r.split.padEnd(8)} ${r.song}: want ${r.want}, got ${r.got}`)
  const i = process.argv.indexOf('--out')
  if (i > 0) writeFileSync(process.argv[i + 1], JSON.stringify({ ...sum, failed: rows.filter((r) => !r.pass).map((r) => `${r.set}: ${r.song}`) }, null, 1) + '\n')
}

if (import.meta.filename === process.argv[1]) main()
