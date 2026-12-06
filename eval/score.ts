/**
 * The Billboard scoring as functions, so `eval/run.ts` (the printed report) and
 * `bench/scoreboard.ts` (the JSON scoreboard) read the same numbers. Moved out
 * of eval/run.ts unchanged, 2026-11-14; see that file for what this corpus can
 * and cannot measure.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { Note } from 'tonal'
import { detectKeys } from '../src/lib/key'
import { flattenChords, parseSong } from '../src/lib/parser'
import { parseCorpusSong, toChordSheet, type CorpusSong } from './import'
import { isHeldOut } from './split'

export { isHeldOut }
export type { CorpusSong }

export const CORPUS = join(import.meta.dirname, 'corpus', 'McGill-Billboard')


export function loadCorpus(): CorpusSong[] {
  if (!existsSync(CORPUS)) throw new Error('McGill Billboard corpus not found — run ./eval/fetch_corpus.sh first')
  const songs: CorpusSong[] = []
  for (const id of readdirSync(CORPUS)) {
    const file = join(CORPUS, id, 'salami_chords.txt')
    if (!existsSync(file)) continue
    songs.push(parseCorpusSong(id, readFileSync(file, 'utf8')))
  }
  return songs
}

export interface Result {
  id: string
  heldOut: boolean
  expectedTonic: string | null
  gotTonic: string | null
  tonicCorrect: boolean
  expectedModulates: boolean
  gotModulates: boolean
  chordCount: number
}

export function evaluate(songs: CorpusSong[]): Result[] {
  const out: Result[] = []
  for (const song of songs) {
    if (song.tonics.length === 0 || song.sections.length === 0) continue
    const occurrences = flattenChords(parseSong(toChordSheet(song)))
    if (occurrences.length < 4) continue

    const keys = detectKeys(occurrences)
    const expected = Note.chroma(song.tonics[0])
    const got = Note.chroma(keys.home.tonic)

    out.push({
      id: song.id,
      heldOut: isHeldOut(song.id),
      expectedTonic: song.tonics[0],
      gotTonic: keys.home.tonic,
      tonicCorrect: expected !== undefined && expected === got,
      expectedModulates: song.tonics.length > 1,
      gotModulates: keys.sections.some((s) => s.isModulation),
      chordCount: occurrences.length,
    })
  }
  return out
}

export interface Tally {
  n: number
  tonic: { hit: number; total: number; pct: number | null }
  modulationPrecision: { hit: number; total: number; pct: number | null }
  modulationRecall: { hit: number; total: number; pct: number | null }
}

const share = (hit: number, total: number) => ({ hit, total, pct: total === 0 ? null : Math.round((hit / total) * 1000) / 10 })

/** Tonic accuracy and song-level modulation precision/recall, as `make eval` prints them. */
export function tally(rows: Result[]): Tally {
  const tp = rows.filter((r) => r.expectedModulates && r.gotModulates).length
  const fp = rows.filter((r) => !r.expectedModulates && r.gotModulates).length
  const fn = rows.filter((r) => r.expectedModulates && !r.gotModulates).length
  return {
    n: rows.length,
    tonic: share(rows.filter((r) => r.tonicCorrect).length, rows.length),
    modulationPrecision: share(tp, tp + fp),
    modulationRecall: share(tp, tp + fn),
  }
}
