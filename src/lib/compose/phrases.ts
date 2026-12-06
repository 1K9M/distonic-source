/**
 * What each language says, given what the analysis found.
 *
 * The split this file completes: `compose.ts` decides *which* facts are worth
 * mentioning and in what order — that is musical judgement and it is the same
 * in every language. A `Phrases` decides how to say them, which is not.
 *
 * Every entry is a function rather than a template string, because word order
 * is the translator's decision and a `${}` in a fixed sentence takes it away.
 * Japanese puts the verb last and marks the topic; Spanish and French agree
 * adjectives with gender. A phrasebook that could only fill blanks in an
 * English sentence would produce five English sentences wearing other
 * vocabularies.
 *
 * Returning `''` means "say nothing here" and is a legitimate answer: a
 * distinction worth drawing in one language may be noise in another.
 */

import type { MomentReason } from '../interest'
import type { Level } from '../explain'

export interface VoiceLeadingArgs {
  from: string
  common: string[]
  moves: { from: string; to: string; semitones: number }[]
  largest: number
  smooth: boolean
}

export interface SuspensionArgs {
  kind: string
  heldNote: string
  heldRole: string
  thirdNote: string
  thirdQuality: string
}

export interface SubstitutionArgs {
  expected: string
  expectedNumeral: string
  centre: string
  removedNote: string
  removedRole: string
  addedNote: string
  addedRole: string
  added: { note: string; degree: string }[]
}

/** Chord names are already in the reader's language; numerals are not translated. */
export interface DominantColourArgs {
  symbol: string
  /** The chord it is shaped to lead to — the root a fourth above. */
  target: string
  /** Where it actually goes; null when the song ends on it. */
  next: string | null
  targetNumeral: string
  spokenTarget: string
}

export interface Phrases {
  /**
   * A distance in semitones, in words.
   *
   * Every phrasebook calls this from its voice-leading entries. It lived in
   * `intuition.ts` returning "a semitone" / "a whole tone" regardless of
   * language, which put two English words inside four translated sentences.
   */
  distance(semitones: number): string

  // --- the headline, the most prominent line in the panel ---
  /** Level 1: what the chord does, in no theory words at all. */
  headlinePlain(fn: string, isRoot: boolean): string
  /** Level 2, when the chord is diatonic and its degree has a name. */
  headlineDegree(degreeName: string, numeral: string): string
  /** Level 2, when it does not — the numeral and what kind of chord it is. */
  headlineRelationship(numeral: string, relationship: string): string
  /** How a non-diatonic chord is named in the headline ("a borrowed chord"). */
  relationshipTitle(relationship: string): string
  /** Degree names — tonic, supertonic, mediant … in this language. */
  degreeName(degree: number): string

  // --- the "in two keys here" panel ---
  ambiguousParallel(level: Level, a: string, b: string): string
  ambiguousRelative(level: Level, a: string, b: string, tonicA: string, tonicB: string): string
  ambiguousOther(level: Level, a: string, b: string, tonicA: string, tonicB: string, shared: string[]): string

  // --- the song brief, in the bubble beside the key ---
  /** `alt` is the runner-up, named, when the detector was not decisive (A4); never with "throughout". */
  briefHomeOnly(centre: string, sure: boolean, alt: string | null): string
  briefModulates(centre: string, destinations: { key: string; section: string }[]): string
  /**
   * The song's shape.
   *
   * `order` is the run of sections with consecutive repeats collapsed —
   * verse, chorus, verse, chorus, bridge, chorus — and is *not* what to read
   * out: doing that gave "verse, chorus, verse, chorus, bridge and chorus",
   * which is a list of occurrences where the reader wants the shape. Say
   * `distinct`, which is the same names in first-appearance order and without
   * the repeats. `order` is still how you tell one section from a song.
   */
  briefStructure(order: string[], distinct: string[], alternating: boolean, chordKinds: number): string
  /**
   * What to play over the key the neck is showing.
   *
   * Note names and the key arrive already localised; the phrasebook decides
   * how the pentatonic is *named*, which differs by more than word order —
   * "A minor pentatonic", "pentatonique mineure de La", "A マイナーペンタトニック".
   */
  improviseHint(key: string, tonic: string, kind: 'major' | 'minor' | null, careful: string[], colour: string | null): string
  /**
   * Why a bar is worth a second look.
   *
   * A function rather than a table because the languages disagree about more
   * than vocabulary: English speaks its Roman numerals aloud ("five of six
   * minor"), and the other four leave them as numerals, which is what a
   * musician reading any of those languages actually sees on a chart.
   */
  momentReason(reason: MomentReason): string
  briefMoments(top: { symbol: string; reason: string }[]): string
  /** Nothing departs from the key: name the chord that defines the mode, and ask for the click (A3). */
  briefPlain(device: { symbol: string; numeral: string; mode: string } | null, key: string): string
  briefOutside(notes: string[]): string
  briefNoThirds(count: number, total: number): string

