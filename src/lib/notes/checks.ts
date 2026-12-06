/**
 * E: the deterministic checks, all run before any model judgement.
 *
 *   E1  validate() — coverage, order, two facts, stock phrases, lyrics, no definitions (liner/validate.ts)
 *   E2  ledger     — every sentence → slot → payload fact; every required slot rendered
 *   E3  contract   — each entry's `requires` bound; its certainty no higher than the fact's
 *   E4  arithmetic — every note name, interval word, chord-tone claim and count re-derived with theory/
 *   E5  voicing    — no top note, bass line or melody without voicing data
 *   E6  specificity — each paragraph has a chord and a position, and a note movement when it leads with one
 *   E7  proofread   — the owner's phase 85b proofread, as rules (`proofread()`)
 *
 * `textArithmetic` also reads prose nobody built from a ledger — the §7
 * reference paragraph, the model-written Toxic notes — so the same rules
 * grade every writer.
 */

import type { Payload, PayloadChord } from '../../../liner/payload.ts'
import { validate } from '../../../liner/validate.ts'
import { chordTones, inChord, parseNote, pc, readChord, scaleNotes, scalePcs, shortest, signed } from '../theory/index.ts'
import { countWord, directionWord, sizeWords } from '../theory/words.en.ts'
import { pretty } from '../theory/pitch.ts'
import { GLOSSED_AFTER, NUMERAL_RUN, oddSpelling, RUN_GLOSS, RUN_MEMBERS, runMembers } from './realise/en.ts'
import { wordsFor } from './realise/index.ts'
import { chordName } from '../i18n/notes.ts'
import type { Locale } from '../i18n/locale.ts'
import { contractOk } from './select.ts'
import type { Words } from './words.ts'
import type { Notes, Pools, Sentence, Slot, TheoryValue } from './types.ts'

export type Layer = 'analysis' | 'selection' | 'expression' | 'unsupported'

export interface Failure {
  check: 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6' | 'E7'
  layer: Layer
  where: string
  detail: string
}

const NOTE = String.raw`[A-G](?:♯♯|♭♭|##|bb|♯|♭|#|b)?(?![A-Za-z0-9#♯♭])`
const norm = (n: string) => n.replace(/♯/g, '#').replace(/♭/g, 'b')
/** A chord symbol in prose, taken whole: `F#` is never read as `F`. */
const CHORD = String.raw`[A-G](?:#|b)?[A-Za-z0-9#/+°ø]*(?![A-Za-z0-9#♯♭/])`
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
const allChords = (p: Payload) => p.sections.flatMap((s) => s.chords)

// ------------------------------------------------------------------ E4 ---

