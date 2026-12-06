import { Note } from 'tonal'
import { keyLabel } from './i18n/notes'
import { phrasesFor } from './compose/registry'
import { currentLocale } from './i18n/locale'
import { analyseChord } from './analysis'
import { centreNotes } from './key'
import type { TonalCentre } from './types'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())


/**
 * Spans that are genuinely in two keys at once.
 *
 * Distinct from exposing the detector's uncertainty (R2): this is not "the
 * algorithm is unsure", it is "the music is doing two things". A pivot region
 * belongs to the key it is leaving and the key it is entering simultaneously,
 * and forcing one label onto it destroys the thing worth hearing.
 *
 * The condition is deliberately two-sided and span-based rather than a single
 * margin. Modulation detection uses a one-sided margin and manages only 19%
 * precision; reusing that shape here would paint half of every song ambiguous.
 */

/**
 * How close the top two candidates must be, as a fraction of the winner's
 * score, before a section counts as being in both keys.
 *
 * Chosen empirically — `make eval-ambiguity`. The corpus does not label
 * ambiguity, so there is no accuracy to optimise. The criterion, fixed before
 * looking at the numbers, was DISCRIMINATION: how much more often does a
 * threshold flag sections in songs that genuinely modulate than sections in
 * songs that never do?
 *
 *     gap     flagged: modulating / plain     lift
 *    0.010          10.3%   /   5.0%         2.07x
 *    0.020          22.2%   /  10.5%         2.12x   <- peak
 *    0.050          36.6%   /  20.5%         1.78x
 *    0.120          70.1%   /  52.6%         1.33x
 *    0.200          95.4%   /  94.0%         1.02x   <- pure noise
 *
 * 0.02 is the peak and is what ships. A looser threshold degrades smoothly to
 * flagging everything, which is the failure mode this condition exists to
 * avoid.
 *
 * Honest caveat on the anchor: "modulates" is a proxy for "contains an
 * ambiguous passage", not the same thing. A song can be genuinely ambiguous
 * somewhere without ever changing key, so some of the 10.5% base rate in
 * non-modulating songs is signal rather than error — which means the true lift
 * is understated, not overstated.
 */
export const AMBIGUITY_GAP = 0.02

/** The two keys must actually be different centres, not two names for one. */
function distinct(a: TonalCentre, b: TonalCentre): boolean {
  return a.tonic !== b.tonic || a.mode !== b.mode
}

export interface AmbiguousSpan {
  /** Chord ordinals the span covers, half-open. */
  startIndex: number
  endIndex: number
  name: string
  /** The settled reading. */
  primary: TonalCentre
  /** The reading that is nearly as good. */
  secondary: TonalCentre
  /** Gap as a fraction of the winning score. Smaller is more ambiguous. */
  gap: number
  /** Chords in this section that belong to both keys — the common ground. */
  sharedChords: string[]
  /** Chords that belong to only one, which is what tips it. */
  decidingChords: string[]
  /**
   * Set when the second reading is the parallel major or minor of the first —
   * that is modal interchange colouring the key, not a second key.
   */
  isParallel: boolean
  /** Set when the second reading is the relative major or minor. */
  isRelative: boolean
  /** What the song settles into next, if anything different follows. */
  resolvesTo: TonalCentre | null
}

function isDiatonicTo(symbol: string, centre: TonalCentre): boolean {
  const scale = new Set(centreNotes(centre).map((n) => Note.chroma(n)!))
  const a = analyseChord(symbol, centre)
  return a.notes.length > 0 && a.notes.every((n) => scale.has(Note.chroma(n)!))
}

/** Relative major/minor: same notes, tonic a minor third apart. */
function isRelativePair(a: TonalCentre, b: TonalCentre): boolean {
  const d = (((Note.chroma(b.tonic)! - Note.chroma(a.tonic)!) % 12) + 12) % 12
  const pair = new Set([a.mode, b.mode])
  return (
    (d === 9 && pair.has('ionian') && pair.has('aeolian')) ||
    (d === 3 && pair.has('ionian') && pair.has('aeolian'))
  )
}

/** Chords per window, and how far the window advances each step. */
const WINDOW = 8
const STEP = 2

/**
 * Slide a window across the song and flag stretches where two centres are
 * nearly tied.
 *
 * Section-level scoring was tried first and could not work: in a clean
 * modulation every section is confident on its own — the bridge in G is
 * plainly G — and the ambiguity lives at the *boundary* between them. A pivot
 * region is two keys at once precisely because it spans the seam, so the
 * window has to be able to straddle one.
 */
export interface AmbiguityInput {
  symbol: string
  sectionName: string
}

