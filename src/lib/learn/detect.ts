/**
 * Which concepts a song uses, and where (phase 75, §5/§6).
 *
 * Nothing here analyses music. It reads what the engine already found —
 * a chord's relationship to its key, its numeral, the cadence at a phrase
 * end, the pivot of a key change — and names the concept each finding
 * belongs to. Two patterns are read over the engine's numerals here, in
 * the learn layer, without touching the analysis: the four-chord loop
 * (I–V–vi–IV or a rotation, repeated at least twice) and the ii–V–I in
 * the home key (owner's answers, 2026-09-21).
 *
 * Runs in the browser on every analysis and in the Worker at publish
 * time (server/learn.mjs), so it takes the analysed chords and nothing
 * with a DOM in it.
 */

import { Note } from 'tonal'
import type { AnalysedChord } from '../analysis.ts'
import { cadenceKind } from '../cadence.ts'
import type { TonalCentre } from '../types.ts'
import { CONCEPTS, CONCEPT_IDS, type ConceptId, type EngineTag } from './concepts.ts'

export interface Detection {
  concept: ConceptId
  /** Index into the analysed chords, i.e. the occurrence's ordinal. */
  ordinal: number
  sectionIndex: number
  /** The section's name as the sheet declared it, lower-cased; '' when unnamed. */
  section: string
  symbol: string
}

const MAJORISH = new Set(['ionian', 'lydian', 'mixolydian'])
const isMajorKey = (c: TonalCentre) => MAJORISH.has(c.mode)
const isMinorKey = (c: TonalCentre) => !MAJORISH.has(c.mode)

const semitonesUp = (from: string, to: string) => ((Note.chroma(to)! - Note.chroma(from)!) % 12 + 12) % 12

/** The engine's findings on one chord, as tags: a hinge chord can also end a phrase. */
export function tagsOf(chord: AnalysedChord, prev: AnalysedChord | undefined): EngineTag[] {
  const out: EngineTag[] = []
  const phraseEnd = chord.occurrence.isSectionEnd || chord.occurrence.isSongEnd
  if (phraseEnd && prev && prev.isDiatonic && sameCentre(prev.centre, chord.centre)) {
    const c = cadenceKind(chord, prev)
    if (c === 'perfect') out.push('cadence:perfect')
    else if (c === 'plagal') out.push('cadence:plagal')
    else if (c === 'deceptive' || (prev.degree === 5 && /^bVI(?![a-z])/.test(chord.romanNumeral))) out.push('cadence:deceptive')
  }
  if (chord.relationship === 'secondary-dominant') out.push('secondary-dominant')
  // The owner, 2026-10-04: the Phrygian ♭II, in any key (Toxic's D♭ in C minor).
  if (chord.relationship === 'modal-interchange' && /^bII(?![IV])/.test(chord.romanNumeral)) out.push('borrowed:bII')
  if (chord.relationship === 'modal-interchange' && isMajorKey(chord.centre)) {
    if (/^iv(?![a-z])/.test(chord.romanNumeral)) out.push('borrowed:iv')
    if (/^bVII(?![a-z])/.test(chord.romanNumeral)) out.push('borrowed:bVII')
  }
  if (chord.pivot) {
    const { from, to } = chord.pivot
    const up = semitonesUp(from.tonic, to.tonic)
    if (isMajorKey(from) && isMinorKey(to) && up === 9) out.push('modulation:relative')
    else if (isMinorKey(from) && isMajorKey(to) && up === 3) out.push('modulation:relative')
    else if ((up === 1 || up === 2) && from.mode === to.mode) out.push('modulation:lift')
  }
  return out
}

const sameCentre = (a: TonalCentre, b: TonalCentre) => a.tonic === b.tonic && a.mode === b.mode

const BY_TAG: Partial<Record<EngineTag, ConceptId>> = {}
for (const id of CONCEPT_IDS) for (const t of CONCEPTS[id].engineTags) BY_TAG[t] = id