/** One value, re-derived: does what the sentence inserted match what theory computes? */
function recheck(v: TheoryValue, slot: Slot | undefined, p: Payload, w?: Words): string | null {
  // Another language: the words are that realiser's, so a value is checked against what it would print for the theory's answer.
  if (w && w.lang !== 'en') {
    const local = recheckIn(v, w)
    if (local !== undefined) return local
  }
  switch (v.kind) {
    case 'interval': {
      const { from, to, semitones } = v.value as { from: string; to: string; semitones: number }
      if (signed(from, to) !== semitones) return `${from}→${to} is ${signed(from, to)} semitones, the value says ${semitones}`
      if (!same(v.text, sizeWords(shortest(from, to)))) return `${from}→${to} is "${sizeWords(shortest(from, to))}", the text says "${v.text}"`
      return null
    }
    case 'direction': {
      const { from, to, side } = v.value as { from: string; to: string; side?: boolean }
      if (side) return same(v.text, signed(from, to) > 0 ? 'below' : 'above') ? null : `${from} sits ${signed(from, to) > 0 ? 'below' : 'above'} ${to}, the text says "${v.text}"`
      return same(v.text, directionWord(signed(from, to))) ? null : `${from}→${to} goes ${directionWord(signed(from, to))}, the text says "${v.text}"`
    }
    case 'note': {
      if (typeof v.value === 'object' && v.value) {
        const { note, chord } = v.value as { note: string; chord: string }
        return inChord(note, chord) === false ? `${note} is not a tone of ${chord}` : null
      }
      return parseNote(v.value as string) ? null : `"${v.value}" is not a note`
    }
    case 'notes': {
      const ns = v.value as string[]
      const chord = slot?.fact.chord !== undefined ? allChords(p).find((c) => c.index === slot.fact.chord) : undefined
      if (!chord || !slot) return null
      const outsideKey = slot.bindings.outsideNotes === v
      if (outsideKey) {
        const home = scalePcs(p.keyDetail.tonic, p.keyDetail.mode)!
        for (const n of ns) {
          if (!chord.tones.some((t) => pc(t) === pc(n))) return `${n} is not a tone of ${chord.symbol}`
          if (home.has(pc(n)!)) return `${n} is inside ${p.keyDetail.tonic} ${p.keyDetail.mode}, the text calls it outside`
        }
      }
      return null
    }
    case 'tones': {
      const { chord, notes } = v.value as { chord: string; notes: string[] }
      const t = chordTones(chord)
      return t && t.join(' ') === notes.join(' ') ? null : `${chord}'s notes are ${t?.join(' ') ?? 'unknown'}, the text lists ${notes.join(' ')}`
    }
    case 'scale': {
      const { name, notes } = v.value as { name: string; notes: string[] }
      const [tonic, ...mode] = name.split(/\s+/)
      const t = scaleNotes(tonic, mode.join(' '))
      return t && t.join(' ') === notes.join(' ') ? null : `${name} is ${t?.join(' ') ?? 'unknown'}, the text lists ${notes.join(' ')}`
    }
    case 'shared': {
      const { chord, target, notes } = v.value as { chord: string; target: string; notes: string[] }
      const a = chordTones(chord)
      const z = chordTones(target)
      const want = z && a ? z.filter((n) => a.some((m) => pc(m) === pc(n))) : null
      return want && want.join(' ') === notes.join(' ') ? null : `${chord} and ${target} share ${want?.join(' ') ?? 'unknown'}, the text says ${notes.join(' ')}`
    }
    case 'outsideDetail': {
      const items = v.value as { chord: string; notes: string[]; outside: string[] }[]
      const home = p ? scalePcs(p.keyDetail.tonic, p.keyDetail.mode) : null
      for (const x of items) {
        const t = chordTones(x.chord)
        if (!t || t.join(' ') !== x.notes.join(' ')) return `${x.chord}'s notes are ${t?.join(' ')}, the text lists ${x.notes.join(' ')}`
        for (const o of x.outside) {
          if (!t.some((n) => pc(n) === pc(o))) return `${o} is not a tone of ${x.chord}`
          if (home?.has(pc(o)!)) return `${o} is inside the key, the text calls it outside`
        }
      }
      return null
    }
    case 'word': {
      const r = v.value as { ups?: number; downs?: number; semis?: boolean } | null
      if (r && typeof r === 'object' && typeof r.ups === 'number') {
        const text = r.semis ? `${countWord(r.ups)} half-step${r.ups === 1 ? '' : 's'} up, then ${countWord(r.downs!)} back down` : `up ${countWord(r.ups)} step${r.ups === 1 ? '' : 's'}, then down ${countWord(r.downs!)}`
        return same(v.text, text) ? null : `rise and fall is "${text}", the text says "${v.text}"`
      }
      return null
    }
    case 'count': {
      const { n } = v.value as { n: number }
      return same(v.text, countWord(n)) ? null : `count ${n} is "${countWord(n)}", the text says "${v.text}"`
    }
    default:
      return null
  }
}

/** The word-bearing kinds, in a language other than English; undefined leaves a kind to the shared check. */
function recheckIn(v: TheoryValue, w: Words): string | null | undefined {
  switch (v.kind) {
    case 'interval': {
      const { from, to, semitones } = v.value as { from: string; to: string; semitones: number }
      if (signed(from, to) !== semitones) return `${from}→${to} is ${signed(from, to)} semitones, the value says ${semitones}`
      const want = w.interval(shortest(from, to))
      return same(v.text, want) ? null : `${from}→${to} is "${want}", the text says "${v.text}"`
    }
    case 'direction': {
      const { from, to, side } = v.value as { from: string; to: string; side?: boolean }
      const want = side ? w.side(signed(from, to)) : w.direction(signed(from, to))
      return same(v.text, want) ? null : `${from}→${to}: "${want}", the text says "${v.text}"`
    }
    case 'count': {
      const { n } = v.value as { n: number }
      return same(v.text, w.count(n)) ? null : `count ${n} is "${w.count(n)}", the text says "${v.text}"`
    }
    case 'word': {
      const r = v.value as { ups?: number; downs?: number; semis?: boolean } | null
      if (r && typeof r === 'object' && typeof r.ups === 'number') {
        const want = w.riseFall(r.ups, r.downs!, !!r.semis)
        return same(v.text, want) ? null : `rise and fall is "${want}", the text says "${v.text}"`
      }
      return null
    }
    default:
      return undefined
  }
}

