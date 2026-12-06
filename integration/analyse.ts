/**
 * The analysis facade (integration plan §5, package I2): one chart in, the
 * app's reading of it out, in the public schema (`public-schema.ts`). What
 * ChatGPT and Claude call through MCP, and nothing else does yet.
 *
 * It reads a chart exactly as the app does (App.tsx, "the effective keys"):
 * parse, flatten, detect once unprimed, and with a user's key make it the
 * home while any section the detector hears in another key keeps that key
 * (R06). `learn/analyse.ts` and the liner payload instead apply a user's key
 * to every chord; the app is what "Open in Distonic" lands in, so the app's
 * rule is the one an assistant must report. Parity: `__tests__/parity.test.ts`
 * against the app's own composition, `bench/integration/parity.ts` against
 * the engine decision record.
 *
 * Pure and synchronous: no network, no storage, no clock beyond a random
 * request id. Nothing about the chart outlives the call.
 */

import { findAmbiguousSpans } from '../src/lib/ambiguity.ts'
import { analyseSong, type AnalysedChord } from '../src/lib/analysis.ts'
import { cadenceKind } from '../src/lib/cadence.ts'
import { centreForSection, detectKey, detectKeys, type SongKeys } from '../src/lib/key.ts'
import { flattenChords, isNoChord, looksLikeLyric, parseSong, type ChordOccurrence } from '../src/lib/parser.ts'
import { markPivots } from '../src/lib/pivot.ts'
import { existingAlt } from '../src/lib/readings.ts'
import { homeReading, inheritsHome } from './home-reading.ts'
import { nearestMoves } from '../src/lib/theory/voice.ts'
import type { ModeName, Song, TonalCentre } from '../src/lib/types.ts'
import {
  AnalyseInput,
  InspectInput,
  LIMITS,
  SCHEMA_VERSION,
  type Address,
  type AnalysisResult,
  type Centre,
  type Fact,
  type Home,
  type InspectionResult,
  type Limitation,
  type Occurrence,
  type Outcome,
  type SectionSummary,
  type ToolError,
} from './public-schema.ts'

export interface FacadeOptions {
  /** The build identifier the server stamps on every answer. */
  engineVersion?: string
  /** Supplied by the transport; random otherwise. */
  requestId?: string
  /** The result budget; `MAX_RESULT_CHARS` unless a measurement needs to see past it. */
  maxResultChars?: number
}

/**
 * The largest serialised result returned, in characters (~6,500 tokens at
 * an estimated four characters a token; integration plan §5 proposed 6,000).
 * A guard, not a target. Raised from 24,000 when statements began naming
 * their places (D520): three corpus charts went over by under 500 characters
 * (D523). bench/reports/integration-i3/ records the corpus maximum.
 */
export const MAX_RESULT_CHARS = 26_000

const MODE_NAME: Record<ModeName, string> = {
  ionian: 'major (Ionian)',
  aeolian: 'minor (Aeolian)',
  dorian: 'Dorian',
  phrygian: 'Phrygian',
  lydian: 'Lydian',
  mixolydian: 'Mixolydian',
  locrian: 'Locrian',
}

const SCOPE = { input_kind: 'chord_chart', melody_available: false, voicing_available: false, timing_available: false, lyrics_used: false } as const

export const centreOut = (c: TonalCentre): Centre => ({ tonic: c.tonic, mode: c.mode, name: `${c.tonic} ${MODE_NAME[c.mode]}` })
const keyOf = (c: TonalCentre) => `${c.tonic} ${c.mode}`
const fail = (code: ToolError['code'], message: string, retry: ToolError['retry'], details?: Record<string, unknown>): { ok: false; error: ToolError } => ({
  ok: false,
  error: details ? { code, message, retry, details } : { code, message, retry },
})

// ------------------------------------------------------------- validation ---

type Parsed<S extends typeof AnalyseInput | typeof InspectInput> = S extends typeof AnalyseInput
  ? import('zod').output<typeof AnalyseInput>
  : import('zod').output<typeof InspectInput>

