# theory/ — conventions

Version 1 (2026-09-29, song-notes pilot). Everything under `src/lib/theory/`
follows this file; a change here is a version bump and a line in
`docs/plans/phase-85-song-notes-pilot.md`. The layers:

- **exact** — `pitch.ts`, `interval.ts`, `voice.ts`: arithmetic with one right
  answer once the spelling is given.
- **conventions** — `chords.ts`, `scales.ts`, this file: choices that could
  have gone another way, written down once.
- **interpretations** — not here. Borrowing, function, tonic, readings stay in
  the engine (`src/lib/analysis.ts`, `key.ts`, `readings.ts`) with their
  evidence.

tonal is the test oracle, not the implementation: no file under `theory/`
imports it. `__tests__/crosscheck.test.ts` compares every table entry and
≥10,000 random intervals; any disagreement fails the build and is settled by
a fixture plus a line below, never by deferring to either library.

## §1 Notes

- A note is a letter A–G (uppercase only) and an accidental count. `#`/`♯`
  +1, `b`/`♭` −1, `x`/`𝄪` +2, `𝄫` −2; they may repeat (`F##`, `Bbb`).
- A lone lowercase `b` is a flat sign, never the note B.
- Pitch classes wrap: B♯ = 0, C♭ = 11, E♯ = F, F♭ = E.
- Spelling is kept. D♯ and E♭ are the same pitch class and different notes;
  prose prints the spelling the chord uses (`pretty()`: ♯ and ♭).

- **Symbols in prose (owner's review A10):** chord symbols are printed as the
  chart spells them (ASCII: `Ab7`, `F#m`); note names are printed with ♭ and ♯
  (`A♭`, `F♯`); a Roman numeral's case is never altered (it carries the
  quality), and its accidental is printed ♭/♯ (`♭VII`, `V/♭II`).

## §2 Distances and intervals

- `upward(a, b)`: semitones going up, 0–11.
- `signed(a, b)`: the shorter way, −5…+6. **The tritone is +6 (up)** — it has
  no shorter way, and one direction has to be chosen.
- `shortest(a, b)`: 0–6.
- Named intervals are ascending and simple, tonal's convention: `m3`, `P5`,
  `A4`, `d7`. An ascending interval never has a negative size: one that would
  is taken an octave up (C→C♭ is `d8`, 11 semitones; E→F𝄫 is `dd9`).
- Past doubly augmented/diminished, theory refuses to name an interval or a
  scale degree (null). tonal names them; the cross-check accepts the refusal
  only where tonal's alteration is beyond ±2.
- Size words (`words.en.ts`): 1 "a semitone", 2 "a whole tone", 6 "a
  tritone", otherwise "n semitones". F♯ → F♭ is a whole tone.

## §3 Chord symbols

The accepted families and their intervals are `FAMILIES` in `chords.ts`
(55 families, every alias a subset of what the engine's parser accepts —
checked). Deliberate differences from tonal, each pinned by a fixture:

- **m7♯5** is spelled from the symbol: the fifth is augmented (C E♭ G♯ B♭).
  tonal writes a ♭6 (A♭). Same pitch classes.
- **m9♭5** lists the ninth after the seventh (C E♭ G♭ B♭ D); tonal lists it
  as a second. Same notes.
- **Slash chords**: the bass comes first. An inversion rotates (C/E → E G C).
  A bass that is a chord tone under another spelling is that tone, written as
  the bass (F♯/B♭ → B♭ C♯ F♯; tonal: B♭ F♯ A♯ C♯, one pitch twice). An upper
  extension in the bass moves to the front alone and is listed once (C9/D →
  D C E G B♭; tonal: D C E G B♭ D).
- **11** has no third (C G B♭ D F), as tonal and jazz practice have it; `third`
  is false, so no major/minor claim is made from it.
- `C6/9` is a six-nine, not a C6 over a 9: a slash is a bass only when a note
  follows it.
- `Δ` is maj7 (the parser rewrites it to exactly that). Compound Δ aliases
  (`Δ9`, `mΔ`) are not accepted, because the parser's rewrite breaks them.
- `o` and `h` alone are not dim/half-dim (the parser refuses them: "Do",
  "Ah"); `o7` and `h7` are.

## §4 Ambiguity

A suffix that names more than one chord is **ambiguous**: `2` (add9 or sus2),
`alt`, `7alt`, `alt7` (which alterations is unsaid). `readChord` returns the
readings as a list and `chordTones` returns null. Nothing downstream states
the tones of an ambiguous chord. The engine's parser still reads `C2` as add9
and `C7alt` as 7♯5♯9 (tonal's choice) — that is an engine behaviour, recorded,
not changed in the pilot.

Unknown suffixes are **unsupported**: no guess, no tones.

## §5 Scales and brightness

- The seven modes plus harmonic minor, melodic minor, harmonic major, spelled
  one letter per degree.
- **Brightness order**: Lydian, Ionian, Mixolydian, Dorian, Aeolian, Phrygian,
  Locrian. Each step flattens exactly one degree (tested). "n steps darker" is
  the difference of positions; positive is darker. Non-modal scales have no
  position.
- Scale degrees are named against the major scale on the tonic by letter:
  `bVII`, `#IV`, `bII`.

## §6 Voice-leading between two chords

`nearestMoves(a, b)`: each tone of `a` goes to the nearest tone of `b`. Ties
go to the same chord member (root→root, third→third), then down. A hold with a
different spelling is a hold and is marked `respelled`. This is the smallest
account of the change, **not a voicing**: prose built on it says "a voice
through the chord tones", never "the top note" or "the bass line".

## §7 Words

Note names, interval sizes and names, chord-tone lists and "n steps" are
never literal text in a frame, a pool entry or generated prose. They are
computed here and inserted. `words.en.ts` holds the English words; the notes
checker re-derives every such word in rendered text and rejects a mismatch.