/** Every language: what a filled frame must never show — a hole, a missing value, English left in another language. */
const LEFTOVER = /[{}]|\bundefined\b|\bnull\b|\bNaN\b|[ \t\n][,.:;]|\s{2}/
const ENGLISH = /\b(?:the|and|chord|chords|key|semitone|whole tone|outside|inside)\b/i

/** Counts a slot states, recomputed from the payload. */
function recount(slot: Slot, p: Payload): string | null {
  if (slot.kind !== 'open') return null
  const group = p.sections.filter((s) => s.index === slot.fact.section || s.section === p.sections.find((x) => x.index === slot.fact.section)?.section)
  const distinct = new Set(group.flatMap((s) => s.chords.map((c) => c.symbol))).size
  const outside = new Set(group.flatMap((s) => s.chords.filter((c) => c.outsideHome.length).map((c) => c.symbol))).size
  const c = (slot.bindings.count?.value as { n: number } | undefined)?.n
  const o = (slot.bindings.outsideCount?.value as { n: number } | undefined)?.n
  if (c !== undefined && c !== distinct) return `the section has ${distinct} distinct chords, the text says ${c}`
  if (o !== undefined && o !== outside) return `the section has ${outside} chords outside the key, the text says ${o}`
  return null
}

const INTERVAL_WORDS = /\b(semitones?|half[- ]steps?|whole[- ]steps?|whole tones?|tritone(?!\s+sub)|(?:minor|major|perfect|augmented|diminished) (?:second|third|fourth|fifth|sixth|seventh))\b/gi
const NUMBER_WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi
const NOTE_NAMES = new RegExp(String.raw`(?<![A-Za-z0-9#♯♭/])(?:[B-G](?:♯♯|♭♭|♯|♭)?|A(?:♯♯|♭♭|♯|♭))(?![A-Za-z0-9#♯♭])`, 'g')

