/**
 * The concept registry (phase 75, §2): one entry per idea /learn teaches.
 *
 * Everything on a concept page, on the map, in the badge, in the quiz and
 * in "Hear it in real songs" is read from here. To add a concept later,
 * add an entry (and its strings in i18n/learn.ts) and nothing else.
 *
 * Progressions are scale degrees, spelled in any key at runtime: upper
 * case major, lower case minor, `b`/`#` before the degree, `7` after it.
 * The A/B pair is the page's centrepiece — same key, same voicing, only
 * the changed chord differs.
 *
 * `engineTags` names the engine's own detections that count as this
 * concept (see learn/detect.ts); a concept with none has a page but no
 * song list and no badge.
 */

export const CONCEPT_IDS = [
  'three-chords',
  'four-chord-loop',
  'relative-minor',
  'two-five-one',
  'amen-ending',
  'deceptive-cadence',
  'borrowed-iv',
  'flat-seven',
  'flat-two',
  'secondary-dominant',
  'key-lift',
] as const

export type ConceptId = (typeof CONCEPT_IDS)[number]

export type Tier = 1 | 2 | 3 | 4

export type ContrastKind = 'sibling' | 'opposite' | 'next'

export type QuizType = 'which' | 'spot' | 'name'

export type EngineTag =
  | 'cadence:perfect'
  | 'cadence:plagal'
  | 'cadence:deceptive'
  | 'borrowed:iv'
  | 'borrowed:bVII'
  | 'borrowed:bII'
  | 'secondary-dominant'
  | 'modulation:relative'
  | 'modulation:lift'
  /** Learn-layer patterns over the engine's numerals (phase 75, owner's answer 2). */
  | 'pattern:four-chord-loop'
  | 'pattern:two-five-one'

/** A role word on a chip (phase 77): the plain name for what the chord does here. */
export type Role = 'home' | 'away' | 'doorstep' | 'minor' | 'borrowed' | 'pointer'

/** One chord in a progression, by version and position: 'A:2' is the third chord of A. */
export type Ref = `${'A' | 'B'}:${number}`

export interface Board {
  from: Ref
  to: Ref
}

export type KeyBoxKind = 'plain' | 'relative' | 'lift'

export interface Neighbour {
  id: ConceptId
  kind: ContrastKind
}

export interface Concept {
  id: ConceptId
  tier: Tier
  engineTags: EngineTag[]
  /** Degrees, e.g. ['I', 'IV', 'V', 'I']. A `|` marks a bar line the player can hear, nothing more. */
  plain: string[]
  withMove: string[]
  /** Scale degrees (1–7, with b/#) that differ between A and B; empty when only the root moves. */
  changedTones: string[]
  /** Second half of the B progression is the same loop a step up (key-lift only). */
  liftBy?: number
  neighbours: Neighbour[]
  /** Lower = more interesting; drives the badge. */
  interestRank: number
  quizTypes: QuizType[]
  /** Distractors for "name the trick", when that type applies. */
  distractors?: ConceptId[]
  /** Phase 77: role words per chip of A and B (null = none). */
  rolesA: (Role | null)[]
  rolesB: (Role | null)[]
  /** Numeral shown instead of the degree, by B position (the secondary dominant's V/V). */
  numeralsB?: Record<number, string>
  /** Positions of B that the What-changes table compares with A. */
  focus: number[]
  /** Force the "from A to B" row on or off; by default it shows when the two chords share a root or two notes. */
  changeRow?: boolean
  /** The before → after pairs the fretboard draws for each version. */
  boards: { A: Board[]; B: Board[] }
  keyBox: KeyBoxKind
  /** Shown in a minor key: the key box lists the natural minor's chords (flat-two). */
  minorKey?: boolean
}

