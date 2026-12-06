/**
 * The public contract of Distonic's analysis, schema 1.0: what an assistant
 * (ChatGPT, Claude, through MCP) sends and gets back. Integration plan §5,
 * package I2. The engine is not here — `analyse.ts` adapts it — and nothing
 * here is new music theory: every field is something the app already
 * computes, renamed for strangers and stripped of internals.
 *
 * Three rules shape it.
 *
 *   1. No number is a probability. The engine's margins are uncalibrated
 *      (D496); a host model would read "0.62" as "62% sure". Certainty is
 *      a word, and the reasons behind it are listed instead.
 *   2. Uncertainty describes the key actually selected — the final home,
 *      after the section vote and the opening-chord rule — never the raw
 *      scorer's winner (D496), and an alternative is offered exactly when
 *      the app offers one (D497).
 *   3. An address is a section index and a chord index within it, never a
 *      symbol or a section name: two identical symbols can have different
 *      roles, and a chorus repeats.
 *
 * Changing a field's meaning is a new schema version, not an edit.
 */

import { z } from 'zod'
import { MODES } from '../src/lib/types.ts'

export const SCHEMA_VERSION = '1.0' as const

/** Integration plan §8. Rejected above, never truncated. */
export const LIMITS = {
  /** UTF-8 bytes of the chart. */
  chartBytes: 64 * 1024,
  /** Chord occurrences after parsing (`N.C.` excluded). */
  occurrences: 512,
  /** Sections after parsing, chordless ones included. */
  sections: 32,
  titleChars: 200,
  /** Occurrences returned per `detail: "full"` response. */
  /** Measured: 32 per-chord readings and the summary stay inside the result budget (`MAX_RESULT_CHARS`); 64 did not. */
  detailWindow: 32,
} as const

// ------------------------------------------------------------------ input ---

/** The spellings the share format accepts (share/index.ts `wellFormed`), so a handoff can carry any key accepted here. */
export const TONIC_PATTERN = '^[A-G][#b]?$'

/** The engine's seven modes, plus the two everyday names an assistant will send. Normalised on the way in. */
export const MODE_INPUT = [...MODES, 'major', 'minor'] as const

export const KeyOverrideInput = z
  .object({
    tonic: z.string().regex(new RegExp(TONIC_PATTERN)).describe('e.g. A, F#, Bb (ASCII # and b).'),
    mode: z.enum(MODE_INPUT).describe('major = ionian, minor = aeolian.'),
  })
  .strict()
  .describe('A key the user asked to assume: the home, and every section without a key of its own.')

const chart = z
  .string()
  .max(LIMITS.chartBytes)
  .describe('The chart as supplied: chord lines (over lyrics or not) or ChordPro [C], with optional [Verse] headers.')

export const AnalyseInput = z
  .object({
    chart,
    title: z.string().max(LIMITS.titleChars).optional().describe('A label only; never looked up.'),
    artist: z.string().max(LIMITS.titleChars).optional().describe('A label only; never looked up.'),
    key_override: KeyOverrideInput.optional(),
    detail: z.enum(['summary', 'full']).default('summary').describe('full: adds per-chord readings, a page at a time.'),
    occurrence_offset: z
      .number()
      .int()
      .min(0)
      .default(0)
      .describe('First chord of the page (0-based, playing order).'),
  })
  .strict()

export const InspectInput = z
  .object({
    chart,
    key_override: KeyOverrideInput.optional(),
    section_index: z.number().int().min(0).describe('0-based, as in sections[].index.'),
    chord_index_in_section: z.number().int().min(0).describe('0-based, within the section.'),
  })
  .strict()

export type AnalyseInput = z.input<typeof AnalyseInput>
export type InspectInput = z.input<typeof InspectInput>

// ----------------------------------------------------------------- shared ---

export const Centre = z.object({
  tonic: z.string(),
  mode: z.enum(MODES),
  /** "A minor (Aeolian)". */
  name: z.string(),
})
export type Centre = z.infer<typeof Centre>