/** What is left of a sentence once every inserted value is taken out: it must carry no arithmetic of its own. */
export function literalsIn(sentence: Sentence): string[] {
  let rest = sentence.text
  const texts = sentence.inserted.map((v) => v.text).filter(Boolean).sort((a, b) => b.length - a.length)
  for (const t of texts) rest = rest.split(t).join(' ')
  // Chord symbols are written as the chart writes them (ASCII) and are not note names in prose.
  rest = rest.replace(/[A-G](?:#|b)?[A-Za-z0-9#/+°ø]*/g, (m) => (/[♯♭]/.test(m) ? m : ' '))
  const out: string[] = []
  for (const re of [INTERVAL_WORDS, NUMBER_WORDS, NOTE_NAMES]) for (const m of rest.matchAll(re)) out.push(m[0])
  return out
}

/**
 * Arithmetic in free prose: note-to-note moves with a size or a direction,
 * "X on CHORD", "the CHORD's X" / "its X", and "a semitone at a time into".
 * Returns every claim theory contradicts.
 */
export function textArithmetic(text: string, p?: Payload): string[] {
  const errs: string[] = []
  const t = text.replace(/ /g, ' ')
  const SIZE: Record<string, number> = { semitone: 1, 'half step': 1, 'half-step': 1, 'whole tone': 2, 'whole step': 2, 'whole-step': 2, tone: 2 }
  const sizeOf = (w: string) => SIZE[w.toLowerCase()] ?? (/(\w+) semitones/.exec(w) ? ['zero', 'one', 'two', 'three', 'four', 'five', 'six'].indexOf(/(\w+) semitones/.exec(w)![1]) : null)
  // "X falls/drops/rises/slides … (a semitone) … to Y" and "X (up|down) to Y" and "X → Y".
  const MOVE = new RegExp(String.raw`(?<!\bof\s)(?<!\bof\s\S{0,3})(?<![A-G][#b♯♭]?\s+and\s)\b(${NOTE})\s+(?:(?:is\s+)?(?:falls?|drops?|sinks?|slips?|slides?|steps?|moves?|goes|rises?|climbs?|lifts?|pulls?|resolves?|leans?)\s+)?(?:(up|down)\s+)?(?:(?:by\s+)?(an? semitone|an? half[- ]step|an? whole[- ](?:tone|step)|\w+ semitones)\s+)?(?:(up|down)\s+)?(?:to(?:ward)?|into|→|->)\s+(${NOTE})(?!\s+and\s+[A-G])`, 'gu')
  for (const m of t.matchAll(MOVE)) {
    const a = norm(m[1])
    const z = norm(m[5])
    if (!parseNote(a) || !parseNote(z)) continue
    const verb = m[0].toLowerCase()
    const size = m[3] ? sizeOf(m[3].replace(/^an?\s+/, '')) : null
    const d = signed(a, z)
    if (size !== null && size !== shortest(a, z)) errs.push(`${m[1]} to ${m[5]} is ${sizeWords(shortest(a, z))}, not ${m[3]}`)
    const up = /\b(up|rises?|climbs?|lifts?)\b/.test(verb)
    const down = /\b(down|falls?|drops?|sinks?|slips?)\b/.test(verb)
    if (up && d < 0) errs.push(`${m[1]} to ${m[5]} goes down, the text says up`)
    if (down && d > 0) errs.push(`${m[1]} to ${m[5]} goes up, the text says down`)
  }
  // "(a|one) semitone/whole tone above/below X": the subject is the nearest note before it in the clause.
  const REL = new RegExp(String.raw`\b(a|one) (semitone|half step|whole tone|whole step) (above|below|under|over)\s+(${NOTE})`, 'gu')
  for (const m of t.matchAll(REL)) {
    const clause = t.slice(Math.max(0, m.index! - 60), m.index).split(/[.;:]/).pop() ?? ''
    const subjects = [...clause.matchAll(new RegExp(String.raw`(?<![A-Za-z])(${NOTE})`, 'gu'))]
    const subj = subjects[subjects.length - 1]?.[1]
    if (!subj) continue
    const a = norm(subj)
    const z = norm(m[4])
    if (!parseNote(a) || !parseNote(z)) continue
    const want = /semitone|half/.test(m[2]) ? 1 : 2
    const d = signed(z, a)
    const dir = /above|over/.test(m[3]) ? 1 : -1
    if (Math.abs(d) !== want || Math.sign(d) !== dir) errs.push(`${subj} is not ${m[1]} ${m[2]} ${m[3]} ${m[4]}`)
  }
  // "X on CHORD": the note is a tone of the chord.
  const ON = new RegExp(String.raw`\b(${NOTE})\s+on\s+(${CHORD})`, 'gu')
  for (const m of t.matchAll(ON)) {
    const n = norm(m[1])
    const sym = norm(m[2]).replace(/[,.;:]$/, '')
    if (readChord(sym).kind === 'chord' && inChord(n, sym) === false) errs.push(`${m[1]} is not a tone of ${m[2]}`)
  }
  // "CHORD's X": the note is that chord's.
  const POSS = new RegExp(String.raw`\b(${CHORD})(?:'s|’s)\s+(${NOTE})`, 'gu')
  for (const m of t.matchAll(POSS)) {
    const sym = norm(m[1])
    const n = norm(m[2])
    if (readChord(sym).kind === 'chord' && parseNote(n) && inChord(n, sym) === false) errs.push(`${m[2]} is not a tone of ${m[1]}`)
  }
  // "its X": only when the sentence so far names a single chord, so the antecedent is not a guess.
  for (const sentence of t.split(/(?<=[.?!])\s+/)) {
    for (const m of sentence.matchAll(new RegExp(String.raw`\bits\s+(${NOTE})`, 'gu'))) {
      const before = sentence.slice(0, m.index)
      const syms = [...new Set([...before.matchAll(new RegExp(String.raw`(?<![A-Za-z])(${CHORD})`, 'gu'))].map((x) => norm(x[1])).filter((x) => readChord(x).kind === 'chord'))]
      if (syms.length !== 1) continue
      const n = norm(m[1])
      if (parseNote(n) && inChord(n, syms[0]) === false) errs.push(`${m[1]} is not a tone of ${syms[0]}`)
    }
  }
  // "a semitone at a time into CHORD" after a chord: every moving voice moves one semitone.
  const ATIME = new RegExp(String.raw`\b(${CHORD})[^.]{0,120}?\ba semitone at a time into\s+(${CHORD})`, 'gu')
  for (const m of t.matchAll(ATIME)) {
    const a = chordTones(norm(m[1]))
    const z = chordTones(norm(m[2]))
    if (!a || !z) continue
    const moves = a.map((x) => z.map((y) => shortest(x, y)).reduce((q, r) => Math.min(q, r), 12))
    if (moves.some((d) => d > 1)) errs.push(`${m[1]} to ${m[2]} is not a semitone at a time (${a.map((x, i) => `${x} ${moves[i]}`).join(', ')})`)
  }
  void p
  return errs
}

// ------------------------------------------------------------------ E5 ---

/** Review A3/A7/A1: provenance said as fit, never as origin; no "never comes"; no claims about what a listener hears. */
export const REVIEW_BANNED = /\b(out of (?:[A-G]|the parallel)|comes from|reaches into|never comes|listen for|has already left|the tone you hear|doing the work)\b/i

const VOICING = /\b(top note|top line|bass line|bassline|bass note|in the bass|melody|melodic line|the voice\b|soprano|lead vocal|the vocal|the singer|riff)\b/i

// ------------------------------------------------------------------ E6 ---

const POSITION = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|last|final|opening|closing|next|before|after|between|going into|from|when|returns|comes in|arrives|follows|goes to|instead)\b/i
const ORDER = /\b(closes?|starts?|round|repeats?|lifts?|lands?|then|back to|into|returns?|^In)\b/
const MOVEMENT = /\b(up|down|rises?|climbs?|drops?|falls?|holds?|steps?|moves?|leans?|goes|toward|semitones?|whole tone|tritone)\b/i

/** Every check, every failure, bucketed by the layer it points at. */
export function checkNotes(n: Notes, p: Payload, pools: Pools): Failure[] {
  const out: Failure[] = []
  const add = (check: Failure['check'], layer: Layer, where: string, detail: string) => out.push({ check, layer, where, detail })

  // E1 — the publish gate, no cross-song rule at runtime.
  const english = n.lang === 'en'
  const w = english ? undefined : wordsFor(n.lang, n.solfegeChords)
  /** A chord symbol as these notes print it. */
  const shown = (sym: string) => (n.solfegeChords ? chordName(sym, n.lang as Locale, true) : sym)
  for (const e of validate(n, p, undefined, n.lang, w ? (x) => w.section(x) : undefined, shown)) add('E1', /no paragraph|not in the song's order|stays inside/.test(e) ? 'selection' : 'expression', 'notes', e)

  const byId = new Map(pools.entries.map((e) => [e.id, e]))
  // Song-wide: a section said together with another (phase 85b, item 13) is rendered in that one's sentence.
  const rendered = new Set(n.ledger.flatMap((l) => l.sentences.flatMap((s) => s.slots)))
  for (const para of n.ledger) {
    const where = `section "${para.section}"`
    const base = Math.min(...para.sentences.flatMap((s) => s.slots), Infinity)
    void base
    // E2 — each sentence points at slots, each slot at a fact; every required slot is said.
    const slotIndex = new Map<number, Slot>()
    let offset = 0
    for (const l of n.ledger) {
      l.slots.forEach((s, i) => slotIndex.set(offset + i, s))
      offset += l.slots.length
    }
    for (const s of para.sentences) {
      if (s.slots.length === 0) add('E2', 'unsupported', where, `a sentence with no slot: "${s.text.slice(0, 60)}"`)
      for (const id of s.slots) if (!slotIndex.has(id)) add('E2', 'unsupported', where, `sentence points at slot ${id}, which does not exist`)
    }
    let first = 0
    for (const l of n.ledger) {
      if (l === para) break
      first += l.slots.length
    }
    para.slots.forEach((slot, i) => {
      if (slot.tier === 'required' && !rendered.has(first + i)) add('E2', 'expression', where, `required ${slot.kind} (${slot.variant}) for ${slot.bindings.chord?.text ?? slot.fact.type} has no sentence`)
      const f = slot.fact
      if (f.chord !== undefined && !allChords(p).some((c) => c.index === f.chord)) add('E2', 'unsupported', where, `slot fact points at chord ${f.chord}, not in the payload`)
      if (f.type === 'path' && !p.paths[f.item ?? -1]) add('E2', 'unsupported', where, 'slot fact points at a path that does not exist')
      if (f.type === 'reading' && !p.readings[f.item ?? -1]) add('E2', 'unsupported', where, 'slot fact points at a reading that does not exist')
      const rc = recount(slot, p)
      if (rc) add('E4', 'unsupported', where, rc)
    })
    for (const s of para.sentences) {
      // E3 — the entry's contract.
      const entry = byId.get(s.entry)
      const lead = slotIndex.get(s.slots[0])
      if (!entry) add('E3', 'expression', where, `entry ${s.entry} is not in the pool`)
      else if (lead && entry.variant !== 'rollup' && !contractOk(entry, lead)) add('E3', 'expression', where, `${entry.id}: needs ${entry.requires.join(', ')} at ${entry.certainty}; the fact is ${lead.fact.status}`)
      // E4 — every inserted value re-derived; nothing arithmetic left as literal text.
      for (const v of s.inserted) {
        const why = recheck(v, s.slots.map((id) => slotIndex.get(id)).find((x) => x && Object.values(x.bindings).includes(v)), p, w)
        if (why) add('E4', 'unsupported', where, why)
      }
      if (!english) {
        // The English prose rules below read English words; another language gets the leftovers check instead.
        const left = LEFTOVER.exec(s.text)
        if (left) add('E6', 'expression', where, `"${left[0]}" left in the text: "${s.text.slice(0, 70)}"`)
        const en = ENGLISH.exec(s.text.replace(/«[^»]*»|「[^」]*」/g, ' '))
        if (en) add('E6', 'expression', where, `English word "${en[0]}" in ${n.lang}: "${s.text.slice(0, 70)}"`)
        continue
      }
      for (const lit of literalsIn(s)) add('E4', 'expression', where, `"${lit}" is in the text but was not computed: "${s.text.slice(0, 70)}"`)
      for (const e of textArithmetic(s.text, p)) add('E4', 'unsupported', where, e)
      // E5 — voicing words.
      if (!p.voicing && VOICING.test(s.text)) add('E5', 'expression', where, `voicing word "${s.text.match(VOICING)![0]}" with no voicing data`)
      // The owner's review: provenance, "never comes", salience.
      if (REVIEW_BANNED.test(s.text) && !(s.entry.startsWith('opinion.path-carries-section') && /doing the work/.test(s.text))) add('E5', 'expression', where, `"${s.text.match(REVIEW_BANNED)![0]}" (owner's review, A1/A3/A7)`)
      // A word printed twice ("The the intro"): a frame and a value both brought it.
      const twice = /\b(\w+)\s+\1\b/i.exec(s.text)
      if (twice) add('E6', 'expression', where, `"${twice[0]}": a word printed twice`)
    }
    // E6 — specificity, per paragraph.
    if (para.plan !== 'P0' && para.plan !== 'P4') {
      const text = para.sentences.map((s) => s.text).join(' ')
      const symbols = new Set(p.sections.filter((x) => x.section === para.section).flatMap((x) => x.chords.map((c) => c.symbol)))
      const namesChord = [...symbols].map(shown).some((sym) => new RegExp(`(^|[^A-Za-z0-9#♯♭])${sym.replace(/[#+()]/g, (c) => `\\${c}`)}(?![A-Za-z0-9#])`).test(text))
      if (!namesChord) add('E6', 'expression', where, 'names no chord of its section')
      // Phase 85b: a chord's place is said by order — a list in playing order, a close, a lift, a loop — never "the Nth chord of".
      if (!english) continue
      if (!POSITION.test(text) && !ORDER.test(text) && chordLists(text).length === 0) add('E6', 'expression', where, 'says nowhere where anything sits')
      // Only a movement the paragraph actually rendered: a motion skipped as a restatement leads nothing.
      const said = new Set(para.sentences.flatMap((x) => x.slots))
      const leads = para.slots.find((x, i) => (x.kind === 'path' || x.kind === 'motion') && said.has(first + i))
      if (leads && !MOVEMENT.test(text)) add('E6', 'expression', where, 'leads with a movement it never states')
    }
  }
  if (!english) {
    for (const c of n.chords) {
      const left = LEFTOVER.exec(c.text)
      if (left) add('E6', 'expression', `chord ${c.symbol} in ${c.section}`, `"${left[0]}" left in the text`)
    }
    return out
  }
  for (const f of proofread(n, p)) out.push(f)
  // E4/E5 over the drawer sentences and inside clauses too.
  if (n.song) {
    for (const e of textArithmetic(n.song, p)) add('E4', 'unsupported', 'song line', e)
    if (!p.voicing && VOICING.test(n.song)) add('E5', 'expression', 'song line', `voicing word "${n.song.match(VOICING)![0]}"`)
  }
  for (const c of n.chords) {
    for (const e of textArithmetic(c.text, p)) add('E4', 'unsupported', `chord ${c.symbol} in ${c.section}`, e)
    if (!p.voicing && VOICING.test(c.text)) add('E5', 'expression', `chord ${c.symbol}`, `voicing word "${c.text.match(VOICING)![0]}"`)
  }
  return out
}

/** The checks that apply to prose with no ledger: human, model, template. */
export function checkProse(paragraphs: { section: string; text: string }[], p: Payload): Failure[] {
  const out: Failure[] = []
  for (const para of paragraphs) {
    for (const e of textArithmetic(para.text, p)) out.push({ check: 'E4', layer: 'unsupported', where: para.section, detail: e })
    if (!p.voicing && VOICING.test(para.text)) out.push({ check: 'E5', layer: 'expression', where: para.section, detail: `voicing word "${para.text.match(VOICING)![0]}"` })
  }
  return out
}

// ------------------------------------------------------------------ E7 ---

/** Phase 85b, item 1: a chord's place is never the subject — "The second chord of the intro is X", "Late in the chorus is X". */
export const POSITIONAL = /\b(?:the (?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\w+teenth|twentieth|\d+(?:st|nd|rd|th)) chord of|late in (?:the )?[a-z-]+(?: \d+)? is|the (?:last|final) chord (?:of|before))\b/i
const FOREIGN = /outside the key|the key doesn't have|the key does not|none of which the key has|neither of which the key has|which the key doesn't have|not the key|leave the key|steps? outside/i
const DIATONIC = /\b(?:every chord (?:in [^.]* )?(?:is )?from the key|every one (?:of them )?(?:from|in) the key|all of them from the key|none from outside the key|no chord in [^.]* leaves the key|keeps to the key's chords|all in the key|all inside the key|takes all its chords from the key)\b/i
const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const ODD = /(?<![A-Za-z])([A-G])(♭♭|♯♯|♭|♯)(?![A-Za-z0-9♭♯])/gu
const sentencesOf = (t: string) => t.split(/(?<=[.?!])\s+(?=[A-Z])/).filter(Boolean)

/** Chord symbols in a run that reads as a list: "C, G, Am and F". */
function chordLists(t: string): string[][] {
  const tok = String.raw`[A-G](?:#|b)?[A-Za-z0-9#/+°ø]*`
  const re = new RegExp(String.raw`(?<![A-Za-z0-9#♯♭])(${tok}(?:(?:, and |, | and )${tok})+)(?![A-Za-z0-9#♯♭])`, 'g')
  return [...t.matchAll(re)].map((m) => m[1].split(/, and |, | and /)).filter((xs) => xs.every((x) => readChord(x.replace(/♯/g, '#').replace(/♭/g, 'b')).kind === 'chord'))
}

/**
 * The owner's phase 85b proofread, as checks: each is a sentence or a
 * pattern the proofread marked, so a later pool or plan change cannot bring
 * it back unseen.
 */
export function proofread(n: Notes, p: Payload): Failure[] {
  const out: Failure[] = []
  const add = (where: string, detail: string) => out.push({ check: 'E7', layer: 'expression', where, detail })
  const chart = new Set(p.sections.flatMap((s) => s.chords.map((c) => c.symbol)))
  const paras = [
    ...n.sections.map((s) => ({ where: `section "${s.section}"`, text: s.text })),
    ...n.inside.map((s) => ({ where: `inside clause for "${s.section}"`, text: s.clause })),
  ]
  const drawer = n.chords.map((c) => ({ where: `chord ${c.symbol} in ${c.section}`, text: c.text }))
  const every = [...paras, ...drawer, { where: 'key line', text: n.keyLine }, { where: 'convention', text: n.convention }, ...(n.song ? [{ where: 'song line', text: n.song }] : [])]

  // 3: the key line names a chord the chart has.
  const named = /^The song reads as [^:]+: the (\S+) \(/.exec(n.keyLine)
  if (named && !chart.has(named[1])) add('key line', `names ${named[1]}, which the chart never plays`)
  for (const { where, text } of every) {
    // 1: no positional frame.
    const pos = POSITIONAL.exec(text)
    if (pos) add(where, `positional frame "${pos[0]}"`)
    // 16: no "N chords, and one note doing the work".
    if (/chords, and one note doing the work/i.test(text)) add(where, 'the closer "N chords, and one note doing the work"')
    // 15: the word "voice" never appears.
    if (/\bvoices?\b/i.test(text)) add(where, 'uses the word "voice"')
    // 10: F♭, C♭, E♯, B♯ only after the name everyone says, or named inside the same brackets.
    for (const m of text.matchAll(ODD)) {
      const sp = `${m[1]}${m[2]}`
      const common = oddSpelling(sp)
      if (!common) continue
      const before = text.slice(0, m.index)
      const open = before.lastIndexOf('(')
      const inside = open > before.lastIndexOf(')') ? text.slice(open, text.indexOf(')', m.index) + 1) : ''
      if (!before.endsWith(`${common} (spelled `) && !inside.includes(`${sp} being ${common}`)) add(where, `${sp} without its common name ${common}`)
    }
    for (const sent of sentencesOf(text)) {
      // 1: a count agrees with the list it introduces.
      const counts = [...sent.matchAll(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+) chords\b/gi)]
      const lists = chordLists(sent)
      if (counts.length === 1 && lists.length === 1) {
        const k = COUNT_WORDS.indexOf(counts[0][1].toLowerCase())
        const said = k >= 0 ? k : Number(counts[0][1])
        if (said !== lists[0].length) add(where, `says ${counts[0][1]} chords and lists ${lists[0].length}: "${sent.slice(0, 80)}"`)
      }
      // 8: words up to twelve, digits above.
      for (const m of sent.matchAll(/(?<![A-Za-z#♯♭]\s?)\b(\d+)\b/g)) if (Number(m[1]) <= 12 && !/(verse|chorus|bridge|intro|outro|solo|interlude|pre-chorus|refrain|part)\s+$/i.test(sent.slice(0, m.index))) add(where, `"${m[1]}" in digits; twelve and under are words`)
      for (const m of sent.matchAll(/\b(thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/gi)) add(where, `"${m[1]}" in words; above twelve are digits`)
    }
  }
  for (const { where, text } of paras) {
    const sents = sentencesOf(text)
    // 12: at most one diatonic sentence per section.
    const d = sents.filter((x) => DIATONIC.test(x))
    if (d.length > 1) add(where, `${d.length} sentences say the chords are in the key`)
    // 11: no two sentences in a row about the same chord bringing the same note from outside.
    const pairs = sents.map((x) => {
      if (!FOREIGN.test(x)) return new Set<string>()
      const got = new Set<string>()
      for (const c of p.sections.flatMap((s) => s.chords)) {
        // Whole tokens only: "D" is not "D♭", "A" is not "A♭".
        if (!c.outsideHome.length || !new RegExp(`(^|[^A-Za-z0-9#♯♭])${c.symbol.replace(/[#+()]/g, (k) => `\\${k}`)}(?![A-Za-z0-9#♯♭])`).test(x)) continue
        for (const o of c.outsideHome) if (new RegExp(`(?<![A-Za-z])${pretty(o)}(?![A-Za-z0-9♯♭])`, 'u').test(x)) got.add(`${c.symbol}|${o}`)
      }
      return got
    })
    for (let i = 1; i < pairs.length; i++) for (const k of pairs[i]) if (pairs[i - 1].has(k)) add(where, `two sentences in a row say ${k.replace('|', ' brings ')} from outside the key`)
  }
  // 17: the smallest step, once a song.
  const small = paras.filter((x) => /smallest step there is/.test(x.text)).length
  if (small > 1) add('notes', `"the smallest step there is" ${small} times`)
  // 20: every numeral glossed the first time the notes say it — paragraphs in the order the page shows them, then the drawer on its own.
  for (const group of [paras, drawer]) {
    const seen = new Set<string>()
    for (const { where, text } of group)
      for (const m of text.matchAll(NUMERAL_RUN)) {
        const run = m[1]
        const after = text.slice(m.index! + run.length)
        if (runMembers(run).length > 1 && RUN_GLOSS[run]) {
          if (!seen.has(run) && !GLOSSED_AFTER.test(after)) add(where, `"${run}" is not glossed where it first appears`)
          seen.add(run)
          for (const x of RUN_MEMBERS[run] ?? []) seen.add(x)
          continue
        }
        let at = m.index!
        for (const x of runMembers(run)) {
          const start = text.indexOf(x, at)
          at = start + x.length
          if (seen.has(x)) continue
          seen.add(x)
          if (!GLOSSED_AFTER.test(text.slice(at))) add(where, `numeral ${x} is not glossed where it first appears`)
        }
      }
  }
  // 9: note and key names in prose use ♯ and ♭; chord symbols stay as the chart writes them.
  for (const para of n.ledger)
    for (const sent of para.sentences) {
      let rest = sent.text
      for (const v of sent.inserted) {
        if (v.kind === 'chord' || v.kind === 'chords') rest = rest.split(v.text).join(' ')
        if (v.kind === 'outsideDetail') for (const x of v.value as { chord: string }[]) rest = rest.split(x.chord).join(' ')
        // A path's chords, as the chart writes them: "A♯ on F#", "when F# returns".
        if (v.kind === 'note' && typeof v.value === 'object' && v.value) {
          const c = (v.value as { chord: string }).chord
          rest = rest.split(` on ${c}`).join(' ').split(` when ${c} returns`).join(' ')
        }
        if (v.kind === 'word' && v.value === 'gloss') rest = rest.split(v.text).join(' ')
      }
      const ascii = /(?<![A-Za-z0-9])[A-G](?:#|b)(?![A-Za-z0-9#])/.exec(rest)
      if (ascii) add(`section "${para.section}"`, `note name "${ascii[0]}" written without ♯/♭: "${sent.text.slice(0, 70)}"`)
    }
  const keyRest = named ? n.keyLine.replace(named[1], ' ') : n.keyLine
  const k = /(?<![A-Za-z0-9])[A-G](?:#|b)(?![A-Za-z0-9#])/.exec(keyRest)
  if (k) add('key line', `key or note name "${k[0]}" written without ♯/♭`)
  return out
}

export type { PayloadChord }
void NUMBER_WORDS