function validate<S extends typeof AnalyseInput | typeof InspectInput>(schema: S, raw: unknown): Outcome<Parsed<S>> {
  const r = schema.safeParse(raw)
  if (!r.success) {
    const issues = r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    if (r.error.issues.some((i) => i.path[0] === 'chart' && i.code === 'too_big'))
      return fail('INPUT_TOO_LARGE', `The chart is longer than ${LIMITS.chartBytes} bytes. Send a shorter chart (one pass through each section is enough).`, 'shorten_chart', { limit_bytes: LIMITS.chartBytes })
    return fail('INVALID_INPUT', `Invalid arguments: ${issues.map((i) => `${i.path || '(root)'}: ${i.message}`).join('; ')}`, 'correct_arguments', { issues })
  }
  const bytes = new TextEncoder().encode(r.data.chart).length
  if (bytes > LIMITS.chartBytes)
    return fail('INPUT_TOO_LARGE', `The chart is ${bytes} bytes; the limit is ${LIMITS.chartBytes}. Send a shorter chart (one pass through each section is enough).`, 'shorten_chart', { bytes, limit_bytes: LIMITS.chartBytes })
  return { ok: true, value: r.data as Parsed<S> }
}

export function normaliseOverride(k: { tonic: string; mode: string } | undefined): TonalCentre | null {
  if (!k) return null
  const mode = (k.mode === 'major' ? 'ionian' : k.mode === 'minor' ? 'aeolian' : k.mode) as ModeName
  return { tonic: k.tonic, mode }
}

// ---------------------------------------------------------------- reading ---

/** The app's reading of one chart: every value the app derives from it, nothing it does not. */
export interface Reading {
  song: Song
  occurrences: ChordOccurrence[]
  /** The detector's own result, before any user's key. */
  detected: SongKeys
  /** The effective keys, as the app holds them (App.tsx `keys`). */
  keys: SongKeys
  chords: AnalysedChord[]
  override: TonalCentre | null
}

/** App.tsx, lines "const detected …" to "const chords …", with no transposition and no per-section corrections. */
export function readChart(chart: string, override: TonalCentre | null): Reading {
  const song = parseSong(chart)
  const occurrences = flattenChords(song)
  const detected = detectKeys(occurrences)
  const keys: SongKeys = override
    ? { ...detected, home: override, sections: detected.sections.map((s) => (s.isModulation ? s : { ...s, centre: override })) }
    : detected
  const chords = markPivots(analyseSong(occurrences, (o) => centreForSection(keys, o.sectionIndex)))
  return { song, occurrences, detected, keys, chords, override }
}

/** Parse and bound the chart before the expensive steps, then read it. */
/**
 * The chart limits and the "no chords" refusal, without the analysis: what
 * `prepare` checks first, and all that `prepare_chart_handoff` needs (a link
 * to a chart Distonic would refuse is no use to anyone).
 */
export function admitChart(chart: string): Outcome<{ song: Song; occurrences: ChordOccurrence[] }> {
  if (!chart.trim()) return fail('NO_READABLE_CHORDS', NO_CHORDS, 'supply_chart')
  const song = parseSong(chart)
  if (song.sections.length > LIMITS.sections)
    return fail('INPUT_TOO_LARGE', `The chart has ${song.sections.length} sections; the limit is ${LIMITS.sections}. Send each repeated section once, or a part of the song.`, 'shorten_chart', { sections: song.sections.length, limit_sections: LIMITS.sections })
  const occurrences = flattenChords(song)
  if (occurrences.length === 0) return fail('NO_READABLE_CHORDS', NO_CHORDS, 'supply_chart')
  if (occurrences.length > LIMITS.occurrences)
    return fail('INPUT_TOO_LARGE', `The chart has ${occurrences.length} chords; the limit is ${LIMITS.occurrences}. Send each repeated section once, or a part of the song.`, 'shorten_chart', { occurrences: occurrences.length, limit_occurrences: LIMITS.occurrences })
  return { ok: true, value: { song, occurrences } }
}

function prepare(chart: string, override: TonalCentre | null): Outcome<Reading> {
  const a = admitChart(chart)
  return a.ok ? { ok: true, value: readChart(chart, override) } : a
}

const NO_CHORDS =
  'No chord symbols were found. Distonic needs the chords written out (for example "C  G  Am  F", or a chart with chord lines over lyric lines); it does not look songs up by title or listen to audio.'

// ------------------------------------------------------------ derivations ---

interface Derived {
  sections: SectionSummary[]
  facts: Fact[]
  /** Per chord, playing order. */
  address: Address[]
  line: number[]
  cadence: (Occurrence['cadence'])[]
  factIdsByOrdinal: string[][]
}

