# Distonic analysis contract, schema 1.0

What ChatGPT and Claude get from Distonic through MCP. The definition is
`public-schema.ts` (zod). The frozen JSON Schema is `contract/schema-1.0.json`,
and `contract/examples/` holds examples written from this page. The tools are
`analyse_chord_chart` and `inspect_chord_occurrence` (`../mcp/tools.ts`). A third tool,
`prepare_chart_handoff` ("Open in Distonic"), has its own contract and version (`OPEN-IN-DISTONIC.md`) and
changes nothing here: an analysis never carries a link.

## Arguments

| tool | argument | rule |
|---|---|---|
| both | `chart` (required) | The chord chart as supplied: at most 64 KiB of UTF-8, 512 chords and 32 sections. Over a limit → `INPUT_TOO_LARGE`, never truncated. |
| both | `key_override` | `{ tonic: ^[A-G][#b]?$, mode }`. Modes: the seven church modes, plus `major`/`minor`, which become `ionian`/`aeolian`. The result echoes the normalised key in `input.key_override`. |
| analyse | `title`, `artist` | Labels only, at most 200 characters each. Never used to look anything up (`TITLE_NOT_USED`). |
| analyse | `detail` | `summary` (default) or `full`. |
| analyse | `occurrence_offset` | With `full`: the first chord of the page, 0-based in playing order. |
| inspect | `section_index`, `chord_index_in_section` | 0-based. Both are checked against this exact chart; a stale address → `INVALID_OCCURRENCE`. |

Unknown arguments are refused (`INVALID_INPUT`, naming the field).

## Places

- **Addresses** are `{section_index, chord_index_in_section}`, both 0-based. Sections are the parser's, chordless
  ones included, so `sections[i].index === i`. `N.C.` is not a chord and takes no index.
- **`where`** in a fact groups addresses by section: `[{section_index, chord_indices}]`.
- **Statements** lead with their place in reader's terms, counted from 1:
  `Chorus (section 2), chords 3–4: D → Em (V–vi) ends a phrase with a deceptive cadence in G major (Ionian).`
  A cadence names both of its chords. Up to three places are named, then "and N more places (see where)".
  A host should quote these places, not infer them from symbols. The same symbols recur with different roles
  (D520: Claude once moved this cadence into the verse because the statement carried no place).
- A section's label is repeated with `label_occurrence` (1, 2, …). A label is never an address.

## How sure

- `home.certainty` is a word: `tentative` for a detected home, `assumed` for the user's key, `insufficient` when
  no chord could be read. There is no `strong`: nothing is calibrated yet (D496). **No number in any result is
  a confidence, score, margin or probability**, and every published number is an integer.
- `home.doubts` lists the app's own hedges, exactly when the app shows them. `CHOSEN_BY_RULE` is the key
  picker's "Low · Chosen from the opening chord / how the sections read" (D496). `CLOSE_ALTERNATIVE`, with
  `home.alternatives`, is the app's "Possible alternative reading" (D497, unchanged).
- `ambiguous_span` facts are the app's "in two keys here" passages.
- `basis` on every fact: `symbol` (from the chord symbols alone), `structure`, `evidence` (what the key scorer
  counted), or `interpretation` (true only under the chosen reading).

## A manual key (D519)

The facade follows **the app**: the user's key is the home, and every section *without a key of its own*.
A section the detector hears in another key keeps that key. The result says so:
`home.source: user_override`, `certainty: assumed`,
`override_scope: home_and_sections_without_own_key`, and limitation `ASSUMED_KEY`. The detector's own
reading is kept apart in `home.detected_reading`; it is never evidence for the user's key. There are no
doubts and no alternatives.

**Known difference, deliberately not resolved here.** `src/lib/learn/analyse.ts` and the notes/liner
payload (`liner/payload.ts`) apply a manual key to *every* chord and drop detected key changes. Both
behaviours are tested (`__tests__/parity.test.ts`, `__tests__/contract.test.ts`). Making them agree is an
engine-side decision for the owner. "Open in Distonic" lands in the app, which is why the facade follows it.

## Completeness and pages

- The summary carries every fact, every section and its chord symbols, but no per-chord readings
  (`detail_window.complete: false`).
- `detail: full` adds per-chord readings a page at a time: up to 32 chords, fewer if the 26,000-character
  result budget is reached. `detail_window` states `from_ordinal`, `to_ordinal` (exclusive),
  `total_occurrences`, `complete` and `next_offset` (null on the last page). Whole-chart context is computed
  before the page is cut, so a page never changes a reading.
- **One set of facts:** summary, every full page and `inspect_chord_occurrence` carry the same facts, word for
  word, with the same ids. An inspection's `facts` are those covering that chord (tested).

## Errors

A recoverable failure is a tool result with `isError: true`. Its first text block is `CODE: message`; its
second is `{"error": {code, message, retry, retry_after_seconds?, request_id?, details?}}`.

| code | when | `retry` |
|---|---|---|
| `INVALID_INPUT` | wrong shape, unknown field, unsupported key, offset past the end | `correct_arguments` |
| `NO_READABLE_CHORDS` | no chord symbol found (a title, lyrics, empty) | `supply_chart` |
| `INPUT_TOO_LARGE` | over 64 KiB, 512 chords or 32 sections | `shorten_chart` |
| `INVALID_OCCURRENCE` | the address is not in this chart | `reselect_occurrence` |
| `RESULT_TOO_LARGE` | the summary itself exceeds the budget (pathological charts; no corpus chart does) | `shorten_chart` / `use_summary` |
| `RATE_LIMITED` | the boundary's limiter refused the call: HTTP 429, `Retry-After`, a JSON-RPC error whose `data` is the error object | `retry_later` (`retry_after_seconds`) |
| `ANALYSIS_TIMEOUT` | **reserved, not emitted in 1.0.** The analysis is synchronous and nothing in a request can interrupt it. Work is bounded by the input limits and by the platform's CPU limit. | `retry` |
| `INTERNAL_ERROR` | anything unexpected, including a result that would break this contract | `retry` (quote `request_id`) |

Protocol errors (malformed JSON, an unknown tool or method) are JSON-RPC errors, not tool results.
Musical ambiguity is never an error.

## Discovery

`tools/list` advertises shorter output schemas (`PublishedAnalysisResult`, `PublishedInspectionResult`).
They are open objects, with the fields a host acts on typed and the uncertainty vocabulary typed in full. Every
answer is checked against the full schema before it is sent. Measured: 25,855 → 7,739 characters (2025
protocol) and 25,969 → 7,853 (2026-07-28). The two analysis tools are unchanged by I5/I6; with the handoff
tool added, `tools/list` is 8,707 (2025) and 8,838 (2026-07-28) characters. The budget is our engineering
budget, not a documented host limit: 8,000 for two tools (D521), 9,000 for three (D527).

## Versioning

`schema_version` is `1.0`, frozen in `contract/schema-1.0.json` (tested). Adding an optional field, a fact
type or a limitation code makes 1.x, announced in this file. Removing or renaming a field, or changing a
field's meaning, makes 2.0. `engine_version` is the build; the same chart at the same version gives the
same result, apart from `request_id`.

## Never in a result or a log

Raw scores, margins or confidences; a global runner-up unrelated to the key shown; calibration checklists;
content fingerprints; browser identifiers or share keys; anything looked up by title.
