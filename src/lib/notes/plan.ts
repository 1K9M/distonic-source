/**
 * C2: each section's plan, as a ledger of slots.
 *
 *   P0  all diatonic — one clause, folded in beside the others
 *   P1  an outside chord or a relationship leads
 *   P2  a chord-tone path leads
 *   P3  a cadence leads
 *   P4  the section repeats another section's chords — acknowledge, or merge
 *
 * Required slots are the coverage rule: one for every chord outside the key
 * and every detected move, in playing order. Everything else is editorial.
 * Every binding is computed here with theory/ and stored with the words it
 * renders as, so the arithmetic check can re-derive it.
 */

import type { Payload, PayloadChord, PayloadSection } from '../../../liner/payload.ts'
import { chordTones, memberOf, parseNote, pc, pcOf, readChord, scaleNotes, shortest, signed } from '../theory/index.ts'
import { rank, type Weights } from './rank.ts'
import type { Candidate, Certainty, FactRef, OpinionKey, SectionPlan, Slot, TheoryValue } from './types.ts'
import type { Words } from './words.ts'
import WEIGHTS from './weights.json'

/** Sections grouped by name, in first-appearance order. */
export function groups(p: Payload): PayloadSection[][] {
  const by = new Map<string, PayloadSection[]>()
  for (const s of p.sections) by.set(s.section, [...(by.get(s.section) ?? []), s])
  return [...by.values()]
}

class Binder {
  private w: Words
  constructor(w: Words) {
    this.w = w
  }
  note = (n: string): TheoryValue => ({ kind: 'note', value: n, text: this.w.note(n) })
  /** A note as one chord spells it: an odd spelling says whose it is (phase 85b, item 10). */
  noteIn = (n: string, chord: string): TheoryValue => ({ kind: 'note', value: n, text: this.w.note(n, chord) })
  notes = (ns: string[]): TheoryValue => ({ kind: 'notes', value: ns, text: this.w.notes(ns) })
  interval = (from: string, to: string): TheoryValue => ({ kind: 'interval', value: { from, to, semitones: signed(from, to) }, text: this.w.interval(shortest(from, to)) })
  direction = (from: string, to: string): TheoryValue => ({ kind: 'direction', value: { from, to, semitones: signed(from, to) }, text: this.w.direction(signed(from, to)) })
  /** Which side of its target a tone sits: "below" when it moves up to it. */
  side = (from: string, to: string): TheoryValue => ({ kind: 'direction', value: { from, to, semitones: signed(from, to), side: true }, text: this.w.side(signed(from, to)) })
  count = (n: number, what: string): TheoryValue => ({ kind: 'count', value: { n, what }, text: this.w.count(n) })
  numeral = (n: string): TheoryValue => ({ kind: 'numeral', value: n, text: this.w.numeral(n) })
  chord = (s: string): TheoryValue => ({ kind: 'chord', value: s, text: this.w.chord(s) })
  chords = (ss: string[]): TheoryValue => ({ kind: 'chords', value: ss, text: this.w.chords(ss) })
  section = (name: string): TheoryValue => ({ kind: 'section', value: name, text: this.w.section(name) })
  /** A section by name, and by which time round when the name recurs: "the second chorus". */
  sectionAt = (s: PayloadSection, occurrences: number): TheoryValue => {
    return { kind: 'section', value: { name: s.name, occurrence: s.occurrence }, text: this.w.sectionAt(this.w.section(s.name), s.occurrence, occurrences) }
  }
  /** After the key line the notes say "the key" (review A12); the value keeps which key it is. */
  key = (tonic: string, mode: string): TheoryValue => ({ kind: 'key', value: { tonic, mode }, text: this.w.theKey })
  /** A chord's notes, as theory/ spells them: B-D♯-F♯. Null for a chord whose tones are not known. */
  tones = (symbol: string): TheoryValue | null => {
    const t = chordTones(symbol)
    return t ? { kind: 'tones', value: { chord: symbol, notes: t }, text: this.w.tones(t) } : null
  }
  /** A scale's notes: G A B♭ C D E♭ F. */
  scaleNotes = (name: string): TheoryValue | null => {
    const [tonic, ...mode] = name.split(/\s+/)
    const ns = scaleNotes(tonic, mode.join(' '))
    return ns ? { kind: 'scale', value: { name, notes: ns }, text: this.w.scaleNotes(ns) } : null
  }
  /** The notes two chords have in common, spelled as the second spells them. */
  shared = (a: string, b: string): TheoryValue | null => {
    const x = chordTones(a)
    const y = chordTones(b)
    if (!x || !y) return null
    const ns = y.filter((n) => x.some((m) => pc(m) === pc(n)))
    return { kind: 'shared', value: { chord: a, target: b, notes: ns }, text: this.w.notes(ns) }
  }
  scale = (name: string): TheoryValue => ({ kind: 'key', value: name, text: this.w.scale(name) })
  word = (text: string, value: unknown = text): TheoryValue => ({ kind: 'word', value, text })
  role = (fn: string, degree: number): string | null => this.w.role(fn, degree)
  position = (c: PayloadChord, s: PayloadSection, occurrences = 1, nextSection: string | null = null): TheoryValue => {
    const v = { nth: c.nth, count: s.chords.length, line: c.line, lines: s.chords[s.chords.length - 1]?.line ?? 1, sectionEnd: c.edges.sectionEnd, sectionStart: c.edges.sectionStart, occurrence: s.occurrence, occurrences, nextSection: nextSection ? this.w.section(nextSection) : null }
    return { kind: 'position', value: { ...v, chord: c.index }, text: this.w.position(v, this.w.section(s.name)) }
  }
}

/** Pitch class of a chord symbol's root, via theory/. */
export function rootPc(symbol: string): number | null {
  const r = readChord(symbol)
  return r.kind === 'unsupported' ? null : pcOf(r.root)
}

/**
 * A slash chord's tones start from its bass (E/G♯ is G♯, B, E), so no index
 * means root or third: both are read by what the tone is in the chord.
 */
export const rootTone = (c: { symbol: string; tones: string[] }): string | undefined => c.tones.find((t) => pc(t) === rootPc(c.symbol)) ?? c.tones[0]
export const thirdTone = (c: { symbol: string; tones: string[] }): string | undefined => c.tones.find((t) => memberOf(t, c.symbol)?.startsWith('3'))

