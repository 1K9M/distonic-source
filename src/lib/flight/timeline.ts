/**
 * Chord flight, part 1: the timeline every frame is drawn from.
 *
 * A song arrives as chord events in whatever shape its source has — seconds,
 * beats with a tempo map, or (every chord sheet in this repository) no
 * timing at all. It leaves as one list of chords with a start and a length
 * in seconds, pitch classes for the geometry, and the spelling for labels.
 *
 * Timing is never invented quietly. A source with seconds, or beats and a
 * tempo map, is `measured`. Anything else is laid out at a demonstration
 * pace — one bar per chord, as the section loop plays it — and says so:
 * `timing: 'demo'` is what the page reads to tell the visitor this is not
 * the recording's timing.
 *
 * Pitch classes come from theory/'s one chord table, so the flight lists
 * the same tones as the drawer. A symbol the table cannot read, or reads
 * two ways, is kept with its name and no notes: nothing is drawn for it
 * rather than something made up.
 */

import { BEATS_PER_CHORD, TEMPO_DEFAULT } from '../loop'
import { readChord, soundingTones } from '../theory/chords'
import { mod12, parseNote, pcOf, pretty } from '../theory/pitch'

export interface FlightChord {
  /** The symbol exactly as written: its label keeps the source's spelling. */
  symbol: string
  startSeconds: number
  durationSeconds: number
  /** Distinct pitch classes 0–11, ascending: one vertex each. Empty when the chord is not known. */
  pitchClasses: number[]
  /** The same pitch classes in the chord's own order, root (or bass) first: for reading out. */
  tones: number[]
  /** Each pitch class's name as this chord spells it (`D♭`, not `C♯`). */
  spelling: Record<number, string>
  /** The root's pitch class, or null when the symbol has none we can read. */
  rootPc: number | null
  /** Octave-exact pitches, when the source knew them; never used for the geometry. */
  midiNotes?: number[]
  /** False for a symbol with no reading: drawn as its name alone. */
  known: boolean
  /** Index of the event this chord came from (the song's chord ordinal). */
  source: number
}

export interface FlightTimeline {
  /** Stable identity: caches, covers and the seeded camera path are keyed by it. */
  songId: string
  title?: string
  durationSeconds: number
  /** `measured`: the source's own timing. `demo`: laid out at `bpm`, one bar per chord. */
  timing: 'measured' | 'demo'
  bpm: number | null
  chords: FlightChord[]
}

export interface FlightEventInput {
  symbol: string
  startSeconds?: number
  durationSeconds?: number
  startBeat?: number
  durationBeats?: number
  pitchClasses?: number[]
  midiNotes?: number[]
}

/** A tempo change at a beat; constant until the next one. */
export interface TempoPoint {
  beat: number
  bpm: number
}

export interface FlightSource {
  songId: string
  title?: string
  durationSeconds?: number
  events: FlightEventInput[]
  tempoMap?: TempoPoint[]
}

export const DEMO_BPMS = [60, 90, 120] as const
export const DEMO_BPM_DEFAULT = TEMPO_DEFAULT

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** Seconds at a beat, through a piecewise-constant tempo map. A map with no usable point is null. */
export function secondsAtBeat(beat: number, tempoMap: TempoPoint[]): number | null {
  const points = tempoMap.filter((p) => finite(p.beat) && finite(p.bpm) && p.bpm > 0 && p.beat >= 0).sort((a, b) => a.beat - b.beat)
  if (points.length === 0 || !finite(beat)) return null
  // Before the first point, the first tempo holds from beat 0.
  if (points[0].beat > 0) points.unshift({ beat: 0, bpm: points[0].bpm })
  let seconds = 0
  for (let i = 0; i < points.length; i++) {
    const from = points[i].beat
    const to = i + 1 < points.length ? points[i + 1].beat : Infinity
    if (beat <= from) break
    seconds += ((Math.min(beat, to) - from) * 60) / points[i].bpm
    if (beat <= to) break
  }
  return seconds
}

interface Notes {
  pitchClasses: number[]
  tones: number[]
  spelling: Record<number, string>
  rootPc: number | null
  known: boolean
}

const NO_NOTES: Notes = { pitchClasses: [], tones: [], spelling: {}, rootPc: null, known: false }
const notesCache = new Map<string, Notes>()

/** What a symbol sounds, by theory/'s table; the spelling kept, the geometry mod 12 and deduplicated. */
export function notesOf(symbol: string): Notes {
  const hit = notesCache.get(symbol)
  if (hit) return hit
  let out = NO_NOTES
  const r = readChord(symbol)
  if (r.kind === 'chord') {
    const spelling: Record<number, string> = {}
    const tones: number[] = []
    for (const tone of soundingTones(r)) {
      const pc = pcOf(tone)
      if (pc in spelling) continue
      spelling[pc] = pretty(tone)
      tones.push(pc)
    }
    const pitchClasses = tones.slice().sort((a, b) => a - b)
    out = { pitchClasses, tones, spelling, rootPc: pcOf(r.root), known: pitchClasses.length > 0 }
  } else if (r.kind === 'ambiguous') {
    // Two readings: the root is certain, the tones are not — name it, draw nothing.
    out = { ...NO_NOTES, rootPc: pcOf(r.root) }
  } else {
    // A bare note name still has a root, even if no chord was read.
    const n = parseNote(symbol.trim())
    if (n) out = { ...NO_NOTES, rootPc: pcOf(n) }
  }
  notesCache.set(symbol, out)
  return out
}