/** The chord's place: section index (the parser's), and its 0-based place among that section's chords. */
function addresses(chords: AnalysedChord[]): { address: Address[]; line: number[] } {
  const address: Address[] = []
  const line: number[] = []
  let section = -1
  let inSection = 0
  let lineNo = 0
  let lastLine = -1
  for (const c of chords) {
    const o = c.occurrence
    if (o.sectionIndex !== section) {
      section = o.sectionIndex
      inSection = 0
      lineNo = 0
      lastLine = -1
    }
    if (o.lineIndex !== lastLine) {
      lineNo++
      lastLine = o.lineIndex
    }
    address.push({ section_index: o.sectionIndex, chord_index_in_section: inSection++ })
    line.push(lineNo)
  }
  return { address, line }
}

/** How a phrase ends here: the liner payload's rule — a line or section end, the chord before in the same section. */
function cadenceAt(chords: AnalysedChord[], i: number): Occurrence['cadence'] {
  const c = chords[i]
  const o = c.occurrence
  const prev = chords[i - 1]
  const next = chords[i + 1]
  const lineEnd = !next || next.occurrence.sectionIndex !== o.sectionIndex || next.occurrence.lineIndex !== o.lineIndex
  if (!(lineEnd || o.isSectionEnd) || !prev || prev.occurrence.sectionIndex !== o.sectionIndex) return null
  const k = cadenceKind(c, prev)
  return k === 'other' ? null : k
}

/** The liner payload's repeat rule: the same chords, or the same loop round a different number of times. */
function loopOf(syms: string[]): string {
  for (let len = 1; len <= syms.length / 2; len++) if (syms.length % len === 0 && syms.every((x, i) => x === syms[i % len])) return syms.slice(0, len).join(' ')
  return syms.join(' ')
}

const RELATION: Record<string, (c: AnalysedChord) => string> = {
  'secondary-dominant': (c) => `a secondary dominant${c.target ? ` pointing at ${c.target}` : ''}`,
  'minor-dominant': () => 'the key’s own dominant with a raised leading tone',
  'modal-interchange': (c) => (c.borrowedFrom.length ? `borrowed from ${c.borrowedFrom.slice(0, 2).join(' or ')}` : 'borrowed from a parallel mode'),
  'chromatic-mediant': () => 'a chromatic mediant',
  'tritone-sub': (c) => `a tritone substitute${c.target ? ` pointing at ${c.target}` : ''}`,
}

/** Fact types tied to particular chords, whose statements lead with where they are. */
const LOCATED = new Set<Fact['type']>(['ambiguous_span', 'pivot', 'outside_chord', 'cadence', 'quality_unstated'])
/** How many places a statement names before "and N more"; `where` always has them all. */
const PLACES_NAMED = 3

/** 0-based chord indices → "chord 4", "chords 3–4", "chords 2, 8 and 10–12" (1-based, as a reader counts). */
export function chordsText(indices: number[]): string {
  const xs = [...new Set(indices)].sort((a, b) => a - b)
  const runs: string[] = []
  for (let i = 0; i < xs.length; ) {
    let j = i
    while (j + 1 < xs.length && xs[j + 1] === xs[j] + 1) j++
    runs.push(j > i ? `${xs[i] + 1}–${xs[j] + 1}` : `${xs[i] + 1}`)
    i = j + 1
  }
  const list = runs.length > 1 ? `${runs.slice(0, -1).join(', ')} and ${runs[runs.length - 1]}` : runs[0]
  return `${xs.length > 1 ? 'chords' : 'chord'} ${list}`
}

/** "Chorus (section 2), chords 3–4"; a cadence names the chord before it too. */
function placesOf(where: Fact['where'], sections: { label: string }[], withPrevious: boolean): string {
  const parts = where.map((w) => `${sections[w.section_index].label} (section ${w.section_index + 1}), ${chordsText(withPrevious ? w.chord_indices.flatMap((c) => [c - 1, c]) : w.chord_indices)}`)
  return parts.length > PLACES_NAMED ? `${parts.slice(0, PLACES_NAMED).join('; ')}; and ${parts.length - PLACES_NAMED} more place${parts.length - PLACES_NAMED === 1 ? '' : 's'} (see where)` : parts.join('; ')
}

/** Strip the scorer's internal weights from its reasons: "tonic chord asserted (11.0)" → "tonic chord asserted". */
const plainEvidence = (e: string) => e.replace(/\s*\(-?\d+(?:\.\d+)?\)\s*$/, '').trim()