/** The key's own chord on this chord's root letter, and the notes this chord changes from it. */
export function changedFromKey(c: PayloadChord, tonic: string, mode: string): { changed: { from: string; to: string }[]; direction: 'flattened' | 'sharpened' | 'mixed' } | null {
  const scale = scaleNotes(tonic, mode)
  if (!scale) return null
  const root = parseNote(rootTone(c) ?? '')
  const rootIdx = scale.findIndex((n) => parseNote(n)!.letter === root?.letter)
  if (!root || rootIdx < 0 || pc(scale[rootIdx]) !== pc(c.tones.find((t) => parseNote(t)?.letter === root.letter) ?? '')) return null
  const changed: { from: string; to: string }[] = []
  for (const t of c.tones) {
    const n = parseNote(t)
    if (!n) continue
    const same = scale.find((s) => parseNote(s)!.letter === n.letter)!
    if (pc(same) !== pc(t)) changed.push({ from: same, to: t })
  }
  if (changed.length === 0) return null
  const dirs = new Set(changed.map((x) => Math.sign(signed(x.from, x.to))))
  return { changed, direction: dirs.size > 1 ? 'mixed' : dirs.has(-1) ? 'flattened' : 'sharpened' }
}

const fact = (type: string, section: number, status: Certainty, extra: Partial<FactRef> = {}): FactRef => ({ type, section, status, ...extra })

export interface PlanContext {
  words: Words
  weights?: Weights
}

/** The chord a secondary-dominant's target numeral names, in the key: vi of G is Em. */
export function targetChord(p: Payload, target: string | null): string | null {
  if (!target) return null
  const m = /^(b|#)?(vii|vi|v|iv|iii|ii|i|VII|VI|V|IV|III|II|I)(°)?/.exec(target)
  if (!m) return null
  const idx = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].indexOf(m[2].toUpperCase())
  const scale = scaleNotes(p.keyDetail.tonic, p.keyDetail.mode)
  if (!scale || idx < 0) return null
  const root = scale[idx]
  const minor = m[2] === m[2].toLowerCase()
  return `${root}${m[3] ? 'dim' : minor ? 'm' : ''}`
}

function outsideMoves(c: PayloadChord): { from: string; to: string; semitones: number }[] {
  return c.moves.filter((m) => m.semitones !== 0 && c.outsideNotes.some((o) => pc(o) === pc(m.from)))
}

const occurrencesOf = (p: Payload, s: PayloadSection) => p.sections.filter((x) => x.section === s.section).length
export const inHome = (p: Payload, c: PayloadChord) => c.centre.tonic === p.keyDetail.tonic && c.centre.mode === p.keyDetail.mode

/** The next chord that is not this one again: a repeated A7, A7, A7 has not gone anywhere yet. */
function nextDifferent(p: Payload, c: PayloadChord): PayloadChord | undefined {
  return p.sections.flatMap((x) => x.chords).find((x) => x.index > c.index && x.symbol !== c.symbol)
}

/** The section that follows this one in playing order, for "the last chord before the verse". */
function sectionAfter(p: Payload, s: PayloadSection): string | null {
  const i = p.sections.indexOf(s)
  const n = p.sections[i + 1]
  return n && n.section !== s.section ? n.name : null
}

/** Parallel scales the notes may name as a source (review A3); anything else is only "outside the key". */
const SOURCES = new Set(['ionian', 'aeolian', 'dorian', 'mixolydian', 'lydian'])
/** Owner, 2026-10-03: a minor song's ♭II (Toxic's D♭) is named for where it fits — Phrygian, the minor mode with a lowered second. */
const MINOR_MODES = new Set(['aeolian', 'dorian', 'phrygian', 'locrian'])
export const sourceAllowed = (name: string | undefined, tonic: string, keyMode?: string) => {
  if (!name) return false
  const [t, ...m] = name.split(/\s+/)
  const mode = m.join(' ').toLowerCase()
  return pc(t) === pc(tonic) && (SOURCES.has(mode) || (mode === 'phrygian' && !!keyMode && MINOR_MODES.has(keyMode)))
}

/** The three notes of a plain triad as a chord symbol (C E G → C, C E♭ G → Cm), or null. */
function triadSymbol(notes: string[]): string | null {
  if (notes.length !== 3) return null
  const [r, t, f] = notes
  const third = signed(r, t) < 0 ? signed(r, t) + 12 : signed(r, t)
  const fifth = ((pc(f)! - pc(r)! + 12) % 12)
  const suffix = third === 4 && fifth === 7 ? '' : third === 3 && fifth === 7 ? 'm' : third === 3 && fifth === 6 ? 'dim' : third === 4 && fifth === 8 ? 'aug' : null
  return suffix === null ? null : `${r}${suffix}`
}

const isTonicChord = (p: Payload, c: PayloadChord | undefined) => !!c && c.degree === 1 && c.isDiatonic && rootPc(c.symbol) === pc(p.keyDetail.tonic)