export const CONCEPTS: Record<ConceptId, Concept> = {
  'three-chords': {
    id: 'three-chords',
    tier: 1,
    engineTags: ['cadence:perfect'],
    plain: ['I', 'IV', 'I', 'I'],
    withMove: ['I', 'IV', 'V', 'I'],
    changedTones: ['7'],
    neighbours: [
      { id: 'four-chord-loop', kind: 'next' },
      { id: 'amen-ending', kind: 'sibling' },
    ],
    interestRank: 11,
    quizTypes: ['which', 'spot'],
    rolesA: ['home', 'away', null, null],
    rolesB: [null, null, 'doorstep', null],
    focus: [2],
    boards: { A: [{ from: 'A:2', to: 'A:3' }], B: [{ from: 'B:2', to: 'B:3' }] },
    keyBox: 'plain',
  },
  'four-chord-loop': {
    id: 'four-chord-loop',
    tier: 1,
    engineTags: ['pattern:four-chord-loop'],
    plain: ['I', 'IV', 'V', 'I'],
    withMove: ['I', 'V', 'vi', 'IV'],
    changedTones: [],
    neighbours: [
      { id: 'relative-minor', kind: 'next' },
      { id: 'three-chords', kind: 'opposite' },
    ],
    interestRank: 10,
    quizTypes: ['which', 'name'],
    distractors: ['three-chords', 'relative-minor'],
    rolesA: ['home', 'away', 'doorstep', null],
    rolesB: [null, null, null, 'away'],
    focus: [3],
    boards: { A: [{ from: 'A:2', to: 'A:3' }], B: [{ from: 'B:3', to: 'B:0' }] },
    keyBox: 'plain',
  },
  'relative-minor': {
    id: 'relative-minor',
    tier: 1,
    engineTags: ['modulation:relative'],
    plain: ['I', 'IV', 'V', 'I'],
    withMove: ['vi', 'IV', 'V', 'vi'],
    changedTones: [],
    neighbours: [
      { id: 'four-chord-loop', kind: 'sibling' },
      { id: 'secondary-dominant', kind: 'next' },
    ],
    interestRank: 8,
    quizTypes: ['which', 'name'],
    distractors: ['four-chord-loop', 'three-chords'],
    rolesA: ['home', null, null, null],
    rolesB: ['home', null, null, null],
    focus: [0],
    boards: { A: [{ from: 'A:0', to: 'B:0' }], B: [{ from: 'A:0', to: 'B:0' }] },
    keyBox: 'relative',
  },
  'two-five-one': {
    id: 'two-five-one',
    tier: 2,
    engineTags: ['pattern:two-five-one'],
    plain: ['IV', 'V', 'I'],
    withMove: ['ii7', 'V7', 'I'],
    changedTones: ['2'],
    neighbours: [
      { id: 'amen-ending', kind: 'sibling' },
      { id: 'secondary-dominant', kind: 'next' },
    ],
    interestRank: 7,
    quizTypes: ['which', 'spot', 'name'],
    distractors: ['amen-ending', 'deceptive-cadence'],
    rolesA: [null, null, null],
    rolesB: [null, null, null],
    focus: [0, 1],
    boards: { A: [{ from: 'A:0', to: 'A:1' }, { from: 'A:1', to: 'A:2' }], B: [{ from: 'B:0', to: 'B:1' }, { from: 'B:1', to: 'B:2' }] },
    keyBox: 'plain',
  },
  'amen-ending': {
    id: 'amen-ending',
    tier: 2,
    engineTags: ['cadence:plagal'],
    plain: ['I', 'vi', 'V', 'I'],
    withMove: ['I', 'vi', 'IV', 'I'],
    changedTones: ['4', '6'],
    neighbours: [
      { id: 'three-chords', kind: 'opposite' },
      { id: 'borrowed-iv', kind: 'next' },
    ],
    interestRank: 9,
    quizTypes: ['which', 'name'],
    distractors: ['borrowed-iv', 'deceptive-cadence'],
    rolesA: ['home', null, 'doorstep', null],
    rolesB: [null, null, 'away', null],
    focus: [2],
    boards: { A: [{ from: 'A:2', to: 'A:3' }], B: [{ from: 'B:2', to: 'B:3' }] },
    keyBox: 'plain',
  },
  'deceptive-cadence': {
    id: 'deceptive-cadence',
    tier: 2,
    engineTags: ['cadence:deceptive'],
    plain: ['I', 'IV', 'V', 'I'],
    withMove: ['I', 'IV', 'V', 'vi'],
    changedTones: ['6'],
    neighbours: [
      { id: 'three-chords', kind: 'opposite' },
      { id: 'borrowed-iv', kind: 'next' },
    ],
    interestRank: 3,
    quizTypes: ['which', 'spot', 'name'],
    distractors: ['amen-ending', 'relative-minor'],
    rolesA: [null, null, 'doorstep', 'home'],
    rolesB: [null, null, null, null],
    focus: [3],
    boards: { A: [{ from: 'A:2', to: 'A:3' }], B: [{ from: 'B:2', to: 'B:3' }] },
    keyBox: 'plain',
  },
  'borrowed-iv': {
    id: 'borrowed-iv',
    tier: 3,
    engineTags: ['borrowed:iv'],
    plain: ['I', 'IV', 'IV', 'I'],
    withMove: ['I', 'IV', 'iv', 'I'],
    changedTones: ['b6'],
    neighbours: [
      { id: 'flat-seven', kind: 'sibling' },
      { id: 'amen-ending', kind: 'opposite' },
    ],
    interestRank: 1,
    quizTypes: ['which', 'spot', 'name'],
    distractors: ['flat-seven', 'amen-ending'],
    rolesA: [null, null, null, null],
    rolesB: [null, null, 'borrowed', null],
    focus: [2],
    boards: { A: [{ from: 'A:2', to: 'A:3' }], B: [{ from: 'B:1', to: 'B:2' }, { from: 'B:2', to: 'B:3' }] },
    keyBox: 'plain',
  },
  'flat-seven': {
    id: 'flat-seven',
    tier: 3,
    engineTags: ['borrowed:bVII'],
    plain: ['I', 'V', 'IV', 'I'],
    withMove: ['I', 'bVII', 'IV', 'I'],
    changedTones: ['b7'],
    neighbours: [
      { id: 'borrowed-iv', kind: 'sibling' },
      { id: 'key-lift', kind: 'next' },
    ],
    interestRank: 6,
    quizTypes: ['which', 'spot', 'name'],
    distractors: ['borrowed-iv', 'three-chords'],
    rolesA: [null, 'doorstep', null, null],
    rolesB: [null, 'borrowed', null, null],
    focus: [1],
    changeRow: true,
    boards: { A: [{ from: 'A:1', to: 'A:2' }], B: [{ from: 'A:1', to: 'B:1' }, { from: 'B:1', to: 'B:2' }] },
    keyBox: 'plain',
  },
  /*
    The owner, 2026-10-04 (from Toxic's D, D♭, Cm): a major chord one fret
    above home, falling onto it — the Phrygian ♭II. Shown in a minor key:
    i ♭VI ♭VII i against i ♭VI ♭II i.
  */
  'flat-two': {
    id: 'flat-two',
    tier: 3,
    engineTags: ['borrowed:bII'],
    plain: ['i', 'bVI', 'bVII', 'i'],
    withMove: ['i', 'bVI', 'bII', 'i'],
    changedTones: ['b2'],
    neighbours: [
      { id: 'flat-seven', kind: 'sibling' },
      { id: 'secondary-dominant', kind: 'opposite' },
    ],
    interestRank: 2,
    quizTypes: ['which', 'spot', 'name'],
    distractors: ['flat-seven', 'borrowed-iv'],
    rolesA: [null, null, null, null],
    rolesB: [null, null, 'borrowed', null],
    focus: [2],
    changeRow: true,
    boards: { A: [{ from: 'A:2', to: 'A:3' }], B: [{ from: 'A:2', to: 'B:2' }, { from: 'B:2', to: 'B:3' }] },
    keyBox: 'plain',
    minorKey: true,
  },
  'secondary-dominant': {
    id: 'secondary-dominant',
    tier: 3,
    engineTags: ['secondary-dominant'],
    plain: ['I', 'vi', 'ii', 'V'],
    withMove: ['I', 'vi', 'II7', 'V'],
    changedTones: ['#4'],
    neighbours: [
      { id: 'two-five-one', kind: 'sibling' },
      { id: 'key-lift', kind: 'next' },
    ],
    interestRank: 5,
    quizTypes: ['which', 'spot', 'name'],
    distractors: ['two-five-one', 'borrowed-iv'],
    rolesA: [null, null, null, null],
    rolesB: [null, null, 'pointer', null],
    numeralsB: { 2: 'V/V' },
    focus: [2],
    boards: { A: [{ from: 'A:2', to: 'A:3' }], B: [{ from: 'A:2', to: 'B:2' }, { from: 'B:2', to: 'B:3' }] },
    keyBox: 'plain',
  },
  'key-lift': {
    id: 'key-lift',
    tier: 4,
    engineTags: ['modulation:lift'],
    plain: ['I', 'V', 'vi', 'IV', '|', 'I', 'V', 'vi', 'IV'],
    withMove: ['I', 'V', 'vi', 'IV', '|', 'I', 'V', 'vi', 'IV'],
    changedTones: [],
    liftBy: 2,
    neighbours: [
      { id: 'secondary-dominant', kind: 'sibling' },
      { id: 'relative-minor', kind: 'opposite' },
    ],
    interestRank: 4,
    quizTypes: ['which', 'spot'],
    rolesA: [null, null, null, null, null, null, null, null, null],
    rolesB: [null, null, null, null, null, null, null, null, null],
    focus: [5, 6, 7, 8],
    boards: { A: [{ from: 'A:3', to: 'A:5' }], B: [{ from: 'B:3', to: 'B:5' }] },
    keyBox: 'lift',
  },
}

export const TIERS: Tier[] = [1, 2, 3, 4]

export function conceptsInTier(tier: Tier): Concept[] {
  return CONCEPT_IDS.map((id) => CONCEPTS[id]).filter((c) => c.tier === tier)
}

export function isConceptId(s: string): s is ConceptId {
  return (CONCEPT_IDS as readonly string[]).includes(s)
}

/** Concepts the engine can find in a song; the others have pages only. */
export function detectable(): Concept[] {
  return CONCEPT_IDS.map((id) => CONCEPTS[id]).filter((c) => c.engineTags.length > 0)
}