function derive(r: Reading): Derived {
  const { song, chords, keys, override } = r
  const { address, line } = addresses(chords)
  const cadence = chords.map((_, i) => cadenceAt(chords, i))
  const factIdsByOrdinal: string[][] = chords.map(() => [])
  const facts: Fact[] = []
  const sectionFacts = new Map<number, string[]>()
  const addSectionFact = (i: number, id: string) => sectionFacts.set(i, [...(sectionFacts.get(i) ?? []), id])
  const homeName = override ? 'the assumed key' : 'the home key'

  // --- sections: every parsed section, chordless ones too, so index === position
  const bySection = new Map<number, number[]>()
  chords.forEach((c, i) => bySection.set(c.occurrence.sectionIndex, [...(bySection.get(c.occurrence.sectionIndex) ?? []), i]))
  const seenLabel = new Map<string, number>()
  const loops = new Map<number, string>()
  const base = song.sections.map((s, index) => {
    const label = s.name || 'Song'
    const n = (seenLabel.get(label.toLowerCase()) ?? 0) + 1
    seenLabel.set(label.toLowerCase(), n)
    const ords = bySection.get(index) ?? []
    const symbols = ords.map((i) => chords[i].symbol)
    if (ords.length) loops.set(index, loopOf(symbols))
    return { index, label, label_occurrence: n, ords, symbols }
  })

  // --- whole-chart evidence for the detector's home
  const evidenceIds: string[] = []
  homeReading(r.detected).evidence.forEach((e, n) => {
    const id = `home.ev.${n + 1}`
    evidenceIds.push(id)
    facts.push({ id, type: 'home_evidence', basis: 'evidence', statement: plainEvidence(e), where: [] })
  })

  // --- section centres; repeats are a field of the section, not a fact
  const sections: SectionSummary[] = base.map((b) => {
    const sk = keys.sections.find((s) => s.sectionIndex === b.index)
    const centre = b.ords.length ? centreForSection(keys, b.index) : null
    const moves = !!sk?.isModulation
    if (centre && moves) {
      const id = `sec.${b.index}.centre`
      facts.push({
        id,
        type: 'section_centre',
        basis: 'interpretation',
        statement: `${b.label} (section ${b.index + 1}) reads in ${centreOut(centre).name}, not ${homeName}.`,
        where: [],
        section_index: b.index,
        centre: centreOut(centre),
      })
      addSectionFact(b.index, id)
    }
    let repeatOf: number | null = null
    if (b.ords.length) {
      const earlier = base.find((x) => x.index < b.index && x.ords.length && loops.get(x.index) === loops.get(b.index))
      repeatOf = earlier ? earlier.index : null
    }
    return {
      index: b.index,
      label: b.label,
      label_occurrence: b.label_occurrence,
      repeat_of_index: repeatOf,
      chord_count: b.ords.length,
      symbols: b.symbols,
      centre: centre ? centreOut(centre) : null,
      centre_relation: centre ? (moves ? 'own_centre' : 'home') : null,
      centre_basis: centre ? (override && !moves ? 'assumed_key' : r.detected.sections.some((s) => s.sectionIndex === b.index && inheritsHome(s, r.detected.home)) && !moves ? 'inherited' : 'own_evidence') : null,
      fact_ids: [],
    }
  })

  // --- passages in two keys at once: the app's own spans (App.tsx `ambiguous`), one fact per pair of
  // readings with every passage's chords, first so they lead each chord's fact ids
  const spans = new Map<string, Extract<Fact, { type: 'ambiguous_span' }>>()
  for (const span of findAmbiguousSpans(r.occurrences, (w) => ({ candidates: detectKey(w).all }))) {
    const pair = `${keyOf(span.primary)}|${keyOf(span.secondary)}`
    let f = spans.get(pair)
    if (!f) {
      const [p, q] = [centreOut(span.primary), centreOut(span.secondary)]
      f = {
        id: `amb.${spans.size + 1}`,
        type: 'ambiguous_span',
        basis: 'interpretation',
        statement: `the chords fit ${p.name} and ${q.name} almost equally${span.isRelative ? ' (relative keys: the same notes)' : span.isParallel ? ' (the same tonic, two modes)' : ''}; the passage can be heard in either`,
        where: [],
        readings: [p, q],
        relation: span.isRelative ? 'relative' : span.isParallel ? 'parallel' : 'other',
        shared_symbols: [],
      }
      spans.set(pair, f)
      facts.push(f)
    }
    for (const sym of span.sharedChords) if (!f.shared_symbols.includes(sym)) f.shared_symbols.push(sym)
    for (let i = span.startIndex; i < span.endIndex; i++) {
      if (factIdsByOrdinal[i].includes(f.id)) continue
      const a = address[i]
      const last = f.where[f.where.length - 1]
      if (last && last.section_index === a.section_index) last.chord_indices.push(a.chord_index_in_section)
      else f.where.push({ section_index: a.section_index, chord_indices: [a.chord_index_in_section] })
      factIdsByOrdinal[i].push(f.id)
      addSectionFact(a.section_index, f.id)
    }
  }

  // --- chord-level facts, grouped so a repeated chorus is one statement with many addresses
  const grouped = new Map<string, Fact>()
  const counts = new Map<string, number>()
  const group = (key: string, make: (id: string) => Fact, i: number, prefix: string) => {
    let f = grouped.get(key)
    if (!f) {
      const n = (counts.get(prefix) ?? 0) + 1
      counts.set(prefix, n)
      f = make(`${prefix}.${n}`)
      grouped.set(key, f)
      facts.push(f)
    }
    const a = address[i]
    const last = f.where[f.where.length - 1]
    if (last && last.section_index === a.section_index) last.chord_indices.push(a.chord_index_in_section)
    else f.where.push({ section_index: a.section_index, chord_indices: [a.chord_index_in_section] })
    factIdsByOrdinal[i].push(f.id)
    addSectionFact(address[i].section_index, f.id)
  }
  chords.forEach((c, i) => {
    if (c.pivot && !c.pivot.direct) {
      const p = c.pivot
      group(
        `piv|${i}`,
        (id) => ({
          id,
          type: 'pivot',
          basis: 'interpretation',
          statement: `${c.symbol} is ${p.fromNumeral} in ${centreOut(p.from).name} and ${p.toNumeral} in ${centreOut(p.to).name}, the chord the change of key turns on`,
          where: [],
          symbol: c.symbol,
          from: centreOut(p.from),
          to: centreOut(p.to),
          from_numeral: p.fromNumeral,
          to_numeral: p.toNumeral,
        }),
        i,
        'piv',
      )
    }
    if (!c.isDiatonic) {
      const relation = RELATION[c.relationship]?.(c)
      const outside = c.nonKeyNotes ?? []
      group(
        `out|${c.symbol}|${keyOf(c.centre)}|${c.romanNumeral}|${c.relationship}`,
        (id) => ({
          id,
          type: 'outside_chord',
          basis: 'interpretation',
          statement:
            `${c.symbol} (${c.romanNumeral}) is outside ${centreOut(c.centre).name}` +
            (relation ? `: ${relation}` : '') +
            (outside.length ? `; ${outside.join(', ')} ${outside.length === 1 ? 'is' : 'are'} not in the scale` : ''),
          where: [],
          symbol: c.symbol,
          numeral: c.romanNumeral,
          read_in: centreOut(c.centre),
          relationship: c.relationship,
          outside_notes: outside,
          borrowed_from: c.borrowedFrom ?? [],
          target: c.target,
        }),
        i,
        'out',
      )
    }
    const k = cadence[i]
    if (k) {
      const prev = chords[i - 1]
      group(
        `cad|${k}|${prev.symbol}|${c.symbol}|${keyOf(c.centre)}`,
        (id) => ({
          id,
          type: 'cadence',
          basis: 'interpretation',
          statement: `${prev.symbol} → ${c.symbol} (${prev.romanNumeral}–${c.romanNumeral}) ends a phrase with a ${k} cadence in ${centreOut(c.centre).name}`,
          where: [],
          kind: k,
          from_symbol: prev.symbol,
          to_symbol: c.symbol,
          numerals: [prev.romanNumeral, c.romanNumeral],
          read_in: centreOut(c.centre),
        }),
        i,
        'cad',
      )
    }
    if (!c.qualityCertain) {
      group(
        `q|${c.symbol}`,
        (id) => ({
          id,
          type: 'quality_unstated',
          basis: 'symbol',
          statement: `${c.symbol} names no third, so the chart does not say whether it is major or minor`,
          where: [],
          symbol: c.symbol,
        }),
        i,
        'q',
      )
    }
  })
  for (const s of sections) s.fact_ids = [...new Set(sectionFacts.get(s.index) ?? [])]
  // Every chord-level statement says where it is, in words a reader counts by: the same symbols recur
  // with different roles, so a statement without its place invites a host to guess one (D520).
  for (const f of facts) if (LOCATED.has(f.type)) f.statement = `${placesOf(f.where, base, f.type === 'cadence')}: ${f.statement}.`
  return { sections, facts, address, line, cadence, factIdsByOrdinal }
}