export const Address = z.object({
  section_index: z.number().int().min(0),
  chord_index_in_section: z.number().int().min(0),
})
export type Address = z.infer<typeof Address>

/**
 * Where a statement comes from. `symbol`: the chord symbols alone (C7 has
 * a B♭ in it). `structure`: the chart's layout and order. `evidence`: what
 * the key scorer counted for the selected key. `interpretation`: true only
 * under the chosen reading — a numeral, a role, a cadence.
 */
export const Basis = z.enum(['symbol', 'structure', 'evidence', 'interpretation'])

export const LimitationCode = z.enum([
  'CHART_ONLY',
  'TITLE_NOT_USED',
  'LYRICS_IGNORED',
  'UNREAD_LINES',
  'UNICODE_ACCIDENTALS',
  'NO_CHORD_MARKERS_SKIPPED',
  'QUALITY_UNSTATED',
  'ASSUMED_KEY',
  'SECTION_KEY_OVERRIDES_UNSUPPORTED',
])
export const Limitation = z.object({ code: LimitationCode, text: z.string() })
export type Limitation = z.infer<typeof Limitation>

export const Scope = z.object({
  input_kind: z.literal('chord_chart'),
  melody_available: z.literal(false),
  voicing_available: z.literal(false),
  timing_available: z.literal(false),
  lyrics_used: z.literal(false),
})

const Envelope = {
  schema_version: z.literal(SCHEMA_VERSION),
  /** The build that computed this: same chart, same version, same answer. */
  engine_version: z.string(),
  /** Random, per request; for support. Never derived from the chart. */
  request_id: z.string(),
}

// ------------------------------------------------------------------- home ---

/**
 * `tentative`: a detected home. Every detected home is tentative in 1.0 —
 * nothing is calibrated yet (D496), so no band is called strong; `doubts`
 * says when the app itself would hedge. `assumed`: the user's key, not a
 * finding. `insufficient`: nothing the key scorer could read.
 */
export const Certainty = z.enum(['tentative', 'assumed', 'insufficient'])

export const Selection = z.enum(['whole_chart_scorer', 'section_vote', 'opening_chord', 'user_override', 'none'])

export const DoubtCode = z.enum(['CHOSEN_BY_RULE', 'CLOSE_ALTERNATIVE'])

export const Home = z.object({
  selected: Centre.nullable(),
  source: z.enum(['detected', 'user_override']),
  certainty: Certainty,
  selection: Selection,
  selection_reason: z.string(),
  /** Empty when the app raises no doubt about this key. */
  doubts: z.array(z.object({ code: DoubtCode, text: z.string() })),
  supporting_fact_ids: z.array(z.string()),
  /** Offered exactly when the app offers "Possible alternative reading" (D497). Never for a user's key. */
  alternatives: z.array(z.object({ centre: Centre, rationale: z.string(), supporting_fact_ids: z.array(z.string()) })),
  /**
   * With a user's key, where it applies (D519): the home, and every section
   * the detector does not hear in a key of its own. A section it does keeps
   * its own centre, as in the app. Null for a detected home.
   */
  override_scope: z.enum(['home_and_sections_without_own_key']).nullable(),
  /** With a user's key: what the detector chose, kept apart and never presented as evidence for the user's key. */
  detected_reading: z
    .object({ centre: Centre, selection: Selection, supporting_fact_ids: z.array(z.string()) })
    .nullable(),
})
export type Home = z.infer<typeof Home>

// --------------------------------------------------------------- sections ---

