/**
 * Another way to hear it (phase 82, Block 7).
 *
 * When a song can fairly be heard two ways, say so in one line. Every line is
 * computed from the chords on the page by a general rule — there is no list
 * of songs and nothing from the benchmark or the books reaches this file.
 *
 * Additive by construction: these are pure functions of what the engine has
 * already decided (`AnalysedChord[]`, `SongKeys`, section boundaries). They
 * never change the home key, a section key, a numeral or a relationship, and
 * the result is a separate `Reading[]` beside `SongFact[]` — the SongFact
 * union is deliberately not extended. `readings-guardrails.test.ts` pins it.
 *
 * Three rules:
 *
 *   R1  the key a fourth or fifth away from home
 *   R2  two modes on one tonic (Dorian/Aeolian, Mixolydian/Ionian, Lydian/Ionian)
 *   R3  where the song starts against where it ends
 *
 * The one existing mechanism this sits beside is `SongFact.home.alt`
 * (summary.ts): the whole-song runner-up centre, offered only when home
 * confidence is under 0.25 and phrased by `briefHomeOnly` as a "possible
 * alternative reading". `displayedReading` merges with it so a song never
 * gets two "or maybe" lines.
 */

import { Chord, Note } from 'tonal'
import type { AnalysedChord } from './analysis.ts'
import { centreNotes, type SongKeys } from './key.ts'
import { normaliseSymbol } from './parser.ts'
import type { ModeName, TonalCentre } from './types.ts'

// ------------------------------------------------------------------ types ---

export type ReadingRule = 'r1' | 'r2' | 'r3'

/**
 * The /learn concept a reading links to — ids from `learn/concepts.ts`.
 * There is no page on key relationships by fifths, so R1 links to
 * `three-chords` (I, IV and V: the chords a fourth and a fifth from home),
 * which is the closest page there is.
 */
export type ReadingConcept =
  | 'three-chords'
  | 'borrowed-iv'
  | 'flat-seven'
  | 'secondary-dominant'
  | 'relative-minor'
  | 'key-lift'

/** A stretch to highlight: chord indices into the analysed array, half-open. */
export interface ReadingSpan {
  sectionIndex: number
  startIndex: number
  endIndex: number
}

interface ReadingBase {
  home: TonalCentre
  /** The second hearing the line names. */
  rival: TonalCentre
  spans: ReadingSpan[]
  concept: ReadingConcept
  /** Why it fired, for debugging and the bench. Never shown to a reader. */
  evidence: string[]
}

export interface R1Reading extends ReadingBase {
  rule: 'r1'
  /**
   * `fourth`: the rival tonic is a fourth above home, so home is the rival's V
   * ("G, with D as its V"). `fifth`: a fifth above, so home is the rival's IV
   * ("G, with C as its IV").
   */
  variant: 'fourth' | 'fifth'
}

export interface R2Reading extends ReadingBase {
  rule: 'r2'
  /** a: minor tonic, 6 and b6. b: major tonic, bVII and V. c: Lydian with II -> V. */
  shape: 'a' | 'b' | 'c'
  /**
   * `between`: both notes carry weight — "sits between E Dorian and E
   * Aeolian". `colours`: the rival's note is only a tint — "uses colours from
   * E Aeolian". `lean`: shape c where the plain 4th never sounds and the II
   * moving to V is the whole argument.
   */
  variant: 'between' | 'colours' | 'lean'
  /** The degree that tells the two modes apart, as each spells it. */
  notes: { home: string; rival: string }
  /** Shape c only: the II and V chord roots. */
  motion?: { from: string; to: string }
}

export interface R3Reading extends ReadingBase {
  rule: 'r3'
  opening: TonalCentre
  closing: TonalCentre
  /**
   * `rival`: the other end is a whole-song candidate, so either could be home.
   * `neutral`: it is not, so the line only describes the change.
   */
  variant: 'rival' | 'neutral'
}

export type Reading = R1Reading | R2Reading | R3Reading