function homeOf(r: Reading, facts: Fact[]): Home {
  const { keys, detected, override } = r
  const d = homeReading(detected)
  const selection = d.selection === 'global' ? 'whole_chart_scorer' : d.selection === 'section-vote' ? 'section_vote' : 'opening_chord'
  const evidenceIds = facts.filter((f) => f.type === 'home_evidence').map((f) => f.id)
  if (override) {
    return {
      selected: centreOut(override),
      source: 'user_override',
      certainty: 'assumed',
      selection: 'user_override',
      selection_reason: 'The user asked to assume this key. It is not a finding; the detector’s own reading is reported separately.',
      doubts: [],
      supporting_fact_ids: [],
      alternatives: [],
      override_scope: 'home_and_sections_without_own_key',
      detected_reading: { centre: centreOut(d.final), selection, supporting_fact_ids: evidenceIds },
    }
  }
  if (!d.readable) {
    return {
      selected: null,
      source: 'detected',
      certainty: 'insufficient',
      selection: 'none',
      selection_reason: 'None of the chord symbols could be read by the key detector, so no key is proposed.',
      doubts: [],
      supporting_fact_ids: [],
      alternatives: [],
      override_scope: null,
      detected_reading: null,
    }
  }
  const doubts: Home['doubts'] = []
  // A rule, not the scorer's margin, chose this key (D496 on the eval branch, the key picker's "Low"
  // row there; main's picker has no such row, the facade keeps the doubt — D529).
  if (d.differsFromRawWinner)
    doubts.push({
      code: 'CHOSEN_BY_RULE',
      text:
        d.selection === 'opening-fallback'
          ? 'The chart’s chords alone did not settle the key; it was chosen from the opening chord, so the evidence for it is low.'
          : 'The whole chart read on its own pointed elsewhere; this key was chosen from how the sections read, so the evidence for it is low.',
    })
  // "Possible alternative reading" — exactly the app's rule (D497: summary.ts, readings.ts existingAlt).
  const alt = existingAlt(keys)
  if (alt) doubts.push({ code: 'CLOSE_ALTERNATIVE', text: `Another reading is close: ${centreOut(alt).name}.` })
  const reason =
    d.selection === 'global'
      ? 'Chosen by scoring the whole chart: scale fit, chord qualities, the chords it starts and ends on, and cadences.'
      : d.selection === 'section-vote'
        ? 'Chosen from how the sections read.'
        : 'Chosen from the opening chord.'
  return {
    selected: centreOut(keys.home),
    source: 'detected',
    certainty: 'tentative',
    selection,
    selection_reason: reason,
    doubts,
    supporting_fact_ids: evidenceIds,
    alternatives: alt
      ? [{ centre: centreOut(alt), rationale: 'The whole-chart scores of this key and the one selected are close.', supporting_fact_ids: [] }]
      : [],
    override_scope: null,
    detected_reading: null,
  }
}