/**
 * Most of the window has to belong to BOTH keys.
 *
 * Without this, a 12-bar blues qualifies: dominant sevenths on I, IV and V fit
 * no single diatonic mode, so every candidate scores badly and two of them end
 * up near-tied. That is the scorer being confused, not the music being in two
 * keys, and they are opposite situations that a gap alone cannot tell apart.
 */
const SHARED_FRACTION = 0.6

export function findAmbiguousSpans<T extends AmbiguityInput>(
  occurrences: T[],
  detect: (window: T[]) => { candidates: { tonic: string; mode: string; score: number }[] },
): AmbiguousSpan[] {
  if (occurrences.length < WINDOW) return []

  interface Flagged { start: number; end: number; primary: TonalCentre; secondary: TonalCentre; gap: number }
  const flagged: Flagged[] = []

  for (let i = 0; i + WINDOW <= occurrences.length; i += STEP) {
    const window = occurrences.slice(i, i + WINDOW)
    const { candidates } = detect(window)
    if (candidates.length < 2) continue
    const [first, second] = candidates
    if (first.score <= 0) continue
    const primary = { tonic: first.tonic, mode: first.mode as TonalCentre['mode'] }
    const secondary = { tonic: second.tonic, mode: second.mode as TonalCentre['mode'] }
    if (!distinct(primary, secondary)) continue
    const gap = (first.score - second.score) / first.score
    if (gap > AMBIGUITY_GAP) continue
    flagged.push({ start: i, end: i + WINDOW, primary, secondary, gap })
  }

  // Merge overlapping windows that agree on which two keys are in play.
  const merged: Flagged[] = []
  for (const f of flagged) {
    const last = merged[merged.length - 1]
    if (
      last &&
      f.start <= last.end &&
      last.primary.tonic === f.primary.tonic &&
      last.secondary.tonic === f.secondary.tonic
    ) {
      last.end = Math.max(last.end, f.end)
      last.gap = Math.min(last.gap, f.gap)
      continue
    }
    merged.push({ ...f })
  }

  const out: AmbiguousSpan[] = []
  for (const m of merged) {
    const symbols = [...new Set(occurrences.slice(m.start, m.end).map((o) => o.symbol))]
    /*
      A key cannot be offered as a reading of a passage that contradicts its
      own tonic chord.

      Hotel California was being shown as "genuinely in both B Aeolian and F#
      Phrygian", and F# Phrygian cannot contain the F# *major* the song plays —
      the pitch sets overlap because six of seven notes are shared, and the gap
      test only ever saw the overlap. Same fault put A Phrygian under
      Yesterday's A7. Checking the one chord the candidate is named after is
      enough: if the music spells that tonic differently from the way the
      reading needs it spelled, nobody hears the reading.
    */
    const secondaryContradicted = symbols.some(
      (sym) =>
        Note.chroma(analyseChord(sym, m.secondary).root) === Note.chroma(m.secondary.tonic) &&
        !isDiatonicTo(sym, m.secondary),
    )
    if (secondaryContradicted) continue
    const shared: string[] = []
    const deciding: string[] = []
    for (const sym of symbols) {
      const inFirst = isDiatonicTo(sym, m.primary)
      const inSecond = isDiatonicTo(sym, m.secondary)
      if (inFirst && inSecond) shared.push(sym)
      else if (inFirst || inSecond) deciding.push(sym)
    }
    if (symbols.length === 0 || shared.length / symbols.length < SHARED_FRACTION) continue
    const names = [...new Set(occurrences.slice(m.start, m.end).map((o) => o.sectionName))]
    out.push({
      startIndex: m.start,
      endIndex: m.end,
      name: names.join(' / '),
      primary: m.primary,
      secondary: m.secondary,
      gap: m.gap,
      sharedChords: shared,
      decidingChords: deciding,
      isParallel: m.primary.tonic === m.secondary.tonic,
      isRelative: isRelativePair(m.primary, m.secondary),
      resolvesTo: null,
    })
  }
  return out
}

/** One line naming what the ambiguity is, for the teacher layer. */
export function describeAmbiguity(span: AmbiguousSpan, level: number): string {
  const p = phrasesFor(currentLocale())
  const lvl = level as 1 | 2 | 3
  const a = localKey(span.primary)
  const b = localKey(span.secondary)

  if (span.isParallel) return p.ambiguousParallel(lvl, a, b)
  if (span.isRelative)
    return p.ambiguousRelative(lvl, a, b, span.primary.tonic, span.secondary.tonic)
  return p.ambiguousOther(lvl, a, b, span.primary.tonic, span.secondary.tonic, span.sharedChords)
}
