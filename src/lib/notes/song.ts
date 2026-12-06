/**
 * The progression a song keeps returning to, read off the chart: the shortest
 * thing worth saying about a song before its sections (D531). A section-by-
 * section account has nothing to say about a song that never leaves its key,
 * yet that song's point is usually one loop.
 *
 * Chords are compared by numeral without their colour (AbM7 and Ab are both
 * ♭VI) and repeats of a chord are one step, so Ab AbM7 Bb Cm is three steps.
 * A chord read in a section's own key breaks the run: its numeral belongs to
 * another key. Windows never cross a section boundary.
 */

import type { Payload, PayloadChord } from '../../../liner/payload.ts'
import { inHome } from './plan.ts'

export interface MainProgression {
  /** The chords as the chart most plainly writes them, in the order they most often play. */
  chords: PayloadChord[]
  /** Non-overlapping plays of exactly this order. */
  times: number
  /** The share of the song's steps inside this loop, in any rotation. */
  share: number
}

/** Below these the "main progression" would be a claim the chart does not support. */
const MIN_TIMES = 3
const MIN_SHARE = 0.4
const MIN_SHARE_TWO_CHORDS = 0.6

/** A numeral without its colour: bVImaj7 → bVI, V7/vi → V/vi, V/G# → V (the bass is not the function); subV/v stays itself. */
export function baseNumeral(numeral: string): string {
  return numeral
    .split('/')
    .filter((part, i) => i === 0 || !/^[A-G]/.test(part))
    .map((part) => (/^sub/.test(part) ? part : /^[b#♭♯]*[ivIV]+/.exec(part)?.[0] ?? part))
    .join('/')
}

const rotations = (xs: string[]) => xs.map((_, i) => [...xs.slice(i), ...xs.slice(0, i)].join(' '))

export function mainProgression(p: Payload): MainProgression | null {
  // Each section's runs of steps; a chord in another key ends a run.
  const runs: PayloadChord[][] = []
  for (const s of p.sections) {
    let run: PayloadChord[] = []
    for (const c of s.chords) {
      if (!inHome(p, c)) {
        runs.push(run)
        run = []
      } else if (!run.length || baseNumeral(run[run.length - 1].numeral) !== baseNumeral(c.numeral)) run.push(c)
    }
    runs.push(run)
  }
  const total = runs.reduce((n, r) => n + r.length, 0)
  if (!total) return null

  interface Family {
    len: number
    covered: Set<string>
    /** Each rotation, with where it starts. */
    orders: Map<string, { run: number; at: number }[]>
  }
  const families = new Map<string, Family>()
  for (const len of [4, 3, 2]) {
    runs.forEach((run, r) => {
      for (let i = 0; i + len <= run.length; i++) {
        const steps = run.slice(i, i + len).map((c) => baseNumeral(c.numeral))
        const distinct = new Set(steps).size
        // Two ends the same is one loop plus its way home; a four-step loop may visit one chord twice.
        if (steps[0] === steps[len - 1] || distinct < Math.min(len, 3) || steps.some((x) => !x)) continue
        const id = rotations(steps).sort()[0]
        const f = families.get(id) ?? { len, covered: new Set<string>(), orders: new Map() }
        for (let k = 0; k < len; k++) f.covered.add(`${r}:${i + k}`)
        const order = steps.join(' ')
        f.orders.set(order, [...(f.orders.get(order) ?? []), { run: r, at: i }])
        families.set(id, f)
      }
    })
  }

  let best: Family | null = null
  for (const f of families.values()) {
    const share = f.covered.size / total
    if (share < (f.len === 2 ? MIN_SHARE_TWO_CHORDS : MIN_SHARE)) continue
    if (!best || f.covered.size > best.covered.size || (f.covered.size === best.covered.size && f.len > best.len)) best = f
  }
  if (!best) return null

  // The order it plays in most; on a tie, the one that starts at home.
  const plays = (at: { run: number; at: number }[], len: number) => {
    const taken: typeof at = []
    for (const x of at) {
      const last = taken[taken.length - 1]
      if (!last || last.run !== x.run || x.at >= last.at + len) taken.push(x)
    }
    return taken
  }
  const startsHome = (at: { run: number; at: number }[]) => (runs[at[0].run][at[0].at].degree === 1 ? 1 : 0)
  const ranked = [...best.orders.entries()]
    .map(([order, at]) => ({ order, taken: plays(at, best!.len), at }))
    .sort((a, z) => z.taken.length - a.taken.length || startsHome(z.at) - startsHome(a.at))
  const { taken } = ranked[0]
  if (taken.length < MIN_TIMES) return null

  // Each step as the chart most plainly writes it: the shortest symbol, then the commonest.
  const chords = Array.from({ length: best.len }, (_, k) => {
    const seen = taken.map((x) => runs[x.run][x.at + k])
    const count = (c: PayloadChord) => seen.filter((y) => y.symbol === c.symbol).length
    return [...seen].sort((a, z) => a.symbol.length - z.symbol.length || count(z) - count(a))[0]
  })
  // A double flat is an enharmonic accident of the chart's spelling (Fm in A♯ minor as bbvi), not something to print.
  if (chords.some((c) => /(bb|##|♭♭|♯♯)/.test(c.numeral))) return null
  return { chords, times: taken.length, share: best.covered.size / total }
}