function limitationsOf(chart: string, r: Reading, extra: { unread: number[]; textLines: number; noChord: number }): Limitation[] {
  const out: Limitation[] = [
    { code: 'CHART_ONLY', text: 'Read from chord symbols only: no melody, rhythm, durations or played voicings, so nothing is said about them.' },
  ]
  if (extra.textLines > 0) out.push({ code: 'LYRICS_IGNORED', text: 'Lines of words were skipped; only the chords were analysed.' })
  if (extra.unread.length) out.push({ code: 'UNREAD_LINES', text: `Line${extra.unread.length === 1 ? '' : 's'} ${extra.unread.join(', ')} could not be read as chords or words and ${extra.unread.length === 1 ? 'was' : 'were'} left out.` })
  if (/[♯♭]/.test(chart)) out.push({ code: 'UNICODE_ACCIDENTALS', text: 'Chords written with ♯ or ♭ are not read; write them with # and b (F#m, Bb).' })
  if (extra.noChord > 0) out.push({ code: 'NO_CHORD_MARKERS_SKIPPED', text: 'N.C. (no chord) markers were skipped.' })
  if (r.chords.some((c) => !c.qualityCertain)) out.push({ code: 'QUALITY_UNSTATED', text: 'Some chords (power chords, sus chords) state no third; their major or minor quality is not given.' })
  if (r.override)
    out.push({ code: 'ASSUMED_KEY', text: 'Read in a key the user chose. Sections the detector hears in another key keep that key, as in the app.' })
  return out
}

/**
 * Lines that are neither chords nor words. The parser warns about most of
 * them; the rest it pairs, as the words of the chord line above, although
 * by its own test (`looksLikeLyric`) they are not words — `C G Xq7 F Hm`
 * under a chord line. The app reads them the same way, so the reading
 * stands; they are reported, not silently counted as lyrics.
 */
