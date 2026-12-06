# notes/ — policy

What the song-notes writer may say, and how sure it may sound. Version en-4
(2026-09-29), after the owner's combined review of pool en-3.

## Provenance (review F)

| Status | What | Examples |
|---|---|---|
| observed | read off the chart: which chords occur, where, how often; the notes of a chord; which notes are outside the key | "four chords", "B (B-D♯-F♯)", "brings a D♯" |
| derived | computed by a rule from observations: scale membership, chord-tone paths and voice-leading (traced through chord tones, no voicing), shared notes, counts of steps, repeats and transpositions | "fits G minor", "D on G, up to D♯ on B", "keeps E and G of Em" |
| interpretation | a hearing: a chord's function, borrowing, readings, opinions | "reads as V/vi", "can be read as borrowed from", "a near-miss" |

A pool entry's `certainty` is the most it may sound; it may never sound more
certain than the fact it is about (checked, E3). A frame that only restates
observations may realise any slot.

## The review's cross-cutting rules (A1–A12), as implemented

- **A1** `Notes.convention` carries "Voice-leading here is traced through the chord tones; the chart carries no voicings.", said once with the key line; motion and path slots are `derived`. Salience and listener claims are refused by the draft filter and by the checker.
- **A2** Section frames speak of chords: "every chord in {section} is from the key".
- **A3** A borrowing source is named only when it is the parallel major, minor, Dorian, Mixolydian or Lydian (`sourceAllowed`); otherwise the chord is only "outside the key". Provenance is "fits" / "can be read as borrowed from", never "out of", "comes from", "reaches into".
- **A4** One sentence per chord: relationship, else concept, else outside-key. A cadence sentence and a move sentence on the same chord are never both written. A move sentence is written only when its predicate holds (D).
- **A5** `distinctCount` and `positionCount`; the realiser makes a count agree with its noun and verb ("one chord", "one of them brings", "no chords").
- **A6/D** `movePredicate` in plan.ts: amen-ending, borrowed-iv, deceptive-cadence, flat-seven, four-chord-loop (+ allDiatonic), key-lift, relative-minor, secondary-dominant, three-chords, two-five-one.
- **A7** The target (`targetChord`) and the chord that follows (`next`) are separate bindings; "never comes" is refused.
- **A8** Enharmonic wording needs `enharmonicPair` (each spelling moving the way it leans on this path) and says "here".
- **A9** Held: chromatic mediants route to outside-key until directed named intervals and a subtype policy exist.
- **A10** Chord symbols as the chart spells them; note names with ♭ and ♯ (theory/CONVENTIONS.md §1).
- **A11** Positions alternate edge phrasings ("the last chord before the verse", "late in the chorus") with ordinals.
- **A12** After the key line, `{key}` renders "the key".

## The song line and the fold (D531)

A song's main progression is said once, above the sections: `derived` from the
chart (`song.ts`), with what each in-key chord does from the same role words as
the drawer. "From the key" is said once: two or more such sections share one line.

## Held (never selected until lifted)

Cadence slots (weights.json `cadenceHeld`) until the engine defines a phrase
boundary; `opinion.borrowed-at-phrase-end.*` likewise; chromatic mediants;
`repeat.*.fallback` (each repeat subtype has its own); the H entries of the
review marked `hold: true` in the pool with the reason in `review`.

## Glosses and context (owner, 2026-09-29)

A numeral carries a short gloss the first time the notes print it ("III, the
major chord built on the key's third note"; "V/vi, the chord that sets up
Em"), never again, and never where it would not read ("the II of C Lydian",
"the major V"). Context comes from facts, not verdicts: a chord's notes, the
source scale's notes, the key's own chord on that root, the notes a chord
shares with the one it replaces, the step home, the rise and fall of a line.
Where a richer frame's facts hold, it is preferred.