export const SectionSummary = z.object({
  index: z.number().int().min(0),
  /** As written, e.g. "Chorus". "Song" when the chart has no headers. */
  label: z.string(),
  /** 1 the first time this label appears, 2 the second… */
  label_occurrence: z.number().int().min(1),
  /** An earlier section playing the same chords (or the same loop a different number of times), by index. */
  repeat_of_index: z.number().int().min(0).nullable(),
  chord_count: z.number().int().min(0),
  /** The chord symbols as written, playing order; `N.C.` excluded. */
  symbols: z.array(z.string()),
  /** The centre its chords are read against; null for a section with no chords. */
  centre: Centre.nullable(),
  /**
   * `home`: read in the home key. `own_centre`: the detector hears this
   * section in another key (tentative, like every centre). Null when chordless.
   */
  centre_relation: z.enum(['home', 'own_centre']).nullable(),
  /**
   * `own_evidence`: the section's own chords point to this centre.
   * `inherited`: too short to judge, or it reads home only because home
   * had a head start (D496). `assumed_key`: the user's key.
   */
  centre_basis: z.enum(['own_evidence', 'inherited', 'assumed_key']).nullable(),
  fact_ids: z.array(z.string()),
})
export type SectionSummary = z.infer<typeof SectionSummary>

// ------------------------------------------------------------------ facts ---

/** Occurrences, grouped by section: `{section_index: 2, chord_indices: [1, 7]}` is chords 1 and 7 of section 2 (both 0-based). */
export const Where = z.array(z.object({ section_index: z.number().int().min(0), chord_indices: z.array(z.number().int().min(0)) }))
export type Where = z.infer<typeof Where>

const FactBase = {
  /** Local to this response: the same chart and schema version give the same ids. */
  id: z.string(),
  basis: Basis,
  /**
   * One sentence. A statement about particular chords leads with where they
   * are, counted from 1 as a reader counts: "Chorus (section 2), chords 3–4: …".
   * Up to three places are named; `where` has them all, counted from 0.
   */
  statement: z.string(),
  /** Every occurrence the statement applies to. Empty for a statement about the whole chart, or about a whole section (`section_index`). */
  where: Where,
}

export const Fact = z.discriminatedUnion('type', [
  z.object({ ...FactBase, type: z.literal('home_evidence') }),
  z.object({ ...FactBase, type: z.literal('section_centre'), section_index: z.number().int(), centre: Centre }),
  z.object({
    ...FactBase,
    type: z.literal('outside_chord'),
    symbol: z.string(),
    numeral: z.string(),
    read_in: Centre,
    relationship: z.string(),
    outside_notes: z.array(z.string()),
    borrowed_from: z.array(z.string()),
    target: z.string().nullable(),
  }),
  z.object({
    ...FactBase,
    type: z.literal('cadence'),
    kind: z.enum(['perfect', 'plagal', 'deceptive']),
    from_symbol: z.string(),
    to_symbol: z.string(),
    numerals: z.tuple([z.string(), z.string()]),
    read_in: Centre,
  }),
  z.object({ ...FactBase, type: z.literal('pivot'), symbol: z.string(), from: Centre, to: Centre, from_numeral: z.string(), to_numeral: z.string() }),
  z.object({ ...FactBase, type: z.literal('quality_unstated'), symbol: z.string() }),
  /** A passage the app marks "in two keys here": two centres fit it almost equally (ambiguity.ts). Not a change of key. */
  z.object({
    ...FactBase,
    type: z.literal('ambiguous_span'),
    readings: z.tuple([Centre, Centre]),
    relation: z.enum(['relative', 'parallel', 'other']),
    shared_symbols: z.array(z.string()),
  }),
])
export type Fact = z.infer<typeof Fact>

// ------------------------------------------------------------ occurrences ---

export const Occurrence = z.object({
  address: Address,
  /** 0-based across the whole chart, playing order. */
  ordinal: z.number().int().min(0),
  /** 1 for the section's first chord line. */
  line_in_section: z.number().int().min(1),
  symbol: z.string(),
  /** Symbol-derived: the notes the chord symbol names. Not a voicing. */
  tones: z.array(z.string()),
  /** False when the symbol states no third (E5, Csus4): major or minor is not given. */
  quality_stated: z.boolean(),
  /** Interpretation: everything below holds under `read_in`. */
  read_in: Centre,
  numeral: z.string(),
  function: z.string(),
  relationship: z.string(),
  is_diatonic: z.boolean(),
  outside_notes: z.array(z.string()),
  borrowed_from: z.array(z.string()),
  target: z.string().nullable(),
  cadence: z.enum(['perfect', 'plagal', 'deceptive']).nullable(),
  fact_ids: z.array(z.string()),
})
export type Occurrence = z.infer<typeof Occurrence>