function unreadLines(chart: string, song: Song): number[] {
  const out = new Set(song.warnings.map((w) => /^Line (\d+):/.exec(w)?.[1]).filter((x): x is string => !!x).map(Number))
  const notWords = new Set<string>()
  for (const s of song.sections) for (const l of s.lines) if (l.lyric.trim() && !looksLikeLyric(l.lyric)) notWords.add(l.lyric)
  if (notWords.size)
    chart
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .forEach((line, i) => {
        if (notWords.has(line.replace(/\s+$/, ''))) out.add(i + 1)
      })
  return [...out].sort((a, b) => a - b)
}

function inputSummary(chart: string, r: Reading) {
  const unread = unreadLines(chart, r.song)
  let textLines = 0
  let noChord = 0
  for (const s of r.song.sections)
    for (const l of s.lines) {
      if (looksLikeLyric(l.lyric)) textLines++
      noChord += l.chords.filter((c) => isNoChord(c.symbol)).length
    }
  return {
    summary: {
      section_count: r.song.sections.length,
      parsed_chord_count: r.occurrences.length,
      distinct_symbol_count: new Set(r.occurrences.map((o) => o.symbol)).size,
      unread_line_numbers: unread,
      text_line_count: textLines,
      no_chord_marker_count: noChord,
    },
    limitations: limitationsOf(chart, r, { unread, textLines, noChord }),
  }
}

function occurrenceOut(r: Reading, d: Derived, i: number): Occurrence {
  const c = r.chords[i]
  return {
    address: d.address[i],
    ordinal: i,
    line_in_section: d.line[i],
    symbol: c.symbol,
    tones: c.notes,
    quality_stated: c.qualityCertain,
    read_in: centreOut(c.centre),
    numeral: c.romanNumeral,
    function: c.function,
    relationship: c.relationship,
    is_diatonic: c.isDiatonic,
    outside_notes: c.nonKeyNotes ?? [],
    borrowed_from: c.borrowedFrom ?? [],
    target: c.target,
    cadence: d.cadence[i],
    fact_ids: d.factIdsByOrdinal[i],
  }
}

const envelope = (o: FacadeOptions) => ({
  schema_version: SCHEMA_VERSION,
  engine_version: o.engineVersion ?? 'unversioned',
  request_id: o.requestId ?? crypto.randomUUID(),
})

// ------------------------------------------------------------- entrypoints ---

/** Tool A, `analyse_chord_chart`: the whole chart, its home, sections and facts. */
export function analyseChart(raw: unknown, options: FacadeOptions = {}): Outcome<AnalysisResult> {
  const v = validate(AnalyseInput, raw)
  if (!v.ok) return v
  const input = v.value
  const override = normaliseOverride(input.key_override)
  const p = prepare(input.chart, override)
  if (!p.ok) return p
  const r = p.value
  const total = r.occurrences.length
  if (input.detail === 'full' && input.occurrence_offset >= total)
    return fail('INVALID_INPUT', `occurrence_offset ${input.occurrence_offset} is past the chart's last chord (it has ${total}).`, 'correct_arguments', { total_occurrences: total })

  const d = derive(r)
  const home = homeOf(r, d.facts)
  const { summary, limitations } = inputSummary(input.chart, r)
  const full = input.detail === 'full'
  const from = full ? input.occurrence_offset : 0
  const base: AnalysisResult = {
    ...envelope(options),
    status: home.certainty === 'insufficient' ? 'insufficient_evidence' : summary.unread_line_numbers.length ? 'partial' : 'ok',
    scope: SCOPE,
    input: { title: input.title ?? null, artist: input.artist ?? null, key_override: override ? centreOut(override) : null },
    input_summary: summary,
    home,
    sections: d.sections,
    facts: d.facts,
    detail_window: { detail: input.detail, from_ordinal: from, to_ordinal: from, total_occurrences: total, complete: false, next_offset: null },
    limitations: input.title || input.artist ? [...limitations, { code: 'TITLE_NOT_USED', text: 'The title and artist are labels only; the analysis comes from the chart supplied, not from any recording or published version.' }] : limitations,
  }
  // Whole-chart context is computed; only then is a window chosen. Up to
  // `detailWindow` readings, fewer when the budget is reached — the range
  // says which, and `next_offset` where to go on. Nothing is cut silently.
  const budget = options.maxResultChars ?? MAX_RESULT_CHARS
  let size = JSON.stringify(base).length + (full ? '"occurrences":[],'.length : 0)
  const occurrences: Occurrence[] = []
  if (full)
    for (let i = from; i < Math.min(total, from + LIMITS.detailWindow); i++) {
      const o = occurrenceOut(r, d, i)
      const add = JSON.stringify(o).length + 1
      if (size + add > budget) break
      size += add
      occurrences.push(o)
    }
  if (size > budget || (full && occurrences.length === 0))
    return fail(
      'RESULT_TOO_LARGE',
      full
        ? 'The summary of this chart leaves no room for per-chord detail. Use detail "summary", and inspect single chords.'
        : 'The summary for this chart is too large. Send a shorter chart, or each repeated section once.',
      full ? 'use_summary' : 'shorten_chart',
    )
  const to = from + occurrences.length
  const result: AnalysisResult = {
    ...base,
    ...(full ? { occurrences } : {}),
    detail_window: { detail: input.detail, from_ordinal: from, to_ordinal: to, total_occurrences: total, complete: from === 0 && to === total, next_offset: full && to < total ? to : null },
  }
  return { ok: true, value: result }
}

