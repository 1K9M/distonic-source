/**
 * The engine's reading of one song, as one JSON-shaped value: the single
 * input to the song-notes writer (src/lib/notes/), its checks, the offline
 * judge, and the model-written liner notes before them (gallery polish 2, C).
 *
 * Chord symbols, section names, numerals, keys, what each outside chord is
 * borrowed from or pointing at, where each chord sits, the note-by-note
 * voice-leading between neighbours (theory/voice.ts), the chord-tone paths
 * and the candidate readings (song-notes pilot, B). Nothing from the sheet's
 * words: `lyricFragment` is never read here, and the published chart has
 * none to begin with.
 */

import { findAmbiguousSpans } from '../src/lib/ambiguity.ts'
import { analyseSheet } from '../src/lib/learn/analyse.ts'
import { cadenceKind } from '../src/lib/cadence.ts'
import { allCandidateReadings, type CandidateReadings } from '../src/lib/candidates.ts'
import { detectKey, detectKeys, type SongKeys } from '../src/lib/key.ts'
import { flattenChords, parseSong } from '../src/lib/parser.ts'
import { conceptForOutside, overviewFor, type KeyReason } from '../src/lib/overview.ts'
import { scoreMoments, type MomentReason } from '../src/lib/interest.ts'
import { tonePaths, type TonePath } from '../src/lib/tonepaths.ts'
import { nearestMoves, type ToneMove } from '../src/lib/theory/voice.ts'
import { pc } from '../src/lib/theory/pitch.ts'
import { scalePcs } from '../src/lib/theory/scales.ts'
import type { AnalysedChord } from '../src/lib/analysis.ts'

const MODE: Record<string, string> = { ionian: 'major (Ionian)', aeolian: 'minor (Aeolian)', dorian: 'Dorian', phrygian: 'Phrygian', lydian: 'Lydian', mixolydian: 'Mixolydian', locrian: 'Locrian' }
export const keyName = (c: { tonic: string; mode: string }) => `${c.tonic} ${MODE[c.mode] ?? c.mode}`

/** Each tone of `a` to the nearest tone of `b`, when it moves by one or two semitones or holds (theory/voice.ts). */
export function voiceLeading(a: string[], b: string[]): string[] {
  return nearestMoves(a, b, 2).map((m) =>
    m.semitones === 0
      ? m.respelled
        ? `${m.from} holds (respelled ${m.to})`
        : `${m.from} holds`
      : `${m.from} → ${m.to} (${m.semitones > 0 ? '+' : ''}${m.semitones} semitone${Math.abs(m.semitones) === 1 ? '' : 's'})`,
  )
}

export interface PayloadChord {
  /** Index across the whole song. */
  index: number
  symbol: string
  numeral: string
  /** 1 for the section's first chord. */
  nth: number
  /** 1 for the section's first line. */
  line: number
  role: string
  outsideNotes: string[]
  tones: string[]
  toNext: string[]
  concept: string | null
  isDiatonic: boolean
  /** The centre the engine read this chord against — a section's own when it modulates. */
  centre: { tonic: string; mode: string }
  /** Tones outside the song's home key (theory/, pitch classes): what "outside the key" means in prose. */
  outsideHome: string[]
  relationship: string
  function: string
  degree: number | null
  target: string | null
  borrowedFrom: string[]
  /** Each tone to its nearest in the next chord, holds included (theory/voice.ts). */
  moves: ToneMove[]
  edges: { sectionStart: boolean; sectionEnd: boolean; lineStart: boolean; lineEnd: boolean; songStart: boolean; songEnd: boolean }
  /** How the phrase ends here, from the chord before; only at a line or section end. */
  cadence: 'perfect' | 'plagal' | 'deceptive' | null
  /** The interesting-moments score and its typed reason (interest.ts), when above the floor. */
  moment: { score: number; reason: MomentReason } | null
  /** Motion only: a pivot's two numerals. Section keys are never a claimable fact. */
  pivot: { fromNumeral: string; toNumeral: string } | null
}

export interface PayloadSection {
  /** Lowercased, as the liner notes key sections. */
  section: string
  /** As written in the chart. */
  name: string
  /** The section's place in the song, 0-based. */
  index: number
  /** 1 for the first time this name appears, 2 for the second… */
  occurrence: number
  outside: boolean
  moves: string[]
  /** An earlier section playing exactly these chords, by `index`; null if none. */
  repeatOf: number | null
  chords: PayloadChord[]
}

