/**
 * Chord flight, part 2: the note clock and everything measured on it.
 *
 * C at twelve o'clock, semitones clockwise, in screen coordinates (y down):
 * a pitch class sits at `cx + cos(a)·r, cy + sin(a)·r` with `a = pc·30° − 90°`.
 * The 3D gates use the same angle with y flipped into world space, so one
 * function decides where every note is drawn.
 *
 * Colour is fixed per pitch class — hue `pc·30 + 8`, 78 % saturation, 68 %
 * lightness — and always travels with a label: colour alone never names a note.
 */

import { chordIndexAt, type FlightChord, type FlightTimeline } from './timeline'

export const TAU = Math.PI * 2

/** Screen angle of a pitch class: C up, clockwise. */
export const angleOf = (pc: number): number => (((pc % 12) + 12) % 12) * (Math.PI / 6) - Math.PI / 2

export const hueOf = (pc: number): number => ((((pc % 12) + 12) % 12) * 30 + 8) % 360
export const colourOf = (pc: number): string => `hsl(${hueOf(pc)} 78% 68%)`

/** Signed shortest turn from angle a to angle b, in (−π, π]. */
export const turn = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/**
 * The clock's radius in a W×H frame. One formula for the HUD and for the
 * camera distance at which a gate arrives — change it in one and the gates
 * would land off the clock.
 */
export const clockRadius = (w: number, h: number): number => Math.min(w * 0.36, h * 0.29)

/** The camera's vertical field of view, and the radius of a gate in world units. */
export const FOV = 65
export const GATE_R = 4.5

/** Camera distance at which a GATE_R gate projects onto the clock exactly; a gate is there when its chord starts. */
export function arrivalDepth(w: number, h: number): number {
  return (GATE_R * h) / (2 * Math.tan((FOV * Math.PI) / 360) * clockRadius(w, h))
}

/** World units per second of song: how fast the gates come. */
export const FLIGHT_SPEED = 12

export interface Link {
  from: number | null
  to: number | null
  /** A common tone: it stays where it is. */
  common: boolean
}

const linkCache = new Map<string, Link[]>()

/**
 * Pair one chord's pitch classes with the next's: common tones first (they
 * do not move), then the rest by least total travel around the circle. A
 * vertex with no partner fades out, or in. Exhaustive for the handful of
 * notes a chord has; past six unmatched on a side it falls back to greedy.
 */
export function matchNotes(from: number[], to: number[]): Link[] {
  const key = from.join(',') + '>' + to.join(',')
  const hit = linkCache.get(key)
  if (hit) return hit
  const links: Link[] = []
  const toSet = new Set(to)
  const fromSet = new Set(from)
  for (const pc of from) if (toSet.has(pc)) links.push({ from: pc, to: pc, common: true })
  const a = from.filter((pc) => !toSet.has(pc))
  const b = to.filter((pc) => !fromSet.has(pc))
  const cost = (x: number, y: number) => Math.abs(turn(angleOf(x), angleOf(y)))
  let pairs: [number, number][] = []
  if (a.length <= 6 && b.length <= 6) {
    // Pair min(|a|,|b|) of them: try every injection of the smaller side into the larger.
    const [small, large, flip] = a.length <= b.length ? [a, b, false] : [b, a, true]
    let best = Infinity
    const used = new Array(large.length).fill(false)
    const cur: [number, number][] = []
    const search = (i: number, c: number) => {
      if (c >= best) return
      if (i === small.length) {
        best = c
        pairs = cur.slice()
        return
      }
      for (let j = 0; j < large.length; j++) {
        if (used[j]) continue
        used[j] = true
        cur.push(flip ? [large[j], small[i]] : [small[i], large[j]])
        search(i + 1, c + cost(small[i], large[j]))
        cur.pop()
        used[j] = false
      }
    }
    search(0, 0)
  } else {
    const left = b.slice()
    for (const x of a) {
      if (left.length === 0) break
      let k = 0
      for (let j = 1; j < left.length; j++) if (cost(x, left[j]) < cost(x, left[k])) k = j
      pairs.push([x, left[k]])
      left.splice(k, 1)
    }
  }
  for (const [x, y] of pairs) links.push({ from: x, to: y, common: false })
  const pairedFrom = new Set(pairs.map((p) => p[0]))
  const pairedTo = new Set(pairs.map((p) => p[1]))
  for (const x of a) if (!pairedFrom.has(x)) links.push({ from: x, to: null, common: false })
  for (const y of b) if (!pairedTo.has(y)) links.push({ from: null, to: y, common: false })
  if (linkCache.size > 500) linkCache.clear()
  linkCache.set(key, links)
  return links
}