/** Tool B, `inspect_chord_occurrence`: one chord, read with the whole chart around it. */
export function inspectOccurrence(raw: unknown, options: FacadeOptions = {}): Outcome<InspectionResult> {
  const v = validate(InspectInput, raw)
  if (!v.ok) return v
  const input = v.value
  const override = normaliseOverride(input.key_override)
  const p = prepare(input.chart, override)
  if (!p.ok) return p
  const r = p.value
  const d = derive(r)
  const i = d.address.findIndex((a) => a.section_index === input.section_index && a.chord_index_in_section === input.chord_index_in_section)
  if (i < 0) {
    const inSection = d.address.filter((a) => a.section_index === input.section_index).length
    return fail(
      'INVALID_OCCURRENCE',
      input.section_index >= r.song.sections.length
        ? `There is no section ${input.section_index} in this chart (it has ${r.song.sections.length}, numbered from 0).`
        : `Section ${input.section_index} has ${inSection} chord${inSection === 1 ? '' : 's'}; there is no chord ${input.chord_index_in_section} (numbered from 0).`,
      'reselect_occurrence',
      { section_count: r.song.sections.length, chords_in_section: inSection },
    )
  }
  const c = r.chords[i]
  const s = d.sections[d.address[i].section_index]
  const prev = r.chords[i - 1]
  const next = r.chords[i + 1]
  const home = homeOf(r, d.facts)
  const { limitations } = inputSummary(input.chart, r)
  return {
    ok: true,
    value: {
      ...envelope(options),
      scope: SCOPE,
      address: d.address[i],
      ordinal: i,
      section: { index: s.index, label: s.label, label_occurrence: s.label_occurrence },
      line_in_section: d.line[i],
      symbol: c.symbol,
      symbol_facts: { tones: c.notes, quality_stated: c.qualityCertain },
      role: {
        read_in: centreOut(c.centre),
        read_in_basis: s.centre_relation === 'own_centre' ? 'own_centre' : r.override ? 'assumed_key' : 'home',
        numeral: c.romanNumeral,
        function: c.function,
        relationship: c.relationship,
        is_diatonic: c.isDiatonic,
        outside_notes: c.nonKeyNotes ?? [],
        borrowed_from: c.borrowedFrom ?? [],
        target: c.target,
        resolves_to_target: c.landing ? c.landing.resolves : null,
      },
      context: {
        previous: prev ? { address: d.address[i - 1], symbol: prev.symbol } : null,
        next: next ? { address: d.address[i + 1], symbol: next.symbol } : null,
        cadence_here: d.cadence[i],
        pivot:
          c.pivot && !c.pivot.direct
            ? { from: centreOut(c.pivot.from), to: centreOut(c.pivot.to), from_numeral: c.pivot.fromNumeral, to_numeral: c.pivot.toNumeral }
            : null,
      },
      voice_leading_options: {
        to_next: next ? nearestMoves(c.notes, next.notes, 2) : [],
        note: 'Theoretical: each tone of this chord symbol to the nearest tone of the next one (two semitones at most). The chart does not say how either chord was voiced or played.',
      },
      home: { selected: home.selected, source: home.source, certainty: home.certainty },
      facts: d.facts.filter((f) => d.factIdsByOrdinal[i].includes(f.id) || (f.type === 'section_centre' && f.section_index === d.address[i].section_index)),
      limitations,
    },
  }
}
