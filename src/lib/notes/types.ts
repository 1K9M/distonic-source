/**
 * Song notes at $0 (song-notes pilot, C): the shapes every step shares.
 *
 *   payload → rank → plan (a Slot[] ledger) → realise + pools → compose → checks
 *
 * No model anywhere in this path. Output is a pure function of (chart,
 * language, asset version).
 */

export type SlotKind = 'open' | 'what' | 'motion' | 'path' | 'position' | 'reading' | 'opinion' | 'diatonic' | 'repeat'

export type Certainty = 'observed' | 'derived' | 'interpretation'

/** How certain a claim sounds / how certain a fact is: observed is the strongest. */
export const CERTAINTY_RANK: Record<Certainty, number> = { interpretation: 0, derived: 1, observed: 2 }

/** A pointer into the payload: the fact a slot is about. */
export interface FactRef {
  /** `chord`, `path`, `reading`, `cadence`, `section`, `move`, `repeat`, `opinion`. */
  type: string
  /** Section index in the song. */
  section: number
  /** Chord index across the song, where the fact is one chord's. */
  chord?: number
  /** Path index in payload.paths, reading index in payload.readings. */
  item?: number
  /** For opinion slots: the fact key the opinion is bound to. */
  key?: OpinionKey
  /** Evidence status of the fact itself. */
  status: Certainty
}

export type OpinionKey = 'unresolved-dominant' | 'whole-tone-slide' | 'chorus-avoids-tonic' | 'borrowed-at-phrase-end' | 'all-diatonic-loop' | 'path-carries-section' | 'chromatic-slide'

export type TheoryKind = 'note' | 'notes' | 'interval' | 'direction' | 'chord' | 'chords' | 'count' | 'numeral' | 'position' | 'section' | 'key' | 'steps' | 'relation' | 'path' | 'word' | 'tones' | 'scale' | 'shared' | 'outsideDetail'

/** A value computed by theory/ or read from the payload, with the words it renders as. */
export interface TheoryValue {
  kind: TheoryKind
  value: unknown
  text: string
}

export interface Slot {
  kind: SlotKind
  tier: 'required' | 'editorial'
  /** The variant a pool is keyed by: `modal-interchange`, `four-chord-loop`, `closed`… */
  variant: string
  fact: FactRef
  bindings: Record<string, TheoryValue>
  certainty: Certainty
  /** Required slots realised together in one sentence (a long list of outside chords). */
  rollup?: boolean
  /**
   * Said inside another sentence (phase 85b): `open`, an outside-key chord the
   * section's opening summary already names (item 11); `lift`, a chord a key
   * lift names as where the loop lands (items 4–5).
   */
  coveredBy?: 'open' | 'lift' | 'earlier'
}

export type PlanKind = 'P0' | 'P1' | 'P2' | 'P3' | 'P4'

export interface SectionPlan {
  section: number
  /** Lowercased section name, as the liner notes key it. */
  name: string
  written: string
  occurrence: number
  plan: PlanKind
  lead: Candidate | null
  supporters: Candidate[]
  slots: Slot[]
}

export interface Candidate {
  type: 'relationship' | 'outside' | 'uncommon' | 'pivot' | 'ambiguous' | 'path' | 'cadence'
  score: number
  /** Chord index for chord candidates, path index for paths. */
  at: number
  /** Position for ties: the chord index where it starts. */
  position: number
}

export interface PoolEntry {
  id: string
  kind: SlotKind
  variant: string
  text: string
  /** One line: what a sentence built from this entry claims. */
  asserts: string
  /** Binding names it needs. */
  requires: string[]
  /** The most certainty it may express. */
  certainty: Certainty
  /** Opinion entries only: the fact key it is bound to. */
  factKey?: OpinionKey
  /** The kind's one plain frame: facts only, never an interpretation. */
  fallback?: boolean
  /** Held by the owner's review until a predicate or field exists: never selected. */
  hold?: boolean
  /** One frame per idea (phase 85b): may be used more than once in a song. */
  reuse?: boolean
  reviewed?: boolean
}

export interface Pools {
  version: string
  lang: string
  entries: PoolEntry[]
}

/** One rendered sentence, and where every word of substance came from. */
export interface Sentence {
  text: string
  slots: number[]
  entry: string
  /** The inserted values, in order, for the arithmetic check. */
  inserted: TheoryValue[]
}

export interface Paragraph {
  section: string
  written: string
  sectionIndex: number
  plan: PlanKind
  sentences: Sentence[]
  text: string
  /** The /learn links: the engine's, never the writer's. */
  concepts: string[]
}

/** What the writer produces: the liner-notes shape the page already renders, plus the ledger. */
export interface Notes {
  writer: 'notes-v1'
  lang: string
  /** Chord roots printed in solfège (Lam7), as the page shows them (phase 92). */
  solfegeChords?: boolean
  poolsVersion: string
  keyLine: string
  /** Said once, with the key line (review A1): how voice-leading is traced. */
  convention: string
  /** The progression the song keeps returning to and what its chords do, when one carries the song (D531). */
  song?: string
  /** `covers`: later sections that play the same chords, said in this paragraph (phase 85b, item 13). */
  sections: { section: string; text: string; concepts: string[]; covers?: string[] }[]
  inside: { section: string; clause: string; covers?: string[] }[]
  chords: { symbol: string; section: string; text: string; concept: string | null }[]
  /** Sentence → slot → payload fact, per paragraph, for checks and the control page. */
  ledger: { section: string; plan: PlanKind; slots: Slot[]; sentences: Sentence[] }[]
}