// ----------------------------------------------------------------- result ---

export const AnalysisResult = z.object({
  ...Envelope,
  /**
   * `ok`: every line was read. `partial`: some lines could not be read as
   * chords or words (listed in input_summary); conclusions cover the rest.
   * `insufficient_evidence`: chords were found but none the key scorer reads.
   */
  status: z.enum(['ok', 'partial', 'insufficient_evidence']),
  scope: Scope,
  input: z.object({
    title: z.string().nullable(),
    artist: z.string().nullable(),
    /** Normalised: "minor" arrives as aeolian. */
    key_override: Centre.nullable(),
  }),
  input_summary: z.object({
    section_count: z.number().int(),
    parsed_chord_count: z.number().int(),
    distinct_symbol_count: z.number().int(),
    /** 1-based input lines the parser could not classify as chords, words or headers. */
    unread_line_numbers: z.array(z.number().int()),
    /** Lines read as words (lyrics, notes). Never analysed. */
    text_line_count: z.number().int(),
    no_chord_marker_count: z.number().int(),
  }),
  home: Home,
  sections: z.array(SectionSummary),
  facts: z.array(Fact),
  /** Present with detail "full": the window below. */
  occurrences: z.array(Occurrence).optional(),
  detail_window: z.object({
    detail: z.enum(['summary', 'full']),
    from_ordinal: z.number().int(),
    /** Exclusive. Equal to from_ordinal when no occurrence is returned. */
    to_ordinal: z.number().int(),
    total_occurrences: z.number().int(),
    /** True when every occurrence's per-chord reading is in this response. */
    complete: z.boolean(),
    next_offset: z.number().int().nullable(),
  }),
  limitations: z.array(Limitation),
})
export type AnalysisResult = z.infer<typeof AnalysisResult>

export const ToneMove = z.object({ from: z.string(), to: z.string(), semitones: z.number().int(), respelled: z.boolean() })

export const InspectionResult = z.object({
  ...Envelope,
  scope: Scope,
  address: Address,
  ordinal: z.number().int(),
  section: z.object({ index: z.number().int(), label: z.string(), label_occurrence: z.number().int() }),
  line_in_section: z.number().int(),
  symbol: z.string(),
  /** Fact: from the symbol alone. */
  symbol_facts: z.object({ tones: z.array(z.string()), quality_stated: z.boolean() }),
  /** Inference: the chord's role under the centre it is read in. */
  role: z.object({
    read_in: Centre,
    read_in_basis: z.enum(['home', 'own_centre', 'assumed_key']),
    numeral: z.string(),
    function: z.string(),
    relationship: z.string(),
    is_diatonic: z.boolean(),
    outside_notes: z.array(z.string()),
    borrowed_from: z.array(z.string()),
    target: z.string().nullable(),
    /** Secondary dominants: whether the chord it points at comes next. */
    resolves_to_target: z.boolean().nullable(),
  }),
  /** Contextual inference: this chord against its neighbours. */
  context: z.object({
    previous: z.object({ address: Address, symbol: z.string() }).nullable(),
    next: z.object({ address: Address, symbol: z.string() }).nullable(),
    cadence_here: z.enum(['perfect', 'plagal', 'deceptive']).nullable(),
    pivot: z.object({ from: Centre, to: Centre, from_numeral: z.string(), to_numeral: z.string() }).nullable(),
  }),
  /** Theory, not observation: each tone's nearest tone in the next chord's symbol. The chart says nothing of what was played. */
  voice_leading_options: z.object({ to_next: z.array(ToneMove), note: z.string() }),
  home: z.object({ selected: Centre.nullable(), source: z.enum(['detected', 'user_override']), certainty: Certainty }),
  /** Every fact that covers this chord, exactly as `analyse_chord_chart` states it for the same chart and key (same ids). */
  facts: z.array(Fact),
  limitations: z.array(Limitation),
})
export type InspectionResult = z.infer<typeof InspectionResult>

