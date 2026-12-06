/**
 * Everything a concept page shows for one key, computed (phase 77): the
 * chips of A and B with their numerals, qualities and role words; the
 * key box (the seven natural chords, which are used, which example chords
 * are outside); the What-changes rows; and the before → after pairs the
 * fretboard draws — all from theory.ts, so the table and the arrows can
 * never disagree.
 */

import { Note } from 'tonal'
import type { Board, Concept, Ref, Role } from './concepts.ts'
import { spellLift, type Spelled } from './progression.ts'
import { chipData, keyTriads, liftedKey, numeralIn, voiceLeading, type ChipData, type KeyChord, type Leading } from './theory.ts'

export interface Chip extends ChipData {
  role: Role | null
}

export interface Pair {
  from: Chip
  to: Chip
  leading: Leading
}

export interface ChangeRow {
  /** Position in the progression, 0-based. */
  index: number
  a: Chip
  b: Chip
  /** The move from A's chord to B's, when the two are close enough for it to mean something. */
  change: Pair | null
  /** What A's chord does into A's next chord, and B's into B's. */
  intoA: Pair | null
  intoB: Pair | null
}

export interface PageData {
  key: string
  A: (Chip | null)[]
  B: (Chip | null)[]
  triads: KeyChord[]
  /** Numerals of the seven that A or B uses. */
  used: Set<string>
  /** Example chords not among the seven, first appearance order. */
  outside: Chip[]
  /** For the key-lift page: the lifted key and its triads. */
  lifted?: { key: string; triads: KeyChord[]; shared: string[] }
  relative?: string
  changes: ChangeRow[]
  boards: { A: Pair[]; B: Pair[] }
}

function chips(concept: Concept, degrees: string[], roles: (Role | null)[], key: string, numerals?: Record<number, string>, lifted = false): (Chip | null)[] {
  if (concept.liftBy && lifted) {
    // The second half is spelled in the lifted key and read against it.
    const spelled = spellLift(degrees, key, concept.liftBy)
    const bar = degrees.indexOf('|')
    const up = liftedKey(key, concept.liftBy)
    return spelled.map((s, i) => {
      if (!s) return null
      const inKey = bar >= 0 && i > bar ? up : key
      const natural = numeralIn(s.symbol, inKey)
      const q = chipData(degrees[i], inKey)!.quality
      return { ...s, numeral: natural ?? degrees[i], quality: q, outside: natural === null, role: roles[i] ?? null }
    })
  }
  return degrees.map((d, i) => {
    const c = chipData(d, key, numerals?.[i], concept.minorKey)
    return c ? { ...c, role: roles[i] ?? null } : null
  })
}

function pair(from: Chip, to: Chip): Pair {
  return { from, to, leading: voiceLeading(from.notes, to.notes) }
}

function resolve(ref: Ref, A: (Chip | null)[], B: (Chip | null)[]): Chip | null {
  const [v, i] = ref.split(':')
  return (v === 'A' ? A : B)[Number(i)] ?? null
}

/** Next sounding chord after position i, wrapping to the top of the loop. */
function next(list: (Chip | null)[], i: number): Chip | null {
  for (let k = 1; k <= list.length; k++) {
    const c = list[(i + k) % list.length]
    if (c) return c
  }
  return null
}

export function pageData(concept: Concept, key: string): PageData {
  const A = chips(concept, concept.plain, concept.rolesA, key)
  const B = chips(concept, concept.withMove, concept.rolesB, key, concept.numeralsB, true)
  const triads = keyTriads(key, concept.minorKey)
  const used = new Set<string>()
  const outside: Chip[] = []
  for (const c of [...A, ...B]) {
    if (!c) continue
    if (!c.outside) used.add(c.numeral)
    if (c.outside && !outside.some((o) => o.symbol === c.symbol)) outside.push(c)
  }
  const boards = (list: Board[]): Pair[] =>
    list.flatMap((b) => {
      const f = resolve(b.from, A, B)
      const t = resolve(b.to, A, B)
      return f && t ? [pair(f, t)] : []
    })
  const changes: ChangeRow[] = concept.focus.flatMap((i) => {
    const a = A[i]
    const b = B[i]
    if (!a || !b) return []
    const na = next(A, i)
    const nb = next(B, i)
    const shared = a.notes.filter((n) => b.notes.some((m) => Note.chroma(m) === Note.chroma(n))).length
    const close = concept.changeRow ?? (a.root === b.root || shared >= 2)
    return [{ index: i, a, b, change: close && a.symbol !== b.symbol ? pair(a, b) : null, intoA: na ? pair(a, na) : null, intoB: nb ? pair(b, nb) : null }]
  })
  const out: PageData = { key, A, B, triads, used, outside, changes, boards: { A: boards(concept.boards.A), B: boards(concept.boards.B) } }
  if (concept.keyBox === 'relative') out.relative = Note.simplify(Note.transpose(key, '-3m'))
  if (concept.liftBy) {
    const up = liftedKey(key, concept.liftBy)
    const upTriads = keyTriads(up)
    const shared = upTriads.filter((t) => triads.some((c) => c.symbol === t.symbol)).map((t) => t.symbol)
    out.lifted = { key: up, triads: upTriads, shared }
    // Outside chords do not apply: the second half is inside the lifted key.
    out.outside = []
  }
  return out
}

/** Frets between two chords' roots, 0–11 upward. */
export function rootShift(a: Spelled, b: Spelled): number {
  return (((Note.chroma(b.root) ?? 0) - (Note.chroma(a.root) ?? 0)) % 12 + 12) % 12
}
