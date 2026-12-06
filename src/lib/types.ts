/**
 * Shared vocabulary for the whole analysis engine.
 *
 * Everything downstream (key detection, chord analysis, the ribbon, the
 * fretboard) speaks in these terms. Note spellings are always tonal-style
 * strings ("C#", "Eb", "F##") — never MIDI numbers — because spelling carries
 * harmonic meaning we don't want to throw away.
 */

export const MODES = [
  'ionian',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'aeolian',
  'locrian',
] as const

export type ModeName = (typeof MODES)[number]

/** A tonal centre is a root plus a mode — not a major/minor key. */
export interface TonalCentre {
  tonic: string
  mode: ModeName
}

// ---------------------------------------------------------------- parser ---

export interface ParsedChord {
  /** Chord symbol exactly as written in the source, e.g. "Dm/C", "E5". */
  symbol: string
  /** Column in `Line.lyric` this chord sits above. */
  charIndex: number
}

export interface Line {
  lyric: string
  chords: ParsedChord[]
}

export interface Section {
  name: string
  lines: Line[]
}

export interface Song {
  title?: string
  sections: Section[]
  /** Lines the parser could not classify — surfaced in the UI, not discarded. */
  warnings: string[]
}

// -------------------------------------------------------------- analysis ---

export type HarmonicFunction =
  | 'tonic'
  | 'subdominant'
  | 'dominant'
  | 'modal'
  | 'chromatic'

export type Relationship =
  | 'secondary-dominant'
  /**
   * The key's own dominant in a mode whose fifth degree is minor — the F#
   * major that B aeolian cannot spell. Not interchange: nothing is borrowed
   * for colour, the raised leading tone is how the mode makes a cadence.
   */
  | 'minor-dominant'
  | 'modal-interchange'
  | 'chromatic-mediant'
  | 'tritone-sub'
  | 'diatonic'
  | 'unknown'

export interface ChordAnalysis {
  romanNumeral: string
  /** false for power chords and anything else with no third. */
  qualityCertain: boolean
  function: HarmonicFunction
  isDiatonic: boolean
  /** Chord tones that fall outside the detected centre's scale. */
  nonKeyNotes: string[]
  relationship: Relationship
  /** Display names, most idiomatic first. Resolve with `scaleNotes()`. */
  chordScales: string[]

  // --- extras the UI leans on; not part of the minimum contract -----------
  symbol: string
  root: string
  bass: string | null
  notes: string[]
  chordName: string
  /** Scale degree 1-7 of the chord root within the centre, or null if odd. */
  degree: number | null
  /** 0-11 semitones above the tonic. */
  semitonesFromTonic: number
  /** 0 = the tonic itself, 1 = maximally remote. Drives vertical position. */
  tension: number
  /** Parallel scales this chord is diatonic to, e.g. ["F aeolian"]. */
  borrowedFrom: string[]
  /** For secondary dominants / tritone subs: the numeral being tonicised. */
  target: string | null
}

// ------------------------------------------------------------------- key ---

/**
 * What each part of the scoring contributed to a candidate.
 *
 * These sum to `score`, exactly — asserted in the tests. A single confident
 * label hides the close calls, and the close calls are where this detector has
 * historically been wrong, so the arithmetic is kept auditable rather than
 * collapsed into one number.
 */
export interface SignalBreakdown {
  /** Prior on how often this mode turns up as a tonal centre at all. */
  prior: number
  /** How much of the song's pitch material fits; foreign notes cost. */
  membership: number
  /** Chord qualities matching the mode's own triad on that degree. */
  quality: number
  /** Chords rooted on the candidate tonic, weighted by position and duration. */
  tonic: number
  /** Cadences resolving here. */
  cadence: number
  /** The mode's fingerprint, if it earned it. */
  fingerprint: number
  /** Penalty where a major V contradicts a mode with a minor v. */
  contradiction: number
  /** Head start given to the home key when scoring a section. */
  sectionPrior: number
}

/** Whether the fingerprint gate was even reachable, and what it decided. */
export type GateState = 'passed' | 'failed' | 'not-applicable'

export interface KeyCandidate extends TonalCentre {
  score: number
  /** Human-readable reasons this candidate scored, best evidence first. */
  evidence: string[]
  signals: SignalBreakdown
  /**
   * `not-applicable` means no chord was rooted on this tonic, so the gate never
   * opened — which is different from a fingerprint that was tested and missed.
   */
  gate: GateState
  /** True where a major triad on the 5th degree contradicted this mode. */
  contradicted: boolean
}

export interface KeyDetection {
  winner: TonalCentre
  /** 0-1. Below ~0.15 the UI nags the user to pick a centre by hand. */
  confidence: number
  runnersUp: KeyCandidate[]
  /** Every candidate, sorted. Handy for debugging and the override picker. */
  all: KeyCandidate[]
}