export interface Payload {
  title: string
  artist: string | null
  /** FNV-1a of the chart: the seed for pool selection. */
  hash: string
  key: string
  keyReason: string
  keyDetail: {
    tonic: string
    mode: string
    reason: KeyReason
    /** The owner set this key; the detector's doubts are not the song's. */
    override: boolean
    confidence: number | null
    runnerUp: { tonic: string; mode: string } | null
    /** The runner-up is close enough to say so. */
    close: boolean
  }
  sectionKeys: { section: string; key: string }[]
  sections: PayloadSection[]
  /** Section names that must get a paragraph, in first-appearance order. */
  mustCover: string[]
  /** Section names that are wholly inside the key with no detected move. */
  inside: string[]
  /** Every distinct chord in context: the per-chord notes' checklist. */
  chordList: { symbol: string; section: string; numeral: string; concept: string | null }[]
  paths: TonePath[]
  readings: CandidateReadings[]
  /** No voicing is known: prose may not claim a top note, a bass line or a melody. */
  voicing: false
}

function role(c: AnalysedChord): string {
  const r: string[] = [c.isDiatonic ? `diatonic ${c.function}` : `${c.relationship}, ${c.function}`]
  if (c.target) r.push(`points at ${c.target}`)
  if (c.borrowedFrom?.length) r.push(`borrowed from ${c.borrowedFrom[0]}`)
  if (c.pivot) r.push(`pivot from ${keyName(c.pivot.from)} to ${keyName(c.pivot.to)}`)
  return r.join('; ')
}

