/**
 * "Where else does this happen?"
 *
 * A single song can tell you a chord is a chromatic mediant. It cannot tell you
 * what chromatic mediants *do* — that only shows up across songs, which is the
 * question that actually teaches.
 *
 * Matching is functional, never literal: a ii-V-I in F matches a ii-V-I in Bb,
 * because both sides are reduced to Roman numerals before anything is compared.
 * Transposition invariance is therefore structural rather than something the
 * search has to work at. Voicings, extensions and inversions are dropped for
 * the same reason — `V7`, `V42/IV` and `Vs4` are all the dominant doing its
 * job, and a search that treated them as three different things would answer
 * the wrong question.
 *
 * The corpus is harmonic analyses only: Roman numerals, no lyrics, no chord
 * sheets, nothing that could carry a copyrighted text into this bundle. See
 * LEGAL.md and bench/corpora/PROVENANCE.md.
 */

import index from './progression-index.json'
export { canonical, canonicalise } from './numerals'

export interface CorpusSong {
  title: string
  /** Which annotated corpus this came from, for the citation. */
  source: string
  /** The whole song as canonical numerals, in order. */
  numerals: string[]
}

export interface Match {
  song: CorpusSong
  /** Where the query starts in `song.numerals`. */
  at: number
  /** The agreeing run, which may be longer than the query on either side. */
  runStart: number
  runEnd: number
  /** Numerals before and after the matched span, for context. */
  before: string[]
  after: string[]
  /**
   * Length of the agreeing run: the core plus however far the two songs keep
   * agreeing either side of it. A match that shares four chords with you is a
   * better answer than one that shares two.
   */
  score: number
  /** How many times this song plays the move — leaning on it means more. */
  occurrences: number
}

/** A move is at least two chords: one chord is a label, not a progression. */
export const MIN_MOVE = 2
/** Numerals shown either side of a match. */
export const CONTEXT = 3

// ---------------------------------------------------------------- corpus ---

interface RawIndex {
  built: string
  sources: Record<string, string>
  vocab: string[]
  songs: [string, number, number[]][]
}

const raw = index as unknown as RawIndex

let corpus: CorpusSong[] | null = null

/** Decoded lazily: 900-odd songs is not worth doing at module load. */
export function corpusSongs(): CorpusSong[] {
  corpus ??= raw.songs.map(([title, source, codes]) => ({
    title,
    source: raw.sources[String(source)] ?? 'unknown',
    numerals: codes.map((c) => raw.vocab[c]),
  }))
  return corpus
}

export function corpusInfo(): { built: string; songs: number; sources: string[] } {
  return {
    built: raw.built,
    songs: raw.songs.length,
    sources: Object.values(raw.sources),
  }
}

// ---------------------------------------------------------------- search ---

export interface Query {
  /** The user's song as canonical numerals, with nulls where nothing placed. */
  context: (string | null)[]
  /** Index into `context` where the required match starts. */
  start: number
  /** How many chords must match exactly. */
  length: number
}

/**
 * Every place in the corpus that plays this progression.
 *
 * The core must match exactly — a search for a borrowed bVI that answered
 * "well, here is a IV" would be worse than answering nothing. Ranking is then
 * by how far the agreement runs past the core in both directions *against the
 * user's own song*, so a match that shares the whole phrase outranks one that
 * happens to share the two chords asked about. That extended run is also the
 * alignment the side-by-side view draws.
 */
export function findMoves(query: Query, limit = 20): Match[] {
  const { context, start, length } = query
  if (length < MIN_MOVE) return []
  const core = context.slice(start, start + length)
  if (core.length < length || core.some((n) => n === null)) return []
  const needle = core as string[]

  const matches: Match[] = []
  for (const song of corpusSongs()) {
    const n = song.numerals
    let best: Match | null = null
    let occurrences = 0
    for (let i = 0; i + needle.length <= n.length; i++) {
      let hit = true
      for (let k = 0; k < needle.length; k++) {
        if (n[i + k] !== needle[k]) {
          hit = false
          break
        }
      }
      if (!hit) continue
      occurrences += 1

      // Walk outwards while this song and the user's song keep agreeing.
      let back = 0
      while (
        i - back - 1 >= 0 &&
        start - back - 1 >= 0 &&
        n[i - back - 1] !== undefined &&
        n[i - back - 1] === context[start - back - 1]
      )
        back += 1
      let fwd = 0
      const coreEnd = i + needle.length
      const userEnd = start + length
      while (
        coreEnd + fwd < n.length &&
        userEnd + fwd < context.length &&
        n[coreEnd + fwd] === context[userEnd + fwd]
      )
        fwd += 1

      const score = length + back + fwd
      if (!best || score > best.score) {
        best = {
          song,
          at: i,
          runStart: i - back,
          runEnd: coreEnd + fwd,
          before: n.slice(Math.max(0, i - back - CONTEXT), i - back),
          after: n.slice(coreEnd + fwd, coreEnd + fwd + CONTEXT),
          score,
          occurrences,
        }
      }
    }
    if (best) matches.push({ ...best, occurrences })
  }

  return matches
    .sort(
      (a, b) =>
        b.score - a.score || b.occurrences - a.occurrences || a.song.title.localeCompare(b.song.title),
    )
    .slice(0, limit)
}

/** How many corpus songs play this at all. */
export function countMoves(query: Query): number {
  return findMoves(query, Number.MAX_SAFE_INTEGER).length
}