export interface ReadingOptions {
  /** A manual key override is in force. Disables R1: the reader has chosen. */
  override: boolean
  enabled: { r1: boolean; r2: boolean; r3: boolean }
}

// ---------------------------------------------------------------- tuning ---

/**
 * The thresholds, in one mutable place — the same pattern as `key.ts`
 * TUNING. `bench/readings/eval.ts` may sweep the open ones on the tuning split
 * only; nothing in the app writes to them.
 */
export const READING_TUNING = {
  /** R1: rival coverage may trail home by at most this. Fixed by the plan. */
  coverageSlack: 0.05,
  /** R1: rank the rival must reach in the section ranking. Fixed by the plan. */
  topN: 3,
  /** R2: below this share of attacks the rival's note is a colour, not a mode. Wording only; not tuned. */
  balance: 0.25,
  /**
   * R2b: a bVII counts as confidently borrowed when its attacks are at most
   * this share of V's. Tuned (bench/reports/readings-tuning.md): 0.5 -> 1.
   */
  borrowedRatio: 1,
  /** R3: section key confidence the first and last sections must both reach. Tuned: 0.25 -> 0.6. */
  sectionConfidence: 0.6,
  /** R3: first and last sections must each hold at least this many chords. Fixed by the plan. */
  minSectionChords: 8,
  /** R3: the run of closing sections must hold at least this share of the song. Tuned: 0.2 -> 0.3. */
  minClosingShare: 0.3,
}

// --------------------------------------------------------------- helpers ---

const chroma = (n: string): number => Note.chroma(n) ?? -1
const up = (from: number, semis: number) => (((from + semis) % 12) + 12) % 12
const interval = (from: number, to: number) => (((to - from) % 12) + 12) % 12
const sameCentre = (a: TonalCentre, b: TonalCentre) =>
  chroma(a.tonic) === chroma(b.tonic) && a.mode === b.mode

export interface ChordTones {
  root: number
  /** Root, third, fifth and seventh only. Power chords give root and fifth. */
  pcs: number[]
  triad: 'major' | 'minor' | 'diminished' | 'augmented' | null
  dominant7: boolean
}

const KEPT = new Set(['1P', '3M', '3m', '5P', '5d', '5A', '7m', '7M', '7d'])
const toneCache = new Map<string, ChordTones | null>()

