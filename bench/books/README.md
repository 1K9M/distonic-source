# Book-derived calibration corpus

~100 songs where a published analysis says what the key is, what each
interesting chord is doing, and why — encoded as facts and paired with the chord
sheet as input.

**This is a held-out test set, not a tuning set.** Weights are never fitted to
it. Its deliverable is not a score but three lists: keys the engine gets wrong
and how, relationships its enum cannot express, and `why` categories no
phrasebook fact answers.

## Running it

```bash
npx tsx bench/books/validate.ts   # every fixture against schema.json
npx tsx bench/books/run.ts        # score, then the three gap lists
```

`run.ts` skips any fixture whose `input.file` is null and says how many are
waiting. A fixture is useful before its sheet exists — the facts are the slow
part.

## What is in here

| path | what | committed? |
|---|---|---|
| `schema.json` | the fixture shape, and both closed vocabularies | yes |
| `example.json` | a fixture that exercises the schema; not a real analysis | yes |
| `fixtures/*.json` | one song each, facts only | yes |
| `input/*.txt` | chord sheets, lyrics replaced by lorem ipsum | yes |
| `raw/` | fetched source HTML, cached so extraction is repeatable | **no** |
| `validate.ts` | schema check; also exported for the unit tests | yes |
| `run.ts` | the scorer | yes |

## Copyright

**No source prose lives in this repository.** A fixture records what an
analysis claims — a key, a numeral, a relationship — and cites where. It never
quotes. Facts about a piece of music are not the analyst's to own; their
sentences are.

`raw/` is gitignored for the same reason: fetched pages are cached locally so
that re-extracting does not mean re-fetching, and they are never committed.

**And no song lyrics, ever.** `input/*.txt` carries real chord sheets with
every lyric line replaced by lorem ipsum of the same length — the length
matters, because column alignment is what pairs a chord with the word beneath
it. `guardrails.test.ts` fails the build if a real word appears there.

## Adding a song

1. Write `fixtures/<id>.json`. `id` is kebab-case, usually `artist-title`.
2. Cite the source in `sources`. If two books disagree about the key, keep both
   under `truth.disputed` — the song stays, and it scores separately.
3. If the move has no `relationship` in the enum, use `other` and put the
   book's own name for it in `device`. **That is a finding, not a failure**:
   Phase 5 counts them.
4. If it has no `why`, add one to `schema.json` **in its own commit**. The
   vocabulary's growth is the record of what the phrasebook could not say, and
   a category added in passing loses that.
5. `npx tsx bench/books/validate.ts`.

Sheets go in later, in bulk — `input.file: null` until then.

## Fixtures from YouTube breakdowns

`*-yt.json` fixtures are written by the Distonic radar (`make radar-to-corpus`,
D417): what a song-breakdown video claims, extracted from its captions by a
model and checked against an Ultimate Guitar sheet. Every source is
`kind: "video"`, and the scorer keeps them apart — the numbers above and the
headline chart are books only; the videos have their own block. The `radar`
field says which videos and how many claims were left out and why. Do not
edit these by hand: rerun the command, which rewrites them.

## Sources

Free, fetchable: Alan W. Pollack's *Notes on…* series; Walter Everett, "Making
Sense of Rock's Tonal Systems" (*MTO* 10.4); Philip Tagg, *Everyday Tonality
II*; Open Music Theory's pop-harmony chapters.

Purchased, uploaded by hand: Pedler, *The Songwriting Secrets of the Beatles*;
Doll, *Hearing Harmony*; Everett, *The Foundations of Rock*; Hooktheory I & II;
Biamonte, "Triadic Modal and Pentatonic Patterns in Rock Music"; Nobile, *Form
as Harmony in Rock Music*; Rooksby, *How to Write Songs on Guitar*.

The plan, and which to buy when: `docs/plans/book-corpus.md`.