export function chartHash(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export function buildPayload(entry: { title: string; artist: string | null; chords: string; key_override: string | null }): Payload {
  const { chords, sectionNames, detections, home } = analyseSheet(entry.chords, entry.key_override)
  const occurrences = flattenChords(parseSong(entry.chords))
  const detected = detectKeys(occurrences)
  const override = !!entry.key_override
  // An override is the song's key: the reason is looked for there, not in the detector's.
  const keys: SongKeys = override ? { ...detected, home, sections: detected.sections.map((s) => ({ ...s, centre: home, isModulation: false })) } : detected
  const ov = overviewFor(chords, keys, detections)!
  const reason =
    ov.reason.kind === 'colour'
      ? `the ${ov.reason.symbol} (${ov.reason.numeral}) is the chord that gives the mode its colour`
      : ov.reason.kind === 'cadence'
        ? `most sections come to rest on ${ov.reason.tonic}`
        : ov.reason.kind === 'tonic'
          ? `${ov.reason.tonic} is the chord it keeps returning to`
          : 'every chord fits the scale'
  const ambiguous = findAmbiguousSpans(occurrences, (w) => ({ candidates: detectKey(w).all }))
  const moments = new Map(scoreMoments(chords, ambiguous).map((m) => [m.index, m]))
  const homePcs = scalePcs(home.tonic, home.mode)
  const runner = detected.global.runnersUp.find((r) => r.tonic !== home.tonic || r.mode !== home.mode) ?? null

  const sections: PayloadSection[] = []
  const seenName = new Map<string, number>()
  let current: PayloadSection | null = null
  let lastSection = -1
  let line = 0
  let lastLine = -1
  chords.forEach((c, i) => {
    const o = c.occurrence
    if (o.sectionIndex !== lastSection) {
      lastSection = o.sectionIndex
      const written = sectionNames[o.sectionIndex] || 'Song'
      const name = written.toLowerCase()
      const occ = (seenName.get(name) ?? 0) + 1
      seenName.set(name, occ)
      current = { section: name, name: written, index: o.sectionIndex, occurrence: occ, outside: false, moves: [], repeatOf: null, chords: [] }
      sections.push(current)
      line = 0
      lastLine = -1
    }
    if (o.lineIndex !== lastLine) {
      line++
      lastLine = o.lineIndex
    }
    const next = chords[i + 1]
    const prev = chords[i - 1]
    const lineEnd = !next || next.occurrence.sectionIndex !== o.sectionIndex || next.occurrence.lineIndex !== o.lineIndex
    const lineStart = !prev || prev.occurrence.sectionIndex !== o.sectionIndex || prev.occurrence.lineIndex !== o.lineIndex
    const k = (lineEnd || o.isSectionEnd) && prev && prev.occurrence.sectionIndex === o.sectionIndex ? cadenceKind(c, prev) : 'other'
    const m = moments.get(i)
    current!.chords.push({
      index: i,
      symbol: c.symbol,
      numeral: c.romanNumeral,
      nth: current!.chords.length + 1,
      line,
      role: role(c),
      outsideNotes: c.nonKeyNotes ?? [],
      tones: c.notes,
      toNext: next ? voiceLeading(c.notes, next.notes) : [],
      // The link the site draws for this chord: a detected concept at it, else the outside-chord page.
      concept: detections.find((d) => d.ordinal === i)?.concept ?? conceptForOutside(c),
      isDiatonic: c.isDiatonic,
      centre: { tonic: c.centre.tonic, mode: c.centre.mode },
      outsideHome: homePcs ? c.notes.filter((n) => !homePcs.has(pc(n) ?? -1)) : c.nonKeyNotes,
      relationship: c.relationship,
      function: c.function,
      degree: c.degree,
      target: c.target,
      borrowedFrom: c.borrowedFrom,
      moves: next ? nearestMoves(c.notes, next.notes, 2) : [],
      edges: { sectionStart: o.isSectionStart, sectionEnd: o.isSectionEnd, lineStart, lineEnd, songStart: o.isSongStart, songEnd: o.isSongEnd },
      cadence: k === 'other' ? null : k,
      moment: m ? { score: Math.round(m.score * 100) / 100, reason: m.reason } : null,
      pivot: c.pivot && !c.pivot.direct ? { fromNumeral: c.pivot.fromNumeral, toNumeral: c.pivot.toNumeral } : null,
    })
    if (current!.chords[current!.chords.length - 1].outsideHome.length) current!.outside = true
  })
  for (const d of detections) {
    const s = sectionOf(sections, d.ordinal)
    if (!s) continue
    // Phase 85b, item 22: a pattern tag must describe the section it lands on.
    if (!tagFits(d.concept, s)) {
      const c = s.chords.find((x) => x.index === d.ordinal)
      if (c && c.concept === d.concept) c.concept = conceptForOutside(chords[d.ordinal])
      continue
    }
    if (!s.moves.includes(d.concept)) s.moves.push(d.concept)
  }
  // A section that plays an earlier section's chords — the same sequence, or the same loop round a
  // different number of times — is a repeat of it.
  const loopOf = (syms: string[]) => {
    for (let len = 1; len <= syms.length / 2; len++) if (syms.length % len === 0 && syms.every((x, i) => x === syms[i % len])) return syms.slice(0, len).join(' ')
    return syms.join(' ')
  }
  for (const s of sections) {
    const mine = loopOf(s.chords.map((c) => c.symbol))
    const earlier = sections.find((x) => x.index < s.index && loopOf(x.chords.map((c) => c.symbol)) === mine)
    s.repeatOf = earlier ? earlier.index : null
  }
  const names = [...new Set(sections.map((s) => s.section))]
  const mustCover = names.filter((n) => sections.some((s) => s.section === n && (s.outside || s.moves.length > 0)))
  const inside = names.filter((n) => !mustCover.includes(n))
  const chordList: Payload['chordList'] = []
  const seen = new Set<string>()
  for (const s of sections)
    for (const c of s.chords) {
      const k = `${c.symbol}|${s.section}`
      if (seen.has(k)) continue
      seen.add(k)
      chordList.push({ symbol: c.symbol, section: s.section, numeral: c.numeral, concept: c.concept })
    }
  return {
    title: entry.title,
    artist: entry.artist,
    hash: chartHash(entry.chords),
    key: keyName(home),
    keyReason: reason,
    keyDetail: {
      tonic: home.tonic,
      mode: home.mode,
      reason: ov.reason,
      override,
      confidence: override ? null : Math.round(detected.homeConfidence * 1000) / 1000,
      runnerUp: override || !runner ? null : { tonic: runner.tonic, mode: runner.mode },
      close: !override && !!runner && detected.homeConfidence < 0.25,
    },
    sectionKeys: keys.sections.filter((s) => s.isModulation).map((s) => ({ section: (s.name || '').toLowerCase(), key: keyName(s.centre) })),
    sections,
    mustCover,
    inside,
    chordList,
    paths: tonePaths(chords),
    readings: allCandidateReadings(chords),
    voicing: false,
  }
}

/**
 * Phase 85b, item 22: the engine places its "three chords" and "four-chord
 * loop" readings at a chord; the section they land on gets the tag only when
 * it is that shape — three chords (I, IV, V, sevenths counted as their
 * triad), or four distinct chords. Hallelujah's F Am C G chorus is neither a
 * three-chord section; Man in the Mirror's five-chord verse is not a
 * four-chord loop.
 */
export function tagFits(concept: string, s: PayloadSection): boolean {
  if (concept === 'three-chords') return new Set(s.chords.map((c) => /^[b#]?[ivIV]+/.exec(c.numeral)?.[0].toUpperCase() ?? c.symbol)).size <= 3
  if (concept === 'four-chord-loop') return new Set(s.chords.map((c) => c.symbol)).size === 4
  return true
}

function sectionOf(sections: PayloadSection[], ordinal: number): PayloadSection | undefined {
  let at = 0
  for (const s of sections) {
    if (ordinal < at + s.chords.length) return s
    at += s.chords.length
  }
  return undefined
}