/** The chord's core tones, slash bass ignored. */
export function chordTones(symbol: string): ChordTones | null {
  const hit = toneCache.get(symbol)
  if (hit !== undefined) return hit
  // Only a bass NOTE after the slash is dropped: `C6/9` keeps its 9.
  const body = normaliseSymbol(symbol).replace(/\/[A-G][b#]*$/, '')
  const c = Chord.get(body)
  let out: ChordTones | null = null
  if (!c.empty && c.tonic) {
    const root = chroma(c.tonic)
    const pcs: number[] = []
    c.intervals.forEach((iv, i) => {
      if (!KEPT.has(iv)) return
      const pc = chroma(c.notes[i])
      if (pc >= 0 && !pcs.includes(pc)) pcs.push(pc)
    })
    const has = (iv: string) => c.intervals.includes(iv)
    const triad = has('3M')
      ? has('5A')
        ? 'augmented'
        : 'major'
      : has('3m')
        ? has('5d')
          ? 'diminished'
          : 'minor'
        : null
    if (root >= 0) out = { root, pcs, triad, dominant7: has('3M') && has('7m') }
  }
  toneCache.set(symbol, out)
  return out
}

/** Duration-weighted share of chord events whose core tones all sit in the key. */
export function coverage(chords: AnalysedChord[], centre: TonalCentre): number {
  const set = new Set(centreNotes(centre).map(chroma))
  let total = 0
  let inside = 0
  for (const c of chords) {
    const t = chordTones(c.symbol)
    if (!t || t.pcs.length === 0) continue
    const w = c.occurrence.durationHint || 1
    total += w
    if (t.pcs.every((p) => set.has(p))) inside += w
  }
  return total > 0 ? inside / total : 0
}

/** A new chord struck, not the same chord held over into the next bar. */
function isAttack(chords: AnalysedChord[], i: number): boolean {
  if (i === 0) return true
  const a = chords[i - 1]
  const b = chords[i]
  return a.occurrence.sectionIndex !== b.occurrence.sectionIndex || a.symbol !== b.symbol
}

/** Chord index ranges per section, in playing order. */
function sectionRanges(chords: AnalysedChord[]): Map<number, { start: number; end: number }> {
  const out = new Map<number, { start: number; end: number }>()
  chords.forEach((c, i) => {
    const s = c.occurrence.sectionIndex
    const r = out.get(s)
    if (r) r.end = i + 1
    else out.set(s, { start: i, end: i + 1 })
  })
  return out
}

/** One span per section: the first one offered wins. */
function onePerSection(spans: ReadingSpan[]): ReadingSpan[] {
  const seen = new Set<number>()
  const out: ReadingSpan[] = []
  for (const s of spans) {
    if (seen.has(s.sectionIndex)) continue
    seen.add(s.sectionIndex)
    out.push(s)
  }
  return out
}

/** Pitch-class spelling of a degree above a tonic, e.g. ('E', '6M') -> 'C#'. */
function spell(tonic: string, iv: string): string {
  return Note.pitchClass(Note.transpose(tonic, iv))
}

// -------------------------------------------------------------- rankings ---

/**
 * Tonics ranked by the sections, not by the whole-song score.
 *
 * Each section with its own evidence votes for the tonics among its top
 * candidates, in proportion to how close each came to that section's best,
 * weighted by the section's length. The primed pass gave home a head start
 * inside every section (`signals.sectionPrior`); that is subtracted first, or
 * the ranking would only repeat the answer it is meant to question. Falls
 * back to the whole-song list when no section had its own evidence.
 */
export function sectionRanking(keys: SongKeys): TonalCentre[] {
  const totals = new Map<number, number>()
  const bestMode = new Map<number, { tonic: string; mode: ModeName; v: number }>()
  for (const s of keys.sections) {
    if (!s.ownEvidence || s.candidates.length === 0) continue
    const unprimed = s.candidates.map((c) => ({ c, v: c.score - c.signals.sectionPrior }))
    const top = Math.max(...unprimed.map((u) => u.v))
    if (!(top > 0)) continue
    const perTonic = new Map<number, number>()
    for (const { c, v } of unprimed) {
      if (v <= 0) continue
      const ch = chroma(c.tonic)
      const share = v / top
      perTonic.set(ch, Math.max(perTonic.get(ch) ?? 0, share))
      const m = bestMode.get(ch)
      const weighted = share * s.chordCount
      if (!m || weighted > m.v) bestMode.set(ch, { tonic: c.tonic, mode: c.mode, v: weighted })
    }
    for (const [ch, v] of perTonic) totals.set(ch, (totals.get(ch) ?? 0) + s.chordCount * v)
  }

  if (totals.size === 0) {
    const out: TonalCentre[] = []
    for (const c of keys.global.all) {
      if (out.some((o) => chroma(o.tonic) === chroma(c.tonic))) continue
      out.push({ tonic: c.tonic, mode: c.mode })
    }
    return out
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([ch]) => {
      const m = bestMode.get(ch)!
      return { tonic: m.tonic, mode: m.mode }
    })
}

/** Distinct tonics of the whole-song ranking, best first. */
function wholeSongTonics(keys: SongKeys, n: number): number[] {
  const out: number[] = []
  for (const c of keys.global.all) {
    const ch = chroma(c.tonic)
    if (!out.includes(ch)) out.push(ch)
    if (out.length === n) break
  }
  return out
}

// -------------------------------------------------------------------- R1 ---

export function ruleR1(
  chords: AnalysedChord[],
  keys: SongKeys,
  sectionNames: string[],
): R1Reading | null {
  if (chords.length === 0) return null
  const home = keys.home
  const homeCh = chroma(home.tonic)
  const ranking = sectionRanking(keys).slice(0, READING_TUNING.topN)
  const homeCoverage = coverage(chords, home)
  const ranges = sectionRanges(chords)
  const realSections = sectionNames.length > 1 && ranges.size > 1

  // Root motion counts across the song, for the same vamp gate key.ts uses.
  const motion = new Map<string, number>()
  for (let i = 1; i < chords.length; i++) {
    if (chords[i].occurrence.sectionIndex !== chords[i - 1].occurrence.sectionIndex) continue
    const a = chordTones(chords[i - 1].symbol)
    const b = chordTones(chords[i].symbol)
    if (!a || !b || a.root === b.root) continue
    const k = `${a.root}>${b.root}`
    motion.set(k, (motion.get(k) ?? 0) + 1)
  }

  for (const [rank, rival] of ranking.entries()) {
    const ch = chroma(rival.tonic)
    const iv = interval(homeCh, ch)
    if (iv !== 5 && iv !== 7) continue
    const rivalCoverage = coverage(chords, rival)
    if (rivalCoverage < homeCoverage - READING_TUNING.coverageSlack) continue

    const spans: ReadingSpan[] = []

    // Opens or closes at least two distinct sections.
    let edges = 0
    if (realSections) {
      for (const [sectionIndex, r] of ranges) {
        const opens = chordTones(chords[r.start].symbol)?.root === ch
        const closes = chordTones(chords[r.end - 1].symbol)?.root === ch
        if (!opens && !closes) continue
        edges++
        const at = closes ? r.end - 1 : r.start
        spans.push({ sectionIndex, startIndex: at, endIndex: at + 1 })
      }
    }

    // Or the landing of a V–I or IV–I at a phrase end, that is not a vamp.
    let cadences = 0
    for (const [sectionIndex, r] of ranges) {
      const i = r.end - 1
      if (i <= r.start) continue
      const to = chordTones(chords[i].symbol)
      const from = chordTones(chords[i - 1].symbol)
      if (!to || !from || to.root !== ch) continue
      const approach = interval(ch, from.root)
      const majorish = from.triad === 'major' || from.dominant7 || from.triad === null
      if (!majorish || (approach !== 7 && approach !== 5)) continue
      const fwd = motion.get(`${from.root}>${to.root}`) ?? 1
      const back = motion.get(`${to.root}>${from.root}`) ?? 0
      if (back * 2 >= fwd) continue
      cadences++
      spans.push({ sectionIndex, startIndex: i - 1, endIndex: i + 1 })
    }

    if (edges < 2 && cadences === 0) continue
    return {
      rule: 'r1',
      home,
      rival,
      variant: iv === 5 ? 'fourth' : 'fifth',
      spans: onePerSection(spans),
      concept: 'three-chords',
      evidence: [
        `rank ${rank + 1} by sections`,
        `coverage ${rivalCoverage.toFixed(2)} vs home ${homeCoverage.toFixed(2)}`,
        `opens or closes ${edges} section(s)`,
        `${cadences} landing(s) by V–I or IV–I`,
      ],
    }
  }
  return null
}

// -------------------------------------------------------------------- R2 ---

interface Tally {
  attacks: number
  sections: Set<number>
  spans: Map<number, { start: number; end: number }>
}

function tally(chords: AnalysedChord[], hit: (t: ChordTones) => boolean): Tally {
  const out: Tally = { attacks: 0, sections: new Set(), spans: new Map() }
  chords.forEach((c, i) => {
    if (!isAttack(chords, i)) return
    const t = chordTones(c.symbol)
    if (!t || !hit(t)) return
    const s = c.occurrence.sectionIndex
    out.attacks++
    out.sections.add(s)
    const r = out.spans.get(s)
    if (r) r.end = i + 1
    else out.spans.set(s, { start: i, end: i + 1 })
  })
  return out
}

/** Repeated and structural: two attacks at least, in two sections at least. */
const repeated = (t: Tally) => t.attacks >= 2 && t.sections.size >= 2

function spansOf(t: Tally): ReadingSpan[] {
  return [...t.spans.entries()].map(([sectionIndex, r]) => ({
    sectionIndex,
    startIndex: r.start,
    endIndex: r.end,
  }))
}

/**
 * `between` unless the rival's note is only a minority tint. When the rival's
 * note is the majority it is the stronger hearing, not a colour.
 */
function balanceVariant(homeSide: number, rivalSide: number): 'between' | 'colours' {
  const total = homeSide + rivalSide
  if (total === 0) return 'between'
  return rivalSide / total < READING_TUNING.balance ? 'colours' : 'between'
}

export function ruleR2(chords: AnalysedChord[], keys: SongKeys): R2Reading | null {
  if (chords.length === 0) return null
  const home = keys.home
  const t = chroma(home.tonic)

  // (a) Minor tonic: the natural 6th and the flat 6th, each repeated across sections.
  if (home.mode === 'dorian' || home.mode === 'aeolian') {
    const nat = tally(chords, (x) => x.pcs.includes(up(t, 9)))
    const flat = tally(chords, (x) => x.pcs.includes(up(t, 8)))
    if (!repeated(nat) || !repeated(flat)) return null
    const dorian = home.mode === 'dorian'
    const homeSide = dorian ? nat : flat
    const rivalSide = dorian ? flat : nat
    return {
      rule: 'r2',
      shape: 'a',
      home,
      rival: { tonic: home.tonic, mode: dorian ? 'aeolian' : 'dorian' },
      variant: balanceVariant(homeSide.attacks, rivalSide.attacks),
      notes: {
        home: spell(home.tonic, dorian ? '6M' : '6m'),
        rival: spell(home.tonic, dorian ? '6m' : '6M'),
      },
      spans: onePerSection(spansOf(rivalSide)),
      concept: 'borrowed-iv',
      evidence: [
        `natural 6th: ${nat.attacks} attacks in ${nat.sections.size} sections`,
        `flat 6th: ${flat.attacks} attacks in ${flat.sections.size} sections`,
      ],
    }
  }

  // (b) Major tonic: bVII and a major V, each repeated across sections, and
  // the engine has not already filed the bVII as a confident borrowing.
  if (home.mode === 'ionian' || home.mode === 'mixolydian') {
    const bVII = tally(chords, (x) => x.root === up(t, 10) && (x.triad === 'major' || x.triad === null))
    const V = tally(chords, (x) => x.root === up(t, 7) && (x.triad === 'major' || x.dominant7))
    if (!repeated(bVII) || !repeated(V)) return null
    const ionian = home.mode === 'ionian'
    if (ionian) {
      // Confidently borrowed: every bVII filed as interchange, and it is a
      // tint beside a V that does the real work.
      const filed = chords
        .filter((c) => chordTones(c.symbol)?.root === up(t, 10))
        .every((c) => c.relationship === 'modal-interchange')
      if (filed && bVII.attacks <= V.attacks * READING_TUNING.borrowedRatio) return null
    }
    const homeSide = ionian ? V : bVII
    const rivalSide = ionian ? bVII : V
    return {
      rule: 'r2',
      shape: 'b',
      home,
      rival: { tonic: home.tonic, mode: ionian ? 'mixolydian' : 'ionian' },
      variant: balanceVariant(homeSide.attacks, rivalSide.attacks),
      notes: {
        home: spell(home.tonic, ionian ? '7M' : '7m'),
        rival: spell(home.tonic, ionian ? '7m' : '7M'),
      },
      spans: onePerSection(spansOf(rivalSide)),
      concept: 'flat-seven',
      evidence: [
        `bVII: ${bVII.attacks} attacks in ${bVII.sections.size} sections`,
        `V: ${V.attacks} attacks in ${V.sections.size} sections`,
      ],
    }
  }

  // (c) Lydian home, and a major II resolves to V in at least two sections.
  if (home.mode === 'lydian') {
    const II = up(t, 2)
    const V = up(t, 7)
    const hits = new Map<number, { start: number; end: number }>()
    for (let i = 1; i < chords.length; i++) {
      const a = chords[i - 1]
      const b = chords[i]
      if (a.occurrence.sectionIndex !== b.occurrence.sectionIndex) continue
      const ta = chordTones(a.symbol)
      const tb = chordTones(b.symbol)
      if (!ta || !tb || ta.root !== II || tb.root !== V) continue
      if (!(ta.triad === 'major' || ta.dominant7)) continue
      const s = b.occurrence.sectionIndex
      if (!hits.has(s)) hits.set(s, { start: i - 1, end: i + 1 })
    }
    if (hits.size < 2) return null
    const plainFourth = tally(chords, (x) => x.pcs.includes(up(t, 5)))
    return {
      rule: 'r2',
      shape: 'c',
      home,
      rival: { tonic: home.tonic, mode: 'ionian' },
      variant: repeated(plainFourth) ? 'between' : 'lean',
      notes: { home: spell(home.tonic, '4A'), rival: spell(home.tonic, '4P') },
      motion: { from: spell(home.tonic, '2M'), to: spell(home.tonic, '5P') },
      spans: [...hits.entries()].map(([sectionIndex, r]) => ({
        sectionIndex,
        startIndex: r.start,
        endIndex: r.end,
      })),
      concept: 'secondary-dominant',
      evidence: [`II -> V in ${hits.size} sections`, `plain 4th: ${plainFourth.attacks} attacks`],
    }
  }

  return null
}

// -------------------------------------------------------------------- R3 ---

const isRelativePair = (a: TonalCentre, b: TonalCentre) => {
  const d = interval(chroma(a.tonic), chroma(b.tonic))
  return (
    (a.mode === 'aeolian' && b.mode === 'ionian' && d === 3) ||
    (a.mode === 'ionian' && b.mode === 'aeolian' && d === 9)
  )
}

export function ruleR3(
  chords: AnalysedChord[],
  keys: SongKeys,
  sectionNames: string[],
): R3Reading | null {
  // Needs real section boundaries, never ones derived from key labels: a
  // sheet (or a corpus adapter) with one "Song" section has no first and last
  // section to compare.
  if (sectionNames.length < 2 || chords.length === 0) return null
  const ranges = sectionRanges(chords)
  if (ranges.size < 2) return null
  const order = [...ranges.keys()].sort((a, b) => a - b)
  const byIndex = new Map(keys.sections.map((s) => [s.sectionIndex, s]))
  const first = byIndex.get(order[0])
  const last = byIndex.get(order[order.length - 1])
  if (!first || !last) return null
  const T = READING_TUNING
  if (first.chordCount < T.minSectionChords || last.chordCount < T.minSectionChords) return null
  if (!first.ownEvidence || !last.ownEvidence) return null
  if (first.confidence < T.sectionConfidence || last.confidence < T.sectionConfidence) return null
  const opening = first.centre
  const closing = last.centre
  if (sameCentre(opening, closing)) return null

  // A lift by a semitone or a tone in the same mode is a key change for
  // energy, not a question about home.
  const step = interval(chroma(opening.tonic), chroma(closing.tonic))
  if ((step === 1 || step === 2) && opening.mode === closing.mode) return null

  // Not confined to a short bridge: the run of closing sections must be long.
  let run = 0
  let runStart = order.length - 1
  for (let k = order.length - 1; k >= 0; k--) {
    const s = byIndex.get(order[k])
    if (!s || !sameCentre(s.centre, closing)) break
    run += s.chordCount
    runStart = k
  }
  if (run / chords.length < T.minClosingShare) return null

  const home = keys.home
  const rival = sameCentre(home, closing) ? opening : closing
  const variant = wholeSongTonics(keys, 3).includes(chroma(rival.tonic)) ? 'rival' : 'neutral'
  const spans: ReadingSpan[] = []
  for (let k = runStart; k < order.length; k++) {
    const r = ranges.get(order[k])!
    spans.push({ sectionIndex: order[k], startIndex: r.start, endIndex: r.end })
  }
  return {
    rule: 'r3',
    home,
    rival,
    opening,
    closing,
    variant,
    spans,
    concept: isRelativePair(opening, closing) ? 'relative-minor' : 'key-lift',
    evidence: [
      `first section: ${first.chordCount} chords at ${first.confidence.toFixed(2)}`,
      `last section: ${last.chordCount} chords at ${last.confidence.toFixed(2)}`,
      `closing run: ${run}/${chords.length} chords`,
      `rival ${variant === 'rival' ? 'is' : 'is not'} a whole-song top-3 tonic`,
    ],
  }
}

// ---------------------------------------------------------- entry points ---

/**
 * Every reading the enabled rules find, in rule order. Usually zero or one;
 * `displayedReading` picks the one line a song shows.
 *
 * `sectionNames` is indexed by `occurrence.sectionIndex` — the sheet's own
 * section headers. Fewer than two means there are no boundaries to reason
 * about, which switches off R1's section clause and all of R3.
 */
export function findReadings(
  chords: AnalysedChord[],
  keys: SongKeys,
  sectionNames: string[],
  opts: ReadingOptions,
): Reading[] {
  const out: Reading[] = []
  if (opts.enabled.r1 && !opts.override) {
    const r = ruleR1(chords, keys, sectionNames)
    if (r) out.push(r)
  }
  if (opts.enabled.r2) {
    const r = ruleR2(chords, keys)
    if (r) out.push(r)
  }
  if (opts.enabled.r3) {
    const r = ruleR3(chords, keys, sectionNames)
    if (r) out.push(r)
  }
  return out
}

export type DisplayedReading =
  /** Only the existing runner-up line, which summary.ts already says. */
  | { kind: 'alt'; alt: TonalCentre; highlights: ReadingSpan[] }
  | { kind: 'reading'; reading: Reading; mergedWithAlt: boolean; highlights: ReadingSpan[] }

/** Precedence among the new rules once `alt` has had its say. */
const RANK: Record<ReadingRule, number> = { r1: 0, r3: 1, r2: 2 }

/**
 * The one line a song shows.
 *
 * The existing `alt` (SongFact.home.alt) merges with R1 when both name the
 * same key (same tonic) — one line, in R1's words, since they say more.
 * Otherwise `alt` outranks every rule, then R1 > R3 > R2. One highlight per
 * section, and a section already carrying an ambiguous-span highlight keeps
 * its own.
 */
export function displayedReading(
  readings: Reading[],
  alt?: TonalCentre | null,
  ambiguous: { startIndex: number; endIndex: number }[] = [],
): DisplayedReading | null {
  const clash = (s: ReadingSpan) =>
    ambiguous.some((a) => s.startIndex < a.endIndex && a.startIndex < s.endIndex)
  const highlights = (r: Reading) => onePerSection(r.spans).filter((s) => !clash(s))

  const r1 = readings.find((r): r is R1Reading => r.rule === 'r1')
  if (alt) {
    if (r1 && chroma(r1.rival.tonic) === chroma(alt.tonic))
      return { kind: 'reading', reading: r1, mergedWithAlt: true, highlights: highlights(r1) }
    return { kind: 'alt', alt, highlights: [] }
  }
  const best = [...readings].sort((a, b) => RANK[a.rule] - RANK[b.rule])[0]
  if (!best) return null
  return { kind: 'reading', reading: best, mergedWithAlt: false, highlights: highlights(best) }
}

/**
 * The existing `alt`, computed exactly as `songFacts` computes it, for callers
 * that have keys but no SongFact[] (the bench). A test keeps the two in step.
 */
export function existingAlt(keys: SongKeys): TonalCentre | null {
  const sure = keys.homeConfidence >= 0.25
  const runnerUp =
    keys.global.all.find((c) => c.tonic !== keys.home.tonic || c.mode !== keys.home.mode) ?? null
  return sure || !runnerUp ? null : { tonic: runnerUp.tonic, mode: runnerUp.mode }
}