function whatSlot(p: Payload, s: PayloadSection, c: PayloadChord, b: Binder, next: PayloadChord | undefined): Slot {
  const base: Record<string, TheoryValue> = { chord: b.chord(c.symbol), position: b.position(c, s, occurrencesOf(p, s), c.edges.sectionEnd ? sectionAfter(p, s) : null), section: b.section(s.name) }
  const tones = b.tones(c.symbol)
  if (tones) base.tones = tones
  if (c.outsideHome.length) base.outsideNotes = b.notes(c.outsideHome)
  if (c.outsideHome.length) base.outsideCount = b.count(c.outsideHome.length, 'notes')
  const outside = (): Slot => ({ kind: 'what', tier: 'required', variant: 'outside-key', fact: fact('chord', s.index, 'observed', { chord: c.index }), bindings: base, certainty: 'observed' })
  // A chord the engine read in a section's own key: its numeral and relationship belong to a key
  // the notes may not claim (section keys are not facts here). Say only what is outside the song's key.
  if (!inHome(p, c)) return outside()
  base.numeral = b.numeral(c.numeral)
  if (next) {
    base.next = b.chord(next.symbol)
    const nt = b.tones(next.symbol)
    if (nt) base.nextTones = nt
  }
  const ch = changedFromKey(c, p.keyDetail.tonic, p.keyDetail.mode)
  if (ch && ch.direction !== 'mixed') {
    base.changedCount = b.count(ch.changed.length, 'notes')
    base.changedNotes = b.notes(ch.changed.map((x) => x.to))
    base.changedFrom = b.notes(ch.changed.map((x) => x.from))
    base.changedVerb = b.word(ch.direction, ch.direction)
    // Owner, 2026-10-03 (judgement, not paraphrase): a lowered note darkens the chord against the key, a raised one brightens it.
    if (ch.direction === 'flattened') base.darker = b.word('', true)
    else base.brighter = b.word('', true)
    // The key's own chord on this root, when it is a plain triad: "the key's own chord on C is C (C-E-G)".
    const own = c.tones.map((t) => ch.changed.find((x) => x.to === t)?.from ?? t)
    const sym = triadSymbol(own)
    if (sym) {
      base.keyChord = b.chord(sym)
      const kt = b.tones(sym)
      if (kt) base.keyChordTones = kt
    }
  }
  const reading = p.readings.find((r) => r.index === c.index)
  if (reading) {
    const [r1, r2] = reading.readings
    const bindings: Record<string, TheoryValue> = { ...base, reading1: b.numeral(r1.numeral), reading2: b.numeral(r2.numeral) }
    if (reading.leaning) {
      const tc = targetChord(p, reading.leaning.target)
      Object.assign(bindings, { leanTone: b.note(reading.leaning.tone), leanTo: b.note(reading.leaning.to), leanInterval: b.interval(reading.leaning.tone, reading.leaning.to), leanDirection: b.direction(reading.leaning.tone, reading.leaning.to), leanSide: b.side(reading.leaning.tone, reading.leaning.to) })
      if (tc) {
        bindings.targetChord = b.chord(tc)
        const tt = b.tones(tc)
        if (tt) bindings.targetTones = tt
      }
      if (reading.leaning.next) {
        bindings.next = b.chord(reading.leaning.next)
        const nt = b.tones(reading.leaning.next)
        if (nt) bindings.nextTones = nt
        Object.assign(bindings, intuitionsOfArrival(p, c, reading.leaning.next, tc, b))
      }
      return { kind: 'reading', tier: 'required', variant: reading.leaning.targetFollows ? 'lean-resolves' : 'lean-elsewhere', fact: fact('reading', s.index, 'interpretation', { chord: c.index, item: p.readings.indexOf(reading) }), bindings, certainty: 'interpretation' }
    }
    return { kind: 'reading', tier: 'required', variant: 'two', fact: fact('reading', s.index, 'interpretation', { chord: c.index, item: p.readings.indexOf(reading) }), bindings, certainty: 'interpretation' }
  }
  const variant = c.relationship
  // Review A3: a source is named only when it is a parallel major, minor, Dorian, Mixolydian or Lydian.
  if (variant === 'modal-interchange') {
    if (!sourceAllowed(c.borrowedFrom[0], p.keyDetail.tonic, p.keyDetail.mode)) return outside()
    base.source = b.scale(c.borrowedFrom[0])
    // A borrowed chord on a root the key does not have (♭VII, ♭VI, ♭III): no key chord on that root to compare with.
    if (/^b/.test(c.numeral) && !base.keyChord) base.flatRoot = b.word('', true)
    const sn = b.scaleNotes(c.borrowedFrom[0])
    if (sn) base.sourceNotes = sn
  }
  if ((variant === 'secondary-dominant' || variant === 'tritone-sub') && c.target) {
    base.target = b.numeral(c.target)
    const tc = targetChord(p, c.target)
    if (tc) {
      base.targetChord = b.chord(tc)
      const tt = b.tones(tc)
      if (tt) base.targetTones = tt
    }
    base.resolves = b.word(next && tc && rootPc(next.symbol) === rootPc(tc) ? 'yes' : 'no')
    if (!(next && tc && rootPc(next.symbol) === rootPc(tc))) base.targetAway = b.word('', true)
    // When the target does follow: the chord's third leans onto its root (review C, from reading.d05).
    if (variant === 'secondary-dominant' && next && tc && rootPc(next.symbol) === rootPc(tc) && thirdTone(c)) {
      const to = next.tones.find((t) => pc(t) === rootPc(next.symbol))
      if (to) Object.assign(base, { targetFollows: b.word('', true), leanTone: b.note(thirdTone(c)!), leanTo: b.note(to), leanInterval: b.interval(thirdTone(c)!, to), leanDirection: b.direction(thirdTone(c)!, to) })
    }
  }
  if (variant === 'minor-dominant') {
    const lt = thirdTone(c)
    if (lt) {
      base.leadingTone = b.note(lt)
      base.tonic = b.note(p.keyDetail.tonic)
      base.leadingInterval = b.interval(lt, p.keyDetail.tonic)
    }
    // The fact behind "the return home lands": the next chord that is not this one again is the key's own tonic.
    const after = nextDifferent(p, c)
    if (after) {
      base.next = b.chord(after.symbol)
      if (isTonicChord(p, after)) base.homeNext = b.word('', true)
      else base.awayNext = b.word('', true)
    }
  }
  // Review B/H: chromatic mediants wait for a directed named interval and a subtype policy; unknown is outside-key.
  if (variant === 'chromatic-mediant' || variant === 'unknown' || variant === 'diatonic') return outside()
  // Provenance policy (POLICY.md): membership in a scale is derived; a chord's function is interpretation.
  const status: Certainty = variant === 'modal-interchange' ? 'derived' : 'interpretation'
  return { kind: 'what', tier: 'required', variant, fact: fact('chord', s.index, status, { chord: c.index }), bindings: base, certainty: status }
}

/**
 * What the chord that arrives instead of the target has to do with it
 * (owner, 2026-09-29: context and intuition, bound to facts): the notes the
 * two share — two or more is a near-miss — and whether the chord after it
 * lowers one of those shared notes (Creep: C keeps E and G of Em; Cm then
 * lowers the E).
 */
