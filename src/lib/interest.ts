import { Note } from 'tonal'
import type { AnalysedChord } from './analysis'
import type { AmbiguousSpan } from './ambiguity'
import { NUMERAL_RARITY, UNKNOWN_RARITY } from './rarity.ts'

/**
 * Which bars are worth studying.
 *
 * A song is forty chords and four that matter, and the Expert explanation level
 * already concedes that ordinary chords say almost nothing. Without this you
 * have to read the whole song to find the two bars worth looking at, which is a
 * linear scan over a very sparse signal.
 *
 * Rarity is measured, not asserted: `rarity.ts` is generated from the corpus,
 * so "unusual" means unusual in 890 real songs rather than unusual to whoever
 * wrote the rule.
 */

/**
 * Why a bar is worth a second look — as a fact, not as a sentence.
 *
 * This was English prose built in the analyser and handed to every phrasebook
 * to interpolate verbatim, which put "secondary dominant of six minor" in the
 * middle of a Japanese brief. Analysis producing prose is the one thing the
 * facts/composer split exists to prevent, and this was it doing exactly that.
 *
 * Roman numerals travel: `V/vi` is `V/vi` in all five languages. Only English
 * speaks them aloud.
 */
export type MomentReason =
  | { kind: 'direct-key-change'; to: string }
  | { kind: 'pivot'; from: string; to: string }
  | { kind: 'secondary-dominant'; target: string }
  | { kind: 'tritone-sub'; target: string }
  | { kind: 'modal-interchange'; numeral: string; tonic: string; mode: string }
  | { kind: 'chromatic-mediant'; numeral: string }
  | { kind: 'ambiguous' }
  | { kind: 'outside-key'; numeral: string }
  | { kind: 'uncommon'; numeral: string }

export interface Moment {
  index: number
  score: number
  /** Short and specific: a secondary dominant of vi, not "interesting chord". */
  reason: MomentReason
  chord: AnalysedChord
}

const W_RARITY = 1.0
const W_NON_DIATONIC = 2.0
const W_RELATIONSHIP = 2.5
const W_PIVOT = 5.0
const W_VOICE_LEADING = 0.35
const W_AMBIGUITY = 2.0
/** Below this a chord is ordinary and does not belong on the rail at all. */
const FLOOR = 4.0

/**
 * Conditioned on the mode. `iv` and `v` are borrowed in a major key and the
 * diatonic norm in a minor one — scoring them from a single global frequency
 * rated every plain minor song as full of interesting moments.
 */
function rarityOf(numeral: string, mode: string): number {
  const base = numeral.replace(/\/.*$/, '').replace(/(maj|ø|°|\+)?\d*$/, '')
  return NUMERAL_RARITY[`${mode}|${base}`] ?? UNKNOWN_RARITY
}

/** Total semitone movement between two chords' pitch-class sets. */
function voiceLeadingDistance(a: AnalysedChord, b: AnalysedChord): number {
  const from = a.notes.map((n) => Note.chroma(n)!)
  const to = b.notes.map((n) => Note.chroma(n)!)
  if (!from.length || !to.length) return 0
  // Each note of the second chord, to its nearest note in the first.
  let total = 0
  for (const t of to) {
    let best = 12
    for (const f of from) {
      const d = Math.min((((t - f) % 12) + 12) % 12, (((f - t) % 12) + 12) % 12)
      best = Math.min(best, d)
    }
    total += best
  }
  return total / to.length
}

function reasonFor(
  c: AnalysedChord,
  pivot: boolean,
  ambiguous: boolean,
): MomentReason {
  if (pivot && c.pivot)
    return c.pivot.direct
      ? { kind: 'direct-key-change', to: c.pivot.to.tonic }
      : { kind: 'pivot', from: c.pivot.fromNumeral, to: c.pivot.toNumeral }
  switch (c.relationship) {
    case 'secondary-dominant':
      return { kind: 'secondary-dominant', target: c.target ?? '' }
    case 'tritone-sub':
      return { kind: 'tritone-sub', target: c.target ?? '' }
    case 'modal-interchange': {
      // Keep the tonic: "borrowed from ionian" is ambiguous, and the useful
      // fact is which parallel scale — "borrowed from C Ionian" on a section
      // reading as C minor says a great deal in four words.
      const [tonic = '', mode = ''] = (c.borrowedFrom[0] ?? '').split(/\s+/)
      return { kind: 'modal-interchange', numeral: c.romanNumeral, tonic, mode }
    }
    case 'chromatic-mediant':
      return { kind: 'chromatic-mediant', numeral: c.romanNumeral }
    default:
      break
  }
  if (ambiguous) return { kind: 'ambiguous' }
  if (!c.isDiatonic) return { kind: 'outside-key', numeral: c.romanNumeral }
  return { kind: 'uncommon', numeral: c.romanNumeral }
}

/**
 * Every chord above the floor, scored, in playing order — before the budget.
 * The song-notes ranker (notes/rank.ts) reads these per section; the rail
 * reads `findMoments`, which is this cut to the budget.
 */
export function scoreMoments(
  chords: AnalysedChord[],
  ambiguous: AmbiguousSpan[] = [],
): Moment[] {
  const scored: Moment[] = []

  chords.forEach((c, i) => {
    const inSpan = ambiguous.some((a) => i >= a.startIndex && i < a.endIndex)
    let score = 0

    score += (rarityOf(c.romanNumeral, c.centre.mode) - 2) * W_RARITY
    if (!c.isDiatonic) score += W_NON_DIATONIC
    if (c.relationship !== 'diatonic' && c.relationship !== 'unknown') score += W_RELATIONSHIP
    if (c.pivot) score += W_PIVOT
    if (inSpan) score += W_AMBIGUITY

    const prev = chords[i - 1]
    if (prev) score += voiceLeadingDistance(prev, c) * W_VOICE_LEADING

    if (score < FLOOR) return
    scored.push({ index: i, score, reason: reasonFor(c, !!c.pivot, inSpan), chord: c })
  })
  return scored
}

export function findMoments(
  chords: AnalysedChord[],
  ambiguous: AmbiguousSpan[] = [],
): Moment[] {
  const scored = scoreMoments(chords, ambiguous)
  scored.sort((a, b) => b.score - a.score)

  /**
   * How many to surface scales with the song rather than being a fixed count —
   * a fixed count pads a plain song with its least-boring chords, which is the
   * failure mode this feature exists to avoid.
   */
  const budget = Math.max(3, Math.round(chords.length / 6))
  return scored.slice(0, budget)
}