/** The numeral's degree part — `ii7` → `ii`, `V7/IV` → `V`, `bVI` → `bVI`. */
export function baseNumeral(chord: AnalysedChord): string {
  const m = /^([b#]?)([ivIV]+)/.exec(chord.romanNumeral)
  return m ? m[1] + m[2] : ''
}

const LOOP = ['I', 'V', 'vi', 'IV']
const ROTATIONS = LOOP.map((_, r) => [...LOOP.slice(r), ...LOOP.slice(0, r)])

/**
 * A section whose chords are one short pattern played round and round: the
 * deceptive cadence is never counted inside one (owner's answer 1) — there
 * is no ending to fake.
 */
export function isLoopingSection(section: AnalysedChord[]): boolean {
  const bases = section.map(baseNumeral)
  for (let len = 2; len <= 4; len++) {
    if (bases.length < len * 2 || bases.length % len !== 0) continue
    if (bases.every((b, i) => b === bases[i % len])) return true
  }
  return false
}

/** Four-chord loops: I–V–vi–IV or a rotation, played at least twice in a row, diatonic to one key. */
export function fourChordLoops(chords: AnalysedChord[]): number[] {
  const out: number[] = []
  let i = 0
  while (i + 8 <= chords.length) {
    const window = chords.slice(i, i + 8)
    const bases = window.map(baseNumeral)
    const ok = window.every((c) => c.isDiatonic && sameCentre(c.centre, window[0].centre)) && ROTATIONS.some((rot) => bases.every((b, k) => b === rot[k % 4]))
    if (ok) {
      out.push(i)
      // Skip past this loop, however many times it repeats.
      let j = i + 8
      while (j < chords.length && chords[j].isDiatonic && baseNumeral(chords[j]) === bases[(j - i) % 4] && sameCentre(chords[j].centre, window[0].centre)) j++
      i = j
    } else i++
  }
  return out
}

/** ii–V–I in the home key, with or without sevenths; the index of the ii. */
export function twoFiveOnes(chords: AnalysedChord[], home: TonalCentre): number[] {
  const out: number[] = []
  for (let i = 0; i + 2 < chords.length; i++) {
    const [a, b, c] = [chords[i], chords[i + 1], chords[i + 2]]
    if (!(a.isDiatonic && b.isDiatonic && c.isDiatonic)) continue
    if (!(sameCentre(a.centre, home) && sameCentre(b.centre, home) && sameCentre(c.centre, home))) continue
    if (baseNumeral(a) === 'ii' && baseNumeral(b) === 'V' && baseNumeral(c) === 'I') out.push(i)
  }
  return out
}

/** The centre most of the song sits in — the home key, when the caller has not said. */
function homeOf(chords: AnalysedChord[]): TonalCentre {
  const counts = new Map<string, { n: number; centre: TonalCentre }>()
  for (const c of chords) {
    const k = `${c.centre.tonic} ${c.centre.mode}`
    const e = counts.get(k) ?? { n: 0, centre: c.centre }
    e.n++
    counts.set(k, e)
  }
  return [...counts.values()].sort((x, y) => y.n - x.n)[0]?.centre ?? { tonic: 'C', mode: 'ionian' }
}

/** `sectionNames` is the sheet's declared names by section index, for "mostly in choruses". */
export function detectConcepts(chords: AnalysedChord[], sectionNames: string[] = [], home: TonalCentre = homeOf(chords)): Detection[] {
  const out: Detection[] = []
  const at = (i: number, concept: ConceptId): Detection => ({
    concept,
    ordinal: i,
    sectionIndex: chords[i].occurrence.sectionIndex,
    section: (sectionNames[chords[i].occurrence.sectionIndex] ?? '').toLowerCase(),
    symbol: chords[i].symbol,
  })
  const looping = new Map<number, boolean>()
  const inLoop = (i: number) => {
    const s = chords[i].occurrence.sectionIndex
    if (!looping.has(s)) looping.set(s, isLoopingSection(chords.filter((c) => c.occurrence.sectionIndex === s)))
    return looping.get(s)!
  }
  chords.forEach((chord, i) => {
    for (const tag of tagsOf(chord, chords[i - 1])) {
      const concept = BY_TAG[tag]
      if (!concept) continue
      if (tag === 'cadence:deceptive' && inLoop(i)) continue
      out.push(at(i, concept))
    }
  })
  for (const i of fourChordLoops(chords)) out.push(at(i, 'four-chord-loop'))
  for (const i of twoFiveOnes(chords, home)) out.push(at(i, 'two-five-one'))
  return out.sort((a, b) => a.ordinal - b.ordinal)
}

/**
 * The badge (§6): the most interesting concept the song uses, or null.
 * Lowest interestRank wins; ties go to the first occurrence in a chorus,
 * else the first occurrence.
 */
export function badgeFor(detections: Detection[]): Detection | null {
  if (detections.length === 0) return null
  const rank = (d: Detection) => CONCEPTS[d.concept].interestRank
  const best = Math.min(...detections.map(rank))
  const top = detections.filter((d) => rank(d) === best)
  return top.find((d) => /chorus|refrain|estribillo|refrão|サビ/.test(d.section)) ?? top[0]
}