function intuitionsOfArrival(p: Payload, c: PayloadChord, arrived: string, target: string | null, b: Binder): Record<string, TheoryValue> {
  const out: Record<string, TheoryValue> = {}
  if (!target) return out
  const sh = b.shared(arrived, target)
  if (!sh) return out
  const notes = (sh.value as { notes: string[] }).notes
  if (notes.length === 0) return out
  out.shared = sh
  out.sharedCount = b.count(notes.length, 'notes')
  if (notes.length >= 2) out.nearMiss = b.word('', true)
  const all = p.sections.flatMap((x) => x.chords)
  const arr = all.find((x) => x.index > c.index && x.symbol === arrived)
  const after = arr ? all.find((x) => x.index > arr.index && x.symbol !== arrived) : undefined
  if (after) {
    // Phase 85b, item 2: only a chord from outside the key that flattens a kept note — Creep's Cm lowers
    // the E that C kept; a diatonic chord after the near-miss is not a second turn.
    const mv = after && arr ? arr.moves.find((m) => m.semitones < 0 && notes.some((n) => pc(n) === pc(m.from)) && after.tones.some((t) => pc(t) === pc(m.to)) && after.outsideHome.some((o) => pc(o) === pc(m.to))) : undefined
    if (mv) Object.assign(out, { afterNext: b.chord(after.symbol), lowered: b.note(mv.from), loweredTo: b.note(mv.to) })
  }
  return out
}