export interface Vertex {
  angle: number
  /** The pitch class whose colour it wears: the departing note until halfway, then the arriving one. */
  pc: number
  alpha: number
}

/**
 * The foreground shape `s` of the way from one chord to the next (0 = the
 * sounding chord, 1 = exactly the next). Moving vertices take the shortest
 * way round; a vertex that only one side has fades. Sorted by angle so the
 * outline never crosses itself.
 */
export function morph(links: Link[], s: number): Vertex[] {
  const out: Vertex[] = []
  for (const l of links) {
    if (l.from !== null && l.to !== null) {
      const a0 = angleOf(l.from)
      out.push({ angle: a0 + turn(a0, angleOf(l.to)) * s, pc: s < 0.5 ? l.from : l.to, alpha: 1 })
    } else if (l.to !== null) out.push({ angle: angleOf(l.to), pc: l.to, alpha: s })
    else if (l.from !== null) out.push({ angle: angleOf(l.from), pc: l.from, alpha: 1 - s })
  }
  return out.filter((v) => v.alpha > 0.001).sort((x, y) => norm(x.angle) - norm(y.angle))
}

const norm = (a: number) => ((a + Math.PI / 2) % TAU + TAU) % TAU

/** Morph progress through a chord: holds on the sounding chord for the first 18 %, then eases to the next. */
export function approach(phase: number): number {
  const x = Math.max(0, Math.min(1, (phase - 0.18) / 0.82))
  return x * x * (3 - 2 * x)
}

/** The arrival title's whole life, at most: 1.65 s, shortened to 80 % of a short chord. */
export const arrivalSpan = (duration: number): number => Math.min(1.65, Math.max(0.35, duration * 0.8))

/** The title's opacity `age` seconds after its chord starts: a quick rise, a hold, a quadratic fade. */
export function arrivalAlpha(age: number, duration: number): number {
  const span = arrivalSpan(duration)
  if (!(age >= 0) || age >= span) return 0
  const k = span / 1.65
  if (age < 0.09 * k) return age / (0.09 * k)
  if (age < 0.48 * k) return 1
  const t = (age - 0.48 * k) / (span - 0.48 * k)
  return (1 - t) * (1 - t)
}

export interface Upcoming {
  chord: FlightChord
  index: number
  /** Song time at which it arrives (past the end when the loop wraps). */
  at: number
}

/** Everything one frame shows, from one clock reading: the HUD, the gates and the transport all read this. */
export interface FrameState {
  t: number
  index: number
  current: FlightChord | null
  next: FlightChord | null
  /** 0 → 1 through the current chord; 0 before the first. */
  phase: number
  /** Seconds since the current chord began. */
  age: number
  /** Foreground morph progress toward `next`. */
  s: number
  links: Link[]
  upcoming: Upcoming[]
}

/**
 * The frame at song time `t`. With `loop`, the chord after the last is the
 * first, arriving at the song's end; without it, the last chord has no next
 * and the foreground stays on it. `after` overrides the song's order: the
 * chord index a transport will play next (null: nothing — it is stopping).
 */
export function frameAt(
  tl: FlightTimeline,
  t: number,
  { loop = false, ahead = 6, reduced = false, after }: { loop?: boolean; ahead?: number; reduced?: boolean; after?: number | null } = {},
): FrameState {
  const cs = tl.chords
  const index = chordIndexAt(tl, t)
  const current = index >= 0 ? cs[index] : null
  const upcoming: Upcoming[] = []
  if (after !== undefined && current) {
    // A transport decides what comes next (the section loop wraps, or stops): that chord arrives
    // when this one ends, and the song runs on from it.
    let at = current.startSeconds + current.durationSeconds
    for (let j = after ?? cs.length; j !== null && j < cs.length && upcoming.length < ahead; j++) {
      upcoming.push({ chord: cs[j], index: j, at })
      at += cs[j].durationSeconds
    }
  } else for (let k = 1, wraps = 0; upcoming.length < ahead && cs.length > 0; k++) {
    let j = index + k
    if (j >= cs.length) {
      if (!loop) break
      wraps = Math.floor(j / cs.length)
      j %= cs.length
      if (wraps > 2) break
    }
    upcoming.push({ chord: cs[j], index: j, at: cs[j].startSeconds + wraps * tl.durationSeconds })
  }
  const next = upcoming[0]?.chord ?? null
  const phase = current ? Math.max(0, Math.min(1, (t - current.startSeconds) / current.durationSeconds)) : 0
  const age = current ? t - current.startSeconds : 0
  const s = current && next && !reduced ? approach(phase) : 0
  const links = current && next ? matchNotes(current.pitchClasses, next.pitchClasses) : current ? matchNotes(current.pitchClasses, current.pitchClasses) : []
  return { t, index, current, next, phase, age, s, links, upcoming }
}
