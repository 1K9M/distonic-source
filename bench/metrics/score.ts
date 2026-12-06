import { Note } from 'tonal'
import type { BenchEvent } from '../adapters/rs200'

/**
 * Scoring, following the corpus authors' own methodology.
 *
 * The headline is ROOT AND KEY, TIME-WEIGHTED. Not full chord symbols:
 * major-versus-minor and triad-versus-seventh are genuinely ambiguous in this
 * repertoire and scoring them as errors would swamp the signal. Not
 * chord-counted: a passing chord and a four-bar tonic pedal are not equal
 * evidence, and counting them equally is the same mistake the analyser itself
 * used to make.
 */

export interface Agreement {
  weighted: number
  unweighted: number
  /** False when no timing was available and uniform weights were used. */
  timed: boolean
  matchedTime: number
  totalTime: number
}

function chroma(symbol: string | null): number | null {
  if (!symbol) return null
  const root = symbol.match(/^[A-G][b#]*/)?.[0]
  return root ? (Note.chroma(root) ?? null) : null
}

/** Root agreement between two event streams, aligned by index. */
export function rootAgreement(a: BenchEvent[], b: BenchEvent[]): Agreement {
  const n = Math.min(a.length, b.length)
  let matchedTime = 0
  let totalTime = 0
  let matched = 0
  let counted = 0
  const timed = a.some((e) => e.duration !== null) && b.some((e) => e.duration !== null)

  for (let i = 0; i < n; i++) {
    const ca = chroma(a[i].symbol)
    const cb = chroma(b[i].symbol)
    if (ca === null || cb === null) continue
    const w = timed ? (a[i].duration ?? 0) : 1
    totalTime += w
    counted++
    if (ca === cb) {
      matchedTime += w
      matched++
    }
  }

  return {
    weighted: totalTime > 0 ? matchedTime / totalTime : 0,
    unweighted: counted > 0 ? matched / counted : 0,
    timed,
    matchedTime,
    totalTime,
  }
}

/** Key agreement, time-weighted, over the key in force at each event. */
export function keyAgreement(a: BenchEvent[], b: BenchEvent[]): Agreement {
  const n = Math.min(a.length, b.length)
  let matchedTime = 0
  let totalTime = 0
  let matched = 0
  let counted = 0
  const timed = a.some((e) => e.duration !== null)

  for (let i = 0; i < n; i++) {
    const ka = Note.chroma(a[i].key)
    const kb = Note.chroma(b[i].key)
    if (ka === undefined || kb === undefined) continue
    const w = timed ? (a[i].duration ?? 0) : 1
    totalTime += w
    counted++
    if (ka === kb) {
      matchedTime += w
      matched++
    }
  }
  return {
    weighted: totalTime > 0 ? matchedTime / totalTime : 0,
    unweighted: counted > 0 ? matched / counted : 0,
    timed,
    matchedTime,
    totalTime,
  }
}

/**
 * MIREX-style key scoring with partial credit. Reported alongside the raw
 * confusion, never instead of it: a relative-key confusion and a tritone
 * confusion are different failures and averaging them together hides both.
 */
export function mirexKeyScore(expected: string, got: string, expectedMinor = false, gotMinor = false): number {
  const e = Note.chroma(expected)
  const g = Note.chroma(got)
  if (e === undefined || g === undefined) return 0
  const d = ((g - e) % 12 + 12) % 12
  if (d === 0 && expectedMinor === gotMinor) return 1
  if (d === 7) return 0.5
  if (d === 5) return 0.5
  if (expectedMinor !== gotMinor) {
    if ((!expectedMinor && d === 9) || (expectedMinor && d === 3)) return 0.3
    if (d === 0) return 0.2
  }
  return 0
}

export interface PR {
  precision: number
  recall: number
  tp: number
  fp: number
  fn: number
}

/**
 * Precision and recall for sparse events, never accuracy — on a stream where
 * 97% of positions are negatives, accuracy is 97% for a detector that never
 * fires.
 *
 * Onsets match within `tolerance` positions: demanding exact placement scores a
 * modulation spotted one chord late as both a miss and a false alarm.
 */
export function sparsePR(expected: number[], got: number[], tolerance = 2): PR {
  const unmatched = new Set(expected)
  let tp = 0
  for (const g of got) {
    let hit: number | null = null
    for (const e of unmatched) {
      if (Math.abs(e - g) <= tolerance) {
        hit = e
        break
      }
    }
    if (hit !== null) {
      unmatched.delete(hit)
      tp++
    }
  }
  const fp = got.length - tp
  const fn = unmatched.size
  return {
    precision: got.length ? tp / got.length : 0,
    recall: expected.length ? tp / expected.length : 0,
    tp,
    fp,
    fn,
  }
}