const base = (c: PayloadChord) => /^([b#]?)([ivIV]+)/.exec(c.numeral)?.[0] ?? ''
const phraseEnd = (c: PayloadChord) => c.edges.lineEnd || c.edges.sectionEnd
const MAJOR_TYPE = new Set(['ionian', 'lydian', 'mixolydian'])

/**
 * Review D: a detected move is written only when its predicate holds on the
 * payload; otherwise it gets no sentence (the /learn link stays the engine's).
 */
export function movePredicate(p: Payload, s: PayloadSection, c: PayloadChord, move: string): { ok: boolean; flags?: Record<string, boolean> } {
  const all = p.sections.flatMap((x) => x.chords)
  const prev = all.find((x) => x.index === c.index - 1)
  const next = all.find((x) => x.index === c.index + 1)
  const tonic = pc(p.keyDetail.tonic)!
  const rp = rootPc(c.symbol)
  const q = readChord(c.symbol)
  const minorTriad = q.kind === 'chord' && q.family.id === 'm'
  const majorTriad = q.kind === 'chord' && (q.family.id === '' || q.family.id === '7')
  switch (move) {
    case 'amen-ending':
      return { ok: isTonicChord(p, c) && !!prev && prev.degree === 4 && phraseEnd(c) }
    case 'borrowed-iv':
      return { ok: MAJOR_TYPE.has(p.keyDetail.mode) && minorTriad && rp === (tonic + 5) % 12 && !c.isDiatonic }
    case 'deceptive-cadence':
      return { ok: !!prev && prev.degree === 5 && c.degree === 6 && phraseEnd(c) }
    case 'flat-seven':
      return { ok: majorTriad && rp === (tonic + 10) % 12 && c.outsideHome.length > 0 }
    case 'four-chord-loop': {
      const syms = s.chords.map((x) => x.symbol)
      const start = c.nth - 1
      const unit = syms.slice(start, start + 4)
      if (unit.length < 4 || new Set(unit).size < 4) return { ok: false }
      let k = 0
      while (unit.every((x, i) => syms[start + 4 * k + i] === x)) k++
      const allDiatonic = s.chords.slice(start, start + 4).every((x) => x.outsideHome.length === 0)
      return { ok: k >= 2 && (4 * k) / syms.length >= 0.8, flags: { allDiatonic } }
    }
    case 'key-lift': {
      const t = transposedFrom(p, s)
      return { ok: !!t && signed(t.from, t.to) > 0 && c.nth === 1 }
    }
    case 'relative-minor': {
      if (!MAJOR_TYPE.has(p.keyDetail.mode) || c.degree !== 6) return { ok: false }
      const vi = s.chords.filter((x) => x.symbol === c.symbol)
      return { ok: vi.length * 10 >= s.chords.length * 4 || vi.filter(phraseEnd).length >= 2 }
    }
    case 'secondary-dominant':
      return { ok: c.relationship === 'secondary-dominant' && !!c.target }
    case 'three-chords': {
      const set = new Set(s.chords.map((x) => base(x).toUpperCase()))
      return { ok: s.chords.every((x) => x.outsideHome.length === 0) && [...set].every((x) => ['I', 'IV', 'V'].includes(x)) }
    }
    case 'two-five-one':
      return { ok: base(c).toLowerCase() === 'ii' && !!next && base(next).toUpperCase() === 'V' && !!all.find((x) => x.index === c.index + 2 && x.degree === 1) }
    default:
      return { ok: false }
  }
}

function moveSlot(p: Payload, s: PayloadSection, c: PayloadChord, move: string, b: Binder, group: PayloadSection[]): Slot {
  // The loop the move names: the section's chords from this one, up to the first repeat.
  const loop: string[] = []
  for (const x of s.chords.slice(c.nth - 1)) {
    if (loop.length && x.symbol === loop[0]) break
    if (loop[loop.length - 1] === x.symbol) continue
    loop.push(x.symbol)
    if (loop.length >= 6) break
  }
  const bindings: Record<string, TheoryValue> = { chord: b.chord(c.symbol), numeral: b.numeral(c.numeral), position: b.position(c, s, occurrencesOf(p, s)), section: b.section(s.name), loop: b.chords(loop), loopCount: b.count(loop.length, 'chords'), chordList: b.chords([...new Set(group.flatMap((g) => g.chords.map((x) => x.symbol)))]) }
  const plays = group.reduce((n, g) => n + g.chords.length, 0)
  bindings.plays = b.count(Math.round(plays / Math.max(1, loop.length)), 'times')
  const pred = movePredicate(p, s, c, move)
  if (pred.flags?.allDiatonic) bindings.allDiatonic = b.word('', true)
  const tc = c.target ? targetChord(p, c.target) : null
  if (tc) bindings.targetChord = b.chord(tc)
  // Phase 85b: the chords a move names, so its sentence is about this song's chords.
  const all = p.sections.flatMap((x) => x.chords)
  const prev = all.find((x) => x.index === c.index - 1)
  if (prev) Object.assign(bindings, { prev: b.chord(prev.symbol), prevNumeral: b.numeral(prev.numeral) })
  if (move === 'two-five-one') {
    const run = [c, all.find((x) => x.index === c.index + 1), all.find((x) => x.index === c.index + 2)]
    if (run.every((x) => x)) bindings.run = b.chords(run.map((x) => x!.symbol))
  }
  return { kind: 'what', tier: 'required', variant: `move:${move}`, fact: fact('move', s.index, 'derived', { chord: c.index }), bindings, certainty: 'derived' }
}

function pathSlot(p: Payload, i: number, b: Binder, w: Words): Slot {
  const path = p.paths[i]
  const steps = path.steps.map((st) => ({ note: st.note, chord: st.symbol, step: st.step }))
  const ups = steps.filter((x) => x.step > 0)
  const downs = steps.filter((x) => x.step < 0)
  const semis = steps.slice(1).every((x) => Math.abs(x.step) === 1)
  const bindings: Record<string, TheoryValue> = {
    path: { kind: 'path', value: { steps, closed: path.closed }, text: '' },
    span: b.count(path.span, 'chords'),
    first: b.note(path.steps[0].note),
    startNote: b.note(path.steps[0].note),
    firstChord: b.chord(path.steps[0].symbol),
  }
  // "two semitones up, then two down" — only when every step is a semitone; mixed steps would mislead.
  if (semis && ups.length && downs.length) bindings.riseFall = { kind: 'word', value: { ups: ups.length, downs: downs.length, semis }, text: w.riseFall(ups.length, downs.length, semis) }
  // Review A8: the enharmonic fact of this path only — each spelling moving the way it leans.
  if (path.respellings.length) {
    const r = path.respellings[0]
    const at = (sp: string) => steps.findIndex((x) => x.note === sp)
    const sharp = r.spellings.find((x) => x.includes('#'))
    const flat = r.spellings.find((x) => x.includes('b'))
    if (sharp && flat) {
      const si = at(sharp)
      const fi = at(flat)
      const up = steps[si + 1]
      const down = steps[fi + 1]
      bindings.spellings = b.notes(r.spellings)
      bindings.sharp = b.note(sharp)
      bindings.flat = b.note(flat)
      if (up && up.step > 0 && down && down.step < 0) {
        bindings.enharmonicPair = b.word('', true)
        bindings.sharpTo = b.note(up.note)
        bindings.flatTo = b.note(down.note)
      }
    }
  }
  return { kind: 'path', tier: 'editorial', variant: path.closed ? 'closed' : 'open', fact: fact('path', path.sectionIndex, 'derived', { item: i }), bindings, certainty: 'derived' }
}

function motionSlot(p: Payload, s: PayloadSection, c: PayloadChord, next: PayloadChord, b: Binder): Slot | null {
  const mv = outsideMoves(c)
  // Review C: no root-to-root motion — the sentence about the chord already names both chords.
  const notRoots = (x: { from: string; to: string }) => !(rootPc(c.symbol) === pc(x.from) && rootPc(next.symbol) === pc(x.to))
  const m = mv.find(notRoots) ?? c.moves.find((x) => x.semitones !== 0 && notRoots(x))
  if (!m) return null
  const bindings: Record<string, TheoryValue> = { chord: b.chord(c.symbol), next: b.chord(next.symbol), from: b.noteIn(m.from, c.symbol), to: b.noteIn(m.to, next.symbol), interval: b.interval(m.from, m.to), direction: b.direction(m.from, m.to) }
  // "the F of F" says nothing: frames that name the tone as the chord's need it not to be the root.
  if (rootPc(c.symbol) !== pc(m.from)) bindings.fromNotRoot = b.word('', true)
  // A semitone onto the home chord: the fact behind "and the loop is home again".
  if (Math.abs(m.semitones) === 1 && isTonicChord(p, next)) bindings.homeStep = b.word('', true)
  // Review A1: voice-leading is traced through chord tones, so a move is derived, not observed.
  return { kind: 'motion', tier: 'editorial', variant: m.semitones > 0 ? 'up' : 'down', fact: fact('chord', s.index, 'derived', { chord: c.index }), bindings, certainty: 'derived' }
}

function cadenceSlot(p: Payload, s: PayloadSection, c: PayloadChord, prev: PayloadChord, b: Binder): Slot {
  return {
    kind: 'position',
    tier: 'editorial',
    variant: `cadence:${c.cadence}`,
    fact: fact('cadence', s.index, 'derived', { chord: c.index }),
    bindings: { chord: b.chord(c.symbol), prev: b.chord(prev.symbol), prevNumeral: b.numeral(prev.numeral), numeral: b.numeral(c.numeral), position: b.position(c, s, occurrencesOf(p, s)), section: b.section(s.name), cadence: b.word(c.cadence ?? '', c.cadence) },
    certainty: 'derived',
  }
}

function opinionFor(p: Payload, group: PayloadSection[], b: Binder, planKind: string): Slot | null {
  const s0 = group[0]
  const all = group.flatMap((s) => s.chords.map((c) => ({ s, c })))
  const at = (key: OpinionKey, s: PayloadSection, c: PayloadChord | null, bindings: Record<string, TheoryValue>): Slot => ({
    kind: 'opinion', tier: 'editorial', variant: key, fact: fact('opinion', s.index, 'interpretation', { key, ...(c ? { chord: c.index } : {}) }), bindings, certainty: 'interpretation',
  })
  /*
    chromatic-slide (owner, 2026-10-03): three chords whose roots fall a
    half step at a time into the home chord — Toxic's D, D♭, Cm. Said before
    anything else, because it is how the section gets home.
  */
  for (let i = 0; i + 2 < all.length; i++) {
    const [x, y, z] = [all[i], all[i + 1], all[i + 2]]
    if (x.s !== y.s || y.s !== z.s) continue
    const [rx, ry, rz] = [rootPc(x.c.symbol), rootPc(y.c.symbol), rootPc(z.c.symbol)]
    if (rx === null || ry === null || rz === null || !isTonicChord(p, z.c)) continue
    if ((rx - ry + 12) % 12 === 1 && (ry - rz + 12) % 12 === 1 && rootTone(x.c) && rootTone(y.c))
      return at('chromatic-slide', x.s, x.c, { chord: b.chord(x.c.symbol), next: b.chord(y.c.symbol), afterNext: b.chord(z.c.symbol), interval: b.interval(rootTone(x.c)!, rootTone(y.c)!) })
  }
  // unresolved-dominant: a chord read as pointing somewhere that goes elsewhere.
  for (const { s, c } of all) {
    const r = p.readings.find((x) => x.index === c.index && x.leaning && !x.leaning.targetFollows)
    if (r?.leaning?.next && inHome(p, c)) {
      const tc = targetChord(p, r.leaning.target)
      if (tc) return at('unresolved-dominant', s, c, { chord: b.chord(c.symbol), next: b.chord(r.leaning.next), targetChord: b.chord(tc), ...intuitionsOfArrival(p, c, r.leaning.next, tc, b) })
    }
    if (c.relationship === 'secondary-dominant' && c.target && inHome(p, c)) {
      const tc = targetChord(p, c.target)
      const nx = nextDifferent(p, c)
      // Only when the target never follows, anywhere in the section: once is an answer.
      const ever = all.some(({ c: x }) => x.symbol === c.symbol && rootPc(nextDifferent(p, x)?.symbol ?? '') === rootPc(tc ?? ''))
      if (tc && nx && !ever && rootPc(nx.symbol) !== rootPc(tc)) return at('unresolved-dominant', s, c, { chord: b.chord(c.symbol), next: b.chord(nx.symbol), targetChord: b.chord(tc), ...intuitionsOfArrival(p, c, nx.symbol, tc, b) })
    }
  }
  // whole-tone-slide: two outside chords in a row whose roots are a whole tone apart.
  for (let i = 0; i + 1 < all.length; i++) {
    const a = all[i].c
    const z = all[i + 1].c
    if (!a.outsideHome.length || !z.outsideHome.length || all[i].s !== all[i + 1].s || !rootTone(a) || !rootTone(z)) continue
    // A lifted section's chords are all outside because of the lift (phase 85b): the slide is the original's.
    if (transposedFrom(p, all[i].s)) continue
    if (shortest(rootTone(a)!, rootTone(z)!) === 2) return at('whole-tone-slide', all[i].s, a, { chord: b.chord(a.symbol), next: b.chord(z.symbol), interval: b.interval(rootTone(a)!, rootTone(z)!), direction: b.direction(rootTone(a)!, rootTone(z)!) })
  }
  // chorus-avoids-tonic.
  if (/chorus|refr/i.test(s0.name) && !all.some(({ c }) => c.degree === 1 && c.isDiatonic)) {
    return at('chorus-avoids-tonic', s0, null, { section: b.section(s0.name), tonic: b.note(p.keyDetail.tonic) })
  }
  // borrowed-at-phrase-end: held (review C) until the engine defines a phrase end — a chart row is not a phrase.
  // path-carries-section: one line through at least half the section's chords, four at least (review C, from open.path.01).
  const lead = p.paths.find((x) => x.sectionIndex === s0.index && (x.outside || x.respellings.length))
  if (planKind === 'P2' || lead) {
    if (lead && lead.span >= 4 && lead.span * 2 >= s0.chords.length) {
      const distinct = new Set(s0.chords.map((c) => c.symbol)).size
      return at('path-carries-section', s0, null, { distinctCount: b.count(distinct, 'chords'), section: b.section(s0.name) })
    }
  }
  // all-diatonic-loop.
  if (planKind === 'P0') {
    const syms = s0.chords.map((c) => c.symbol).filter((x, i, all) => i === 0 || x !== all[i - 1])
    for (const len of [2, 3, 4]) {
      if (syms.length >= len * 2 && syms.every((x, i) => x === syms[i % len]))
        return at('all-diatonic-loop', s0, null, { loop: b.chords(syms.slice(0, len)), section: b.section(s0.name), loopCount: b.count(len, 'chords') })
    }
  }
  return null
}

/** A section's chords with consecutive repeats dropped, cut to one loop when it goes round. */
export function loopSymbols(symbols: string[]): string[] {
  const s = symbols.filter((x, i) => i === 0 || x !== symbols[i - 1])
  for (let len = 1; len <= s.length / 2; len++) if (s.length % len === 0 && s.every((x, i) => x === s[i % len])) return s.slice(0, len)
  return s.length > 6 ? s.slice(0, 6) : s
}

/**
 * The slot for one chord's drawer sentence: its section's own what or reading
 * slot when it has one, else one built the same way — an outside chord in a
 * repeated section gets the same sentence its first appearance would.
 */
export function chordSlot(p: Payload, words: Words, section: string, symbol: string, plans: SectionPlan[]): Slot | null {
  const b = new Binder(words)
  const plan = plans.find((x) => x.name === section)
  const all = p.sections.flatMap((s) => s.chords)
  const own = plan?.slots.find((s) => (s.kind === 'what' || s.kind === 'reading') && s.fact.chord !== undefined && all.find((c) => c.index === s.fact.chord)?.symbol === symbol && !s.variant.startsWith('move:'))
  if (own) return { ...own, rollup: false }
  const sec = p.sections.find((s) => s.section === section && s.chords.some((c) => c.symbol === symbol))
  const chord = sec?.chords.find((c) => c.symbol === symbol)
  if (!sec || !chord) return null
  if (chord.outsideHome.length) return { ...whatSlot(p, sec, chord, b, all.find((c) => c.index === chord.index + 1)), tier: 'required' }
  return {
    kind: 'diatonic',
    tier: 'required',
    variant: 'chord',
    fact: fact('chord', sec.index, 'derived', { chord: chord.index }),
    bindings: { chord: b.chord(symbol), numeral: b.numeral(chord.numeral), key: b.key(p.keyDetail.tonic, p.keyDetail.mode), position: b.position(chord, sec, occurrencesOf(p, sec)), ...roleOf(chord, b) },
    certainty: 'derived',
  }
}

/** What an in-key chord does in the key, from the engine's harmonic function (owner, 2026-10-03: say what it does). */
function roleOf(c: PayloadChord, b: Binder): Record<string, TheoryValue> {
  const role = b.role(c.function, c.degree ?? 0)
  return role ? { role: b.word(role, c.function) } : {}
}

/**
 * The chords a repeat lists: the loop when the section goes round one, else
 * each chord once, in playing order — a count and its list always agree
 * (phase 85b, item 1).
 */
export function repeatList(symbols: string[]): string[] {
  const s = symbols.filter((x, i) => i === 0 || x !== symbols[i - 1])
  for (let len = 1; len <= s.length / 2; len++) if (s.length % len === 0 && s.every((x, i) => x === s[i % len])) return s.slice(0, len)
  return [...new Set(s)]
}

const MAJOR_TONIC = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const MINOR_TONIC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/**
 * A lifted chord spelled as the key it lands in is spelled (phase 85b,
 * item 4): Love on Top's C# A#m D#m G# a semitone above C major is Db Bbm
 * Ebm Ab. The chart's own symbols stay everywhere else.
 */
export function spellInKey(symbol: string, tonicPc: number, mode: string): string {
  const r = rootPc(symbol)
  if (r === null) return symbol
  const tonic = (MAJOR_TYPE.has(mode) ? MAJOR_TONIC : MINOR_TONIC)[tonicPc]
  const flats = /b/.test(tonic) || tonic === 'F' || (!MAJOR_TYPE.has(mode) && ['C', 'D', 'G'].includes(tonic))
  const name = scaleNotes(tonic, mode)?.find((n) => pc(n) === r) ?? (flats ? FLAT_NAMES : SHARP_NAMES)[r]
  return `${name}${suffixOf(symbol)}`
}

/** Suffix after the root, for comparing a chord with its transposition. */
function suffixOf(symbol: string): string {
  return symbol.replace(/^[A-G](?:##|bb|#|b)?/, '')
}

/**
 * An earlier section whose opening chords this one plays moved by a fixed
 * distance — a key lift, said as motion, never as a new key.
 */
export function transposedFrom(p: Payload, s: PayloadSection): { source: PayloadSection; from: string; to: string } | null {
  const n = Math.min(4, s.chords.length)
  if (n < 2) return null
  for (const e of p.sections) {
    if (e.index >= s.index || e.chords.length < n) continue
    const a = rootTone(e.chords[0])
    const z = rootTone(s.chords[0])
    if (!a || !z) continue
    const k = signed(a, z)
    if (k === 0) continue
    const ok = s.chords.slice(0, n).every((c, i) => {
      const x = e.chords[i]
      const rx = rootPc(x.symbol)
      const rc = rootPc(c.symbol)
      return rx !== null && rc !== null && suffixOf(x.symbol) === suffixOf(c.symbol) && (((rc - rx - k) % 12) + 12) % 12 === 0
    })
    if (ok) return { source: e, from: a, to: z }
  }
  return null
}

/** The plan and ledger for every section name, in playing order. */
export function planSong(p: Payload, ctx: PlanContext): SectionPlan[] {
  const b = new Binder(ctx.words)
  const w = ctx.weights ?? WEIGHTS
  const allChords = p.sections.flatMap((s) => s.chords)
  const byIndex = (i: number) => allChords.find((c) => c.index === i)
  const out: SectionPlan[] = []
  for (const group of groups(p)) {
    const s0 = group[0]
    const name = s0.section
    // First occurrence of each outside chord, in playing order.
    const firstOutside = group.flatMap((s) => s.chords.filter((c) => c.outsideHome.length > 0).map((c) => ({ s, c }))).filter((x, i, all) => all.findIndex((y) => y.c.symbol === x.c.symbol) === i)
    const moves = [...new Set(group.flatMap((s) => s.moves))]
    const repeatSource = s0.repeatOf !== null ? p.sections.find((x) => x.index === s0.repeatOf) : undefined
    const isRepeat = !!repeatSource && repeatSource.section !== name && group.every((s) => s.repeatOf !== null)
    const slots: Slot[] = []

    const loopBinding = (s: PayloadSection) => b.chords(repeatList(s.chords.map((c) => c.symbol)))
    const inside = firstOutside.length === 0 && moves.length === 0
    if (isRepeat && !inside) {
      slots.push({ kind: 'repeat', tier: 'required', variant: 'same', fact: fact('repeat', s0.index, 'observed', { item: repeatSource!.index }), bindings: { section: b.section(s0.name), source: b.section(repeatSource!.name), count: b.count(s0.chords.length, 'chords'), loop: loopBinding(s0) }, certainty: 'observed' })
      out.push({ section: s0.index, name, written: s0.name, occurrence: s0.occurrence, plan: 'P4', lead: null, supporters: [], slots })
      continue
    }
    if (inside) {
      // All in the key: one clause, and when it plays another section's chords again, it says which.
      const distinctInside = new Set(group.flatMap((s) => s.chords.map((c) => c.symbol))).size
      const bindings: Record<string, TheoryValue> = { section: b.section(s0.name), key: b.key(p.keyDetail.tonic, p.keyDetail.mode), count: b.count(distinctInside, 'chords'), distinctCount: b.count(distinctInside, 'chords') }
      // "every one" needs more than one.
      if (distinctInside >= 2) bindings.several = b.word('', true)
      // Phase 85b, item 12: the one diatonic sentence names the chords.
      bindings.chordList = b.chords([...new Set(group.flatMap((s) => s.chords.map((c) => c.symbol)))])
      if (repeatSource) Object.assign(bindings, { source: b.section(repeatSource.name), loop: loopBinding(s0) })
      slots.push({ kind: 'diatonic', tier: 'required', variant: repeatSource && repeatSource.section !== name ? 'repeat' : 'section', fact: fact('section', s0.index, 'derived'), bindings, certainty: 'derived' })
      const op = opinionFor(p, group, b, 'P0')
      if (op) slots.push(op)
      out.push({ section: s0.index, name, written: s0.name, occurrence: s0.occurrence, plan: 'P0', lead: null, supporters: [], slots })
      continue
    }

    const { lead, supporters } = rank(p, group, w)
    const plan = !lead ? 'P1' : lead.type === 'path' ? 'P2' : lead.type === 'cadence' ? 'P3' : 'P1'
    const leadSlot = (c: Candidate | null): Slot | null => {
      if (!c) return null
      if (c.type === 'path') return pathSlot(p, c.at, b, ctx.words)
      const ch = byIndex(c.at)
      if (!ch) return null
      const sec = group.find((s) => s.chords.includes(ch))!
      if (c.type === 'cadence') {
        const prev = byIndex(c.at - 1)
        return prev ? cadenceSlot(p, sec, ch, prev, b) : null
      }
      const nx = byIndex(c.at + 1)
      return nx && ch.outsideHome.length ? motionSlot(p, sec, ch, nx, b) : null
    }
    const ls = leadSlot(lead)
    const leadAt = slots.length
    // A later occurrence that plays an earlier section's chords moved up or down: said as motion,
    // naming the chords it moves and the chords it lands on (phase 85b, items 4–5).
    const lifted = new Set<number>()
    for (const s of group) {
      const t = transposedFrom(p, s)
      if (!t) continue
      lifted.add(s.index)
      const dirWord = signed(t.from, t.to) > 0 ? 'up' : 'down'
      const k = (((pc(t.to)! - pc(t.from)!) % 12) + 12) % 12
      const landsIn = (pc(p.keyDetail.tonic)! + k) % 12
      const moved = [...new Set(s.chords.map((c) => c.symbol))]
      const sourceSyms = t.source.chords.map((c) => c.symbol)
      const back = moved.map((x) => sourceSyms.find((y) => suffixOf(y) === suffixOf(x) && rootPc(y) === (((rootPc(x) ?? 0) - k) % 12 + 12) % 12) ?? null)
      const bindings: Record<string, TheoryValue> = { section: b.sectionAt(s, occurrencesOf(p, s)), source: b.sectionAt(t.source, occurrencesOf(p, t.source)), interval: b.interval(t.from, t.to), direction: b.direction(t.from, t.to) }
      if (back.every((x): x is string => !!x)) {
        bindings.sourceChords = b.chords(back)
        bindings.lifted = b.chords(moved.map((x) => spellInKey(x, landsIn, p.keyDetail.mode)))
        if (s.chords.every((c) => c.outsideHome.length > 0)) bindings.liftOutside = b.word('', true)
      }
      slots.push({ kind: 'repeat', tier: 'editorial', variant: `transposed-${dirWord}`, fact: fact('repeat', s.index, 'observed', { item: t.source.index }), bindings, certainty: 'observed' })
    }
    // Required: every outside chord and every detected move, in playing order.
    const required: { at: number; slot: Slot }[] = []
    for (const { s, c } of firstOutside) {
      const slot = whatSlot(p, s, c, b, byIndex(c.index + 1))
      // Chords that only appear in a lifted repeat are the lift: its sentence names them.
      const lift = slots.find((x) => x.kind === 'repeat' && x.fact.section === s.index)
      if (lifted.has(s.index) && slot.kind === 'what' && lift?.bindings.lifted) slot.coveredBy = 'lift'
      else if (lifted.has(s.index) && slot.kind === 'what') slot.rollup = true
      required.push({ at: c.index, slot })
    }
    for (const m of moves) {
      const hit = group.flatMap((s) => s.chords.map((c) => ({ s, c }))).find(({ c }) => c.concept === m)
      if (hit && !required.some((r) => r.at === hit.c.index && r.slot.kind !== 'what')) {
        // A move on a chord already covered as an outside chord is covered by it.
        if (required.some((r) => r.at === hit.c.index)) continue
        // Review D: no sentence for a move whose predicate does not hold here.
        if (!movePredicate(p, hit.s, hit.c, m).ok) continue
        required.push({ at: hit.c.index, slot: moveSlot(p, hit.s, hit.c, m, b, group) })
      }
    }
    required.sort((a, z) => a.at - z.at)
    // A detected move whose predicate failed leaves a section with nothing required to say:
    // it still gets its paragraph, naming its chords, all from the key (review D).
    if (required.length === 0 && firstOutside.length === 0) {
      const names = [...new Set(group.flatMap((g) => g.chords.map((c) => c.symbol)))]
      required.push({ at: s0.chords[0]?.index ?? 0, slot: { kind: 'diatonic', tier: 'required', variant: 'named', fact: fact('section', s0.index, 'derived'), bindings: { section: b.section(s0.name), chordList: b.chords(names), distinctCount: b.count(names.length, 'chords') }, certainty: 'derived' } })
    }
    // Phase 85b, items 11 and 14: no chord-count opener. A section opens with what its outside chords
    // bring only for chords that have no sentence of their own beyond "brings in X" — and then that
    // sentence is not said again.
    const plainOutside = required.filter((r) => r.slot.kind === 'what' && r.slot.variant === 'outside-key' && !r.slot.coveredBy && !r.slot.rollup)
    const items = plainOutside.map((r) => allChords.find((c) => c.index === r.at)!).map((c) => ({ chord: c.symbol, notes: chordTones(c.symbol)!, outside: c.outsideHome }))
    if (items.length >= 1 && items.length <= 3 && items.every((x) => x.notes)) {
      for (const r of plainOutside) r.slot.coveredBy = 'open'
      slots.splice(0, 0, { kind: 'open', tier: 'editorial', variant: 'count', fact: fact('section', s0.index, 'observed'), bindings: { section: b.section(s0.name), outsideDetail: { kind: 'outsideDetail', value: items, text: ctx.words.outsideDetail(items) } }, certainty: 'observed' })
    }
    const leadAt2 = slots[0]?.kind === 'open' ? leadAt + 1 : leadAt
    if (ls && !(ls.kind === 'position' && required.some((r) => r.at === ls.fact.chord && /amen-ending|deceptive-cadence/.test(r.slot.variant)))) slots.splice(leadAt2, 0, ls)
    slots.push(...required.map((r) => r.slot))
    const saysCadence = (x: Slot) => x.kind === 'position' && required.some((r) => r.at === x.fact.chord && /amen-ending|deceptive-cadence/.test(r.slot.variant))
    for (const sup of supporters) {
      const ss = leadSlot(sup)
      if (ss && saysCadence(ss)) continue
      if (ss && !slots.some((x) => x.kind === ss.kind && x.fact.chord === ss.fact.chord && x.fact.item === ss.fact.item)) slots.push(ss)
    }
    const op = opinionFor(p, group, b, plan)
    if (op) slots.push(op)
    out.push({ section: s0.index, name, written: s0.name, occurrence: s0.occurrence, plan, lead, supporters, slots })
  }
  return out
}
