# Distonic

Paste a chord sheet and get the key, a colour-coded map of the song, what every
chord is doing in that key and why, and its shape on a fretboard. Five
languages. Everything is analysed in the browser, with no model call and no
account.

**Live: https://distonic.app**

## Calibration result

Key detection is scored against published expert harmonic analyses: the RS200
corpus (CC-BY-4.0) and the McGill Billboard annotations (CC0). Neither is
committed; both are fetched and checksummed by script.

| split | home-key accuracy |
|---|---|
| tuning | 84.3% (744 / 883) |
| held out | **85.6% (346 / 404)** |

The largest single gain came from replacing a weight with a threshold (D312 in
`DECISIONS.md`). "The first chord is the key" scored 81.7% held out, and the
full scorer, with every weight tuned, reached 78.9%. Below 0.90 confidence the
scorer now defers to the opening chord, and held-out accuracy went from
**74.5% to 84.9%**.

### Reproduce it

```bash
npm ci
make corpus        # McGill Billboard 2.0 annotations → eval/corpus/ (checksummed)
make bench-fetch   # RS200 → bench/corpora/
make keybench      # prints the tuning and held-out lines above
```

The held-out split is fixed by song id, and a test asserts the tuning path
never reads it.

## Known weak spots (from `PROJECT-BRIEF.md`)

- **Key detection is still the ceiling.** About one song in seven gets a
  confident, fully explained analysis in the wrong key, and everything
  downstream depends on the key.
- **Modulation precision is about 20%.** The detector flags far more key
  changes than songs contain. Raising the margin trades away recall, and no
  margin separates a section leaning toward the dominant from one that has
  arrived there.
- **The book-derived calibration set is thin.** Only a few published book
  analyses have a chords-only input sheet yet, so that score rests on a
  handful of songs.
- **Spanish and Portuguese prose is translated, not written.** French and
  Japanese were rewritten against harmony sources in those languages.

## Tests

```bash
npm ci && npm test
```

The suite covers the parser, key scorer, analysis, phrasebooks in five
languages, the UI and the analysis contract.

## What is not here

This repository holds the application and its evaluation. It leaves out the
server and its deployment, the song calibration charts, and anything fetched
from a third party. Contact addresses in the source are placeholders.

## Licence

Published for review only. All rights reserved; see `LICENSE`.
