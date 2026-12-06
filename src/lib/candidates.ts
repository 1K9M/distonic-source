/**
 * Candidate readings (song-notes pilot, B2): when a chord can fairly be read
 * two ways, both, each with the condition that makes it so.
 *
 * Two sources. Every relationship the engine's own tests accept
 * (`relationshipCandidates`, already computed and until now thrown away after
 * the first), and three readings those tests cannot produce:
 *
 *   III / V/vi   a major III in a major key: a chromatic mediant, and also the
 *                dominant of vi — its third is vi's leading tone. Whether vi
 *                actually follows is recorded, not assumed (Creep's B goes to
 *                C instead of Em).
 *   ♭II / subV   a major or dominant chord a semitone above the tonic, only
 *                when its quality and the chord after it fit a tritone
 *                substitute for V.
 *   ♭VII / backdoor  ♭VII(7) with iv right before it: borrowed from the
 *                parallel minor, and the backdoor dominant into I.
 *
 * No generic "dispute" flag: a chord with one reading has one.
 */

import { relationshipCandidates, type AnalysedChord } from './analysis.ts'
import { degree, parseNote, readChord, spell, spellAbove } from './theory/index.ts'

export interface Reading {
  numeral: string
  relationship: string
  condition: string
}

export interface CandidateReadings {
  index: number
  symbol: string
  readings: Reading[]
  /** For III / V/vi: the tone that leans, where it leans, and whether that chord comes next. */
  leaning?: { tone: string; to: string; target: string; targetFollows: boolean; next: string | null }
}

const quality = (symbol: string) => {
  const r = readChord(symbol)
  if (r.kind !== 'chord') return null
  const iv = r.family.intervals
  return { root: spell(r.root), major: iv.includes('3M') && iv.includes('5P'), minor: iv.includes('3m'), dom7: iv.includes('3M') && iv.includes('7m'), third: r.tones[iv.indexOf('3M')] ? spell(r.tones[iv.indexOf('3M')]) : null }
}

/** The readings for one chord in context; null when it has fewer than two. */
export function candidateReadings(chords: AnalysedChord[], i: number): CandidateReadings | null {
  const c = chords[i]
  if (!c || c.isDiatonic) return null
  const next = chords[i + 1]
  const prev = chords[i - 1]
  const readings: Reading[] = relationshipCandidates(c.symbol, c.centre, { nextSymbol: next?.symbol }).map((r) => ({ numeral: r.numeral, relationship: r.relationship, condition: r.condition }))
  const q = quality(c.symbol)
  const d = q ? degree(c.centre.tonic, q.root) : null
  let leaning: CandidateReadings['leaning']

  // III and V/vi, in a major key.
  if (q && d && c.centre.mode === 'ionian' && d.numeral === 'III' && (q.major || q.dom7) && q.third) {
    const viRoot = degreeRoot(c.centre.tonic, 9, 5)
    const follows = !!next && next.degree === 6 && !!quality(next.symbol)?.minor
    if (!readings.some((r) => r.numeral.startsWith('III'))) readings.push({ numeral: 'III', relationship: 'chromatic-mediant', condition: 'major chord on the third degree of a major key' })
    if (!readings.some((r) => r.numeral === 'V/vi')) readings.push({ numeral: 'V/vi', relationship: 'secondary-dominant', condition: follows ? 'major III, and vi follows' : 'major III: its third is the leading tone of vi, which does not follow' })
    leaning = { tone: q.third, to: viRoot, target: 'vi', targetFollows: follows, next: next?.symbol ?? null }
  }

  // bII and the tritone substitute for V.
  if (q && d && d.numeral === 'bII' && (q.major || q.dom7) && next && next.degree === 1) {
    if (!readings.some((r) => r.relationship === 'tritone-sub') && q.dom7) readings.push({ numeral: 'subV/I', relationship: 'tritone-sub', condition: 'dominant seventh a semitone above the tonic, and it resolves there' })
    if (!readings.some((r) => r.numeral.startsWith('bII'))) readings.push({ numeral: 'bII', relationship: 'modal-interchange', condition: 'major chord on the lowered second, as in Phrygian' })
  }

  // bVII and the backdoor dominant: only with iv right before it.
  if (q && d && d.numeral === 'bVII' && (q.major || q.dom7) && prev && prev.degree === 4 && quality(prev.symbol)?.minor) {
    if (!readings.some((r) => r.numeral.startsWith('bVII'))) readings.push({ numeral: 'bVII', relationship: 'modal-interchange', condition: 'major chord on the lowered seventh, from the parallel minor' })
    readings.push({ numeral: 'bVII7 (backdoor)', relationship: 'backdoor-dominant', condition: `iv before it${next?.degree === 1 ? ', I after it' : ''}` })
  }

  const unique = readings.filter((r, k) => readings.findIndex((x) => x.numeral === r.numeral) === k)
  return unique.length >= 2 ? { index: i, symbol: c.symbol, readings: unique, ...(leaning ? { leaning } : {}) } : null
}

/** The root a given number of semitones and letters above a tonic: vi of G is E. */
function degreeRoot(tonic: string, semitones: number, letters: number): string {
  const t = parseNote(tonic)
  return t ? spell(spellAbove(t, letters, semitones)) : tonic
}

/** Every chord in the song with two or more readings. */
export function allCandidateReadings(chords: AnalysedChord[]): CandidateReadings[] {
  const out: CandidateReadings[] = []
  chords.forEach((_, i) => {
    const r = candidateReadings(chords, i)
    if (r) out.push(r)
  })
  return out
}