const PC_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
/** The clock's own names, when a chord has not spelled a pitch class. */
export const pcName = (pc: number) => PC_NAMES[mod12(pc)]

function notesFromInput(e: FlightEventInput): Notes {
  const fromSymbol = notesOf(e.symbol)
  const given = e.pitchClasses ?? e.midiNotes
  if (!given || given.length === 0) return fromSymbol
  const order = [...new Set(given.filter(finite).map((n) => mod12(Math.round(n))))]
  if (order.length === 0) return fromSymbol
  const spelling: Record<number, string> = {}
  for (const pc of order) spelling[pc] = fromSymbol.spelling[pc] ?? pcName(pc)
  return { pitchClasses: order.slice().sort((a, b) => a - b), tones: order, spelling, rootPc: fromSymbol.rootPc, known: true }
}

/**
 * The timeline. Events are kept in their order; a measured source is sorted
 * by start and overlaps are cut at the next start; a chord with no length
 * left is dropped. Either every event carries usable timing or the whole
 * song falls back to the demonstration pace — never a mixture.
 */
export function normaliseTimeline(src: FlightSource, { demoBpm = DEMO_BPM_DEFAULT }: { demoBpm?: number } = {}): FlightTimeline {
  const events = src.events.filter((e) => e && typeof e.symbol === 'string' && e.symbol.trim() !== '')
  const bySeconds = events.length > 0 && events.every((e) => finite(e.startSeconds) && e.startSeconds >= 0)
  const tempoMap = src.tempoMap ?? []
  const byBeats = !bySeconds && events.length > 0 && tempoMap.length > 0 && events.every((e) => finite(e.startBeat) && e.startBeat >= 0) && secondsAtBeat(0, tempoMap) !== null

  let timed: { e: FlightEventInput; i: number; start: number; dur: number | null }[]
  if (bySeconds) {
    timed = events.map((e, i) => ({ e, i, start: e.startSeconds!, dur: finite(e.durationSeconds) && e.durationSeconds > 0 ? e.durationSeconds : null }))
  } else if (byBeats) {
    timed = events.map((e, i) => {
      const start = secondsAtBeat(e.startBeat!, tempoMap)!
      const end = finite(e.durationBeats) && e.durationBeats > 0 ? secondsAtBeat(e.startBeat! + e.durationBeats, tempoMap) : null
      return { e, i, start, dur: end === null ? null : end - start }
    })
  } else {
    const bpm = Math.max(20, Math.min(400, finite(demoBpm) ? demoBpm : DEMO_BPM_DEFAULT))
    const bar = (BEATS_PER_CHORD * 60) / bpm
    const chords = events.map((e, i) => ({ symbol: e.symbol.trim(), startSeconds: i * bar, durationSeconds: bar, ...notesFromInput(e), ...(e.midiNotes?.length ? { midiNotes: e.midiNotes.slice() } : {}), source: i }))
    return { songId: src.songId, title: src.title, durationSeconds: chords.length * bar, timing: 'demo', bpm, chords }
  }

  timed.sort((a, b) => a.start - b.start || a.i - b.i)
  const chords: FlightChord[] = []
  for (let k = 0; k < timed.length; k++) {
    const { e, i, start, dur } = timed[k]
    const nextStart = k + 1 < timed.length ? timed[k + 1].start : null
    let length = dur ?? (nextStart !== null ? nextStart - start : null)
    if (nextStart !== null && length !== null) length = Math.min(length, nextStart - start)
    if (length === null) {
      // The last chord with no length: to the song's end, or as long as the median chord.
      const end = finite(src.durationSeconds) && src.durationSeconds > start ? src.durationSeconds : null
      length = end !== null ? end - start : median(chords.map((c) => c.durationSeconds)) ?? 2
    }
    if (!(length > 1e-6)) continue
    chords.push({ symbol: e.symbol.trim(), startSeconds: start, durationSeconds: length, ...notesFromInput(e), ...(e.midiNotes?.length ? { midiNotes: e.midiNotes.slice() } : {}), source: i })
  }
  const last = chords.at(-1)
  const end = last ? last.startSeconds + last.durationSeconds : 0
  const durationSeconds = finite(src.durationSeconds) && src.durationSeconds >= end ? src.durationSeconds : end
  return { songId: src.songId, title: src.title, durationSeconds, timing: 'measured', bpm: null, chords }
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = xs.slice().sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/** A chord sheet's chords, in playing order, at the demonstration pace. */
export function timelineFromSymbols(songId: string, symbols: string[], { bpm = DEMO_BPM_DEFAULT, title }: { bpm?: number; title?: string } = {}): FlightTimeline {
  return normaliseTimeline({ songId, title, events: symbols.map((symbol) => ({ symbol })) }, { demoBpm: bpm })
}

/** The chord sounding at `t`: the last one started at or before it; -1 before the first. */
export function chordIndexAt(tl: FlightTimeline, t: number): number {
  const cs = tl.chords
  if (cs.length === 0 || t < cs[0].startSeconds) return -1
  let lo = 0
  let hi = cs.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (cs[mid].startSeconds <= t) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** FNV-1a: a song id to a stable number, for anything a cover should vary by. */
export function seedOf(id: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}
