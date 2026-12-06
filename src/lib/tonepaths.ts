/**
 * Chord-tone paths (song-notes pilot, B1): one tone moving by step — one or
 * two semitones — across three or more consecutive chords of a section,
 * built by chaining the per-pair voice-leading (theory/voice.ts arithmetic).
 *
 * "Chord tones; voicing unknown": the path says a voice *can* move this way
 * through the chords' own tones, not that any recorded voice does. Prose
 * built on it says "a voice through the chord tones", never "the top note".
 *
 * Bounded: at most three per section — a loop that comes home first, then one
 * through an outside note, then the longest; no tone revisited, and three
 * pitches at least (F♯, G, F♯ goes nowhere); the same tones over the same chords are one path
 * however often the section repeats them; a closed loop (Creep's D, D♯, E,
 * E♭, D) is one path whichever chord it is read from. A candidate for the
 * ranker, never an automatic lead.
 */

import type { AnalysedChord } from './analysis.ts'
import { parseNote, pc, signed } from './theory/index.ts'

export interface PathStep {
  /** Index into the analysed chords. */
  index: number
  symbol: string
  /** The tone as this chord spells it. */
  note: string
  /** Signed semitones from the previous step; 0 for the first. */
  step: number
}

export interface TonePath {
  sectionIndex: number
  steps: PathStep[]
  /** Chords spanned. */
  span: number
  /** Back where it started, on the same chord: a loop. */
  closed: boolean
  /** One pitch spelled two ways along the path (D♯ climbing, E♭ falling). */
  respellings: { pc: number; spellings: string[] }[]
  /** How many times the section plays these same tones over these same chords. */
  occurrences: number
  /** Changes of direction along the way. */
  reversals: number
  /** Touches a note outside the key. */
  outside: boolean
  basis: 'chord tones; voicing unknown'
}

const MAX_SPAN = 8
const PER_SECTION = 3

function extend(chords: AnalysedChord[], end: number, path: PathStep[], out: PathStep[][]): void {
  const last = path[path.length - 1]
  const first = path[0]
  const closes = path.length >= 3 && last.symbol === first.symbol && pc(last.note) === pc(first.note)
  if (closes || path.length >= MAX_SPAN || last.index + 1 >= end) {
    if (path.length >= 3) out.push(path)
    return
  }
  const next = chords[last.index + 1]
  const options: PathStep[] = []
  for (const n of next.notes) {
    if (!parseNote(n)) continue
    const d = signed(last.note, n)
    if (Math.abs(d) < 1 || Math.abs(d) > 2) continue
    const isStart = next.symbol === first.symbol && pc(n) === pc(first.note)
    // No revisiting a chord-tone already on the path, except to close the loop at its start.
    if (!isStart && path.some((s) => s.symbol === next.symbol && pc(s.note) === pc(n))) continue
    options.push({ index: last.index + 1, symbol: next.symbol, note: n, step: d })
  }
  if (options.length === 0) {
    if (path.length >= 3) out.push(path)
    return
  }
  // Semitones before whole tones: the nearer neighbour is the likelier voice.
  options.sort((a, b) => Math.abs(a.step) - Math.abs(b.step))
  for (const o of options.slice(0, 2)) extend(chords, end, [...path, o], out)
}

function describe(sectionIndex: number, steps: PathStep[], chords: AnalysedChord[]): TonePath {
  const first = steps[0]
  const last = steps[steps.length - 1]
  const byPc = new Map<number, Set<string>>()
  for (const s of steps) byPc.set(pc(s.note)!, (byPc.get(pc(s.note)!) ?? new Set()).add(s.note))
  let reversals = 0
  for (let k = 2; k < steps.length; k++) if (Math.sign(steps[k].step) !== Math.sign(steps[k - 1].step)) reversals++
  return {
    sectionIndex,
    steps,
    span: steps.length,
    closed: steps.length >= 3 && last.symbol === first.symbol && pc(last.note) === pc(first.note),
    respellings: [...byPc].filter(([, sp]) => sp.size > 1).map(([p, sp]) => ({ pc: p, spellings: [...sp] })),
    occurrences: 1,
    reversals,
    outside: steps.some((s) => chords[s.index].nonKeyNotes.some((n) => pc(n) === pc(s.note))),
    basis: 'chord tones; voicing unknown',
  }
}

/** A key that is the same for the same tones over the same chords, and for every rotation of a loop. */
function shapeKey(p: TonePath): string {
  const nodes = (p.closed ? p.steps.slice(0, -1) : p.steps).map((s) => `${s.symbol}:${pc(s.note)}`)
  return p.closed ? `loop|${[...nodes].sort().join(',')}` : `line|${nodes.join(',')}`
}

/** The chord-tone paths of every section, at most three each. */
export function tonePaths(chords: AnalysedChord[]): TonePath[] {
  const bySection = new Map<number, number[]>()
  chords.forEach((c, i) => bySection.set(c.occurrence.sectionIndex, [...(bySection.get(c.occurrence.sectionIndex) ?? []), i]))
  const out: TonePath[] = []
  for (const [sectionIndex, idx] of bySection) {
    const start = idx[0]
    const end = idx[idx.length - 1] + 1
    const found = new Map<string, TonePath>()
    for (let i = start; i < end; i++) {
      for (const n of chords[i].notes) {
        if (!parseNote(n)) continue
        const raw: PathStep[][] = []
        extend(chords, end, [{ index: i, symbol: chords[i].symbol, note: n, step: 0 }], raw)
        for (const steps of raw) {
          // Three pitches at least: F♯, G, F♯ is a tone going nowhere, not a path.
          if (new Set(steps.map((x) => pc(x.note))).size < 3) continue
          const p = describe(sectionIndex, steps, chords)
          const k = shapeKey(p)
          const had = found.get(k)
          if (had) {
            if (steps[0].index > had.steps[had.steps.length - 1].index) had.occurrences++
          } else found.set(k, p)
        }
      }
    }
    // A loop that comes home first, then one through an outside note, then the
    // longest; a path contained in a kept one adds nothing.
    const ranked = [...found.values()].sort((a, b) => Number(b.closed) - Number(a.closed) || Number(b.outside) - Number(a.outside) || b.span - a.span || a.reversals - b.reversals || a.steps[0].index - b.steps[0].index)
    const kept: TonePath[] = []
    for (const p of ranked) {
      const inside = kept.some((k) => p.steps.every((s) => k.steps.some((t) => t.symbol === s.symbol && pc(t.note) === pc(s.note))))
      if (!inside) kept.push(p)
      if (kept.length >= PER_SECTION) break
    }
    out.push(...kept)
  }
  return out
}