  // --- the section line, shown when a section modulates ---
  sectionModulates(level: Level, name: string, from: string, to: string, interval: string): string

  /** Modal brightness ordering, spelled for readers of this language. */
  brightnessScale: string

  pivotDirect(level: Level, to: string): string
  pivotShared(level: Level, fromNumeral: string, from: string, toNumeral: string, to: string): string

  /** Plain-language description of a harmonic function, for level 1. */
  jobPlain(fn: string): string
  /** The same job named, as a clause completing "working as X — ...". */
  jobNamed(fn: string): string
  /** Level 2: built on the Nth note of the key, working as <fn>. */
  roleWithDegree(degree: number, centre: string, fn: string, named: string): string
  roleWithoutDegree(fn: string, named: string): string

  /** `name` arrives from `tonal` in English; each book decides what to do. */
  quality(name: string, notes: string[]): string
  noThird(level: Level): string

  suspension(level: Level, a: SuspensionArgs): string
  suspensionResolves(level: Level, note: string): string
  suspensionMovesOn(level: Level, note: string): string

  substitution(level: Level, a: SubstitutionArgs): string
  substitutionAllInKey(level: Level, a: SubstitutionArgs): string

  modalInterchange(level: Level, tonic: string, mode: string, steps: number, direction: string, centre: string): string
  /**
   * What the borrow *does* — the sound, not the label.
   *
   * The app could name a borrowed chord, say which mode it came from and which
   * note moved, and still never say what any of that achieves. That is the one
   * question the reader actually has, and the answer is not derivable from the
   * other three: lowering a third borrows the parallel minor's shadow, and
   * that is a different fact from "Ab replaces A".
   *
   * `direction` is 'darker' or 'brighter'; `moved` is the note that changed.
   */
  borrowEffect(direction: string, moved: string, mode: string): string

  diatonicTo(scales: string[]): string

  secondaryDominant(level: Level, target: string, spokenTarget: string): string
  /** A V/x whose target does not follow: the pull without the landing (phase 86). */
  dominantColour(level: Level, a: DominantColourArgs): string
  /**
   * bIII, bVI or bVII in a major key: a native rock chord first, then the
   * borrowing account as the other way it is described (phase 86, rule 4).
   */
  nativeRock(level: Level, numeral: string): string
  tritoneSub(level: Level): string
  chromaticMediant(): string

  insideTonic(level: Level, symbol: string): string

  voiceLeadingNoMoves(level: Level, from: string): string
  voiceLeadingSmooth(a: VoiceLeadingArgs): string
  voiceLeadingLeap(a: VoiceLeadingArgs): string
  voiceLeadingNamed(a: VoiceLeadingArgs): string
  voiceLeadingTerse(a: VoiceLeadingArgs): string

  outside(level: Level, notes: string[], centre: string): string
  resolution(level: Level, note: string, up: boolean, to: string, into: string | null): string
  phraseEnd(level: Level, approach: string): string
  chordTones(roles: { note: string; interval: string }[]): string
  chordScales(level: Level, scales: string[], notes: string[]): string
}