// ----------------------------------------------------------------- errors ---

/** Integration plan §5, error contract. Musical ambiguity is never one of these. */
export const ErrorCode = z.enum([
  'INVALID_INPUT',
  'NO_READABLE_CHORDS',
  'INPUT_TOO_LARGE',
  'INVALID_OCCURRENCE',
  'RESULT_TOO_LARGE',
  'RATE_LIMITED',
  'ANALYSIS_TIMEOUT',
  'INTERNAL_ERROR',
])
export type ErrorCode = z.infer<typeof ErrorCode>

export const ToolError = z.object({
  code: ErrorCode,
  message: z.string(),
  /** What the caller should do: correct, shorten, re-select, wait, or retry. */
  retry: z.enum(['correct_arguments', 'supply_chart', 'shorten_chart', 'reselect_occurrence', 'use_summary', 'retry_later', 'retry']),
  /** With RATE_LIMITED: wait at least this long before retrying. */
  retry_after_seconds: z.number().int().min(1).optional(),
  /** Quote it to support; random, never derived from the chart. */
  request_id: z.string().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
})
export type ToolError = z.infer<typeof ToolError>

export type Outcome<T> = { ok: true; value: T } | { ok: false; error: ToolError }

// ------------------------------------------------- published for discovery ---

/**
 * What `tools/list` advertises as each tool's output schema (D521). The full
 * schemas above cost ~21,000 characters of every host's tool context, most
 * of it the same few shapes repeated. These describe the same results more
 * briefly: open objects, the fields a host acts on typed, the uncertainty
 * fields typed in full. Every result satisfies both (tested); the server
 * checks each answer against the full schema before sending it.
 */
const Ctr = z.looseObject({ name: z.string() }).partial().describe('Also tonic and mode.')
const Obj = z.looseObject({})

export const PublishedAnalysisResult = z.looseObject({
  schema_version: z.literal(SCHEMA_VERSION),
  request_id: z.string(),
  status: z.enum(['ok', 'partial', 'insufficient_evidence']).describe('partial: some lines unread (input_summary).'),
  home: z.looseObject({
    selected: Ctr.nullable(),
    source: z.enum(['detected', 'user_override']),
    certainty: Certainty.describe('A word, never a number. tentative: detected; assumed: the user chose it; insufficient: nothing readable.'),
    selection: Selection,
    doubts: z.array(z.looseObject({ code: DoubtCode, text: z.string() }).partial()),
    alternatives: z.array(z.looseObject({ centre: Ctr }).partial()),
    override_scope: z.enum(['home_and_sections_without_own_key']).nullable(),
  }),
  sections: z.array(
    z.looseObject({ index: z.number().int(), label: z.string(), label_occurrence: z.number().int(), centre: Ctr.nullable(), centre_relation: z.enum(['home', 'own_centre']).nullable() }).partial(),
  ),
  facts: z.array(
    z
      .looseObject({
        id: z.string(),
        type: z.enum(['home_evidence', 'section_centre', 'ambiguous_span', 'outside_chord', 'cadence', 'pivot', 'quality_unstated']),
        basis: Basis,
        statement: z.string().describe('Leads with its place, counted from 1; quote it as given.'),
        where: Where,
      })
      .partial(),
  ),
  occurrences: z.array(Obj).optional(),
  detail_window: z.looseObject({ complete: z.boolean(), next_offset: z.number().int().nullable() }).partial(),
  limitations: z.array(Obj),
})

export const PublishedInspectionResult = z.looseObject({
  schema_version: z.literal(SCHEMA_VERSION),
  request_id: z.string(),
  address: Address,
  section: z.looseObject({ index: z.number().int(), label: z.string(), label_occurrence: z.number().int() }).partial(),
  symbol: z.string(),
  role: z.looseObject({ read_in: Ctr, numeral: z.string(), relationship: z.string(), is_diatonic: z.boolean() }).partial(),
  home: z.looseObject({ certainty: Certainty }).partial(),
  facts: z.array(z.looseObject({ id: z.string(), statement: z.string(), where: Where }).partial()),
})
