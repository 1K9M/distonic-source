import { readChord, type ChordReading } from './theory/chords.ts'
import { pcOf, type Spelled } from './theory/pitch.ts'

/**
 * Chord symbols to stacked notes, for the stack view (phase 89).
 *
 * Pure and deterministic: the same symbols always give the same notes. Chord
 * tones come from the theory module (`readChord`); nothing here re-derives a
 * pitch class from a name.
 *
 * - Every note stays inside the window, MIDI 52–81 by default.
 * - Bass: the slash bass if there is one, else the root, in the lowest octave
 *   inside the window.
 * - Upper voices: the other chord tones up to the 7th (extensions beyond the
 *   7th are left out), no doubling, in close position above the bass — all
 *   of them within the octave above it. That is what makes `C G/B Am Fm` voice
 *   Fm as F3 Ab3 C4, the spec's fixture. Pure minimal-movement voice leading
 *   would choose C4 Ab4 there; see the phase 89 recap.
 * - Among the voicings that satisfy all of that, the one moving the upper
 *   voices least from the previous chord's wins; ties go to the lowest top.
 * - A symbol the theory module cannot spell falls back to its triad
 *   (`fallback: true`); one it cannot read at all gives null.
 */

export type Voice = 'bass' | 'middle' | 'fourth' | 'top'

export interface Voiced {
  voice: Voice
  midi: number
}

export interface Voicing {
  symbol: string
  notes: Voiced[]
  fallback: boolean
}

export interface Window {
  lo: number
  hi: number
}

export const DEFAULT_WINDOW: Window = { lo: 52, hi: 81 }

type Chord = Extract<ChordReading, { kind: 'chord' }>

/** The symbol, or its triad when the theory module cannot spell it. */
function read(symbol: string): { chord: Chord; fallback: boolean } | null {
  const r = readChord(symbol)
  if (r.kind === 'chord') return { chord: r, fallback: false }
  const m = /^([A-G](?:##|bb|#|b|♯|♭)?)(m(?!aj)|min|dim|°|aug|\+)?/.exec(symbol)
  if (!m) return null
  const slash = /\/([A-G](?:##|bb|#|b|♯|♭)?)$/.exec(symbol)
  const q = m[2] === 'min' ? 'm' : m[2] === '°' ? 'dim' : m[2] === '+' ? 'aug' : (m[2] ?? '')
  const t = readChord(`${m[1]}${q}${slash ? `/${slash[1]}` : ''}`)
  return t.kind === 'chord' ? { chord: t, fallback: true } : null
}

const number = (interval: string) => Number(interval.replace(/\D/g, ''))

/** Bass pitch class and the upper voices' pitch classes, root-position order, up to the 7th. */
function parts(c: Chord): { bass: number; upper: number[] } {
  const bass = pcOf((c.bass ?? c.root) as Spelled)
  const upper: number[] = []
  c.tones.forEach((t, i) => {
    const pc = pcOf(t)
    if (number(c.family.intervals[i]) <= 7 && pc !== bass && !upper.includes(pc)) upper.push(pc)
  })
  return { bass, upper }
}

const lowest = (pc: number, from: number) => from + ((pc - from) % 12 + 12) % 12

/** Every close stack of `upper`, in each rotation, starting just above `bass`. */
function candidates(bass: number, upper: number[], w: Window): number[][] {
  const out: number[][] = []
  for (let r = 0; r < Math.max(upper.length, 1); r++) {
    const order = [...upper.slice(r), ...upper.slice(0, r)]
    let at = bass
    const stack = order.map((pc) => (at = lowest(pc, at + 1)))
    if (stack.every((m) => m <= w.hi && m < bass + 12)) out.push(stack)
  }
  return out
}

function movement(from: number[], to: number[]): number {
  let d = 0
  to.forEach((m, i) => (d += Math.abs(m - from[Math.min(i, from.length - 1)])))
  return d
}

function voices(n: number): Voice[] {
  if (n === 1) return ['bass']
  const v: Voice[] = ['bass', ...Array<Voice>(Math.max(0, n - 2)).fill('middle'), 'top']
  if (n >= 4) v[n - 2] = 'fourth'
  return v
}

/** One chord, voiced; `previous` is the last chord's upper voices, bottom up. */
export function voiceChord(symbol: string, previous: number[] | null = null, w: Window = DEFAULT_WINDOW): Voicing | null {
  const r = read(symbol)
  if (!r) return null
  const { bass: bassPc, upper } = parts(r.chord)
  const bass = lowest(bassPc, w.lo)
  let pool = candidates(bass, upper, w)
  // A window too narrow for close position: take the lowest stack that fits it at all.
  if (!pool.length) pool = [upper.map((pc) => lowest(pc, bass + 1)).sort((a, b) => a - b)]
  pool = pool.map((s) => [...s].sort((a, b) => a - b))
  const best = pool.reduce((a, b) => {
    const da = previous ? movement(previous, a) : 0
    const db = previous ? movement(previous, b) : 0
    return db < da || (db === da && b[b.length - 1] < a[a.length - 1]) ? b : a
  })
  const all = [bass, ...best]
  const names = voices(all.length)
  return { symbol, notes: all.map((midi, i) => ({ voice: names[i], midi })), fallback: r.fallback }
}

/** A section's chords, each voiced against the one before it. */
export function voiceSection(symbols: string[], w: Window = DEFAULT_WINDOW): (Voicing | null)[] {
  let previous: number[] | null = null
  return symbols.map((s) => {
    const v = voiceChord(s, previous, w)
    if (v) previous = v.notes.slice(1).map((n) => n.midi)
    return v
  })
}
