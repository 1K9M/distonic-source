# Evaluation corpus

## What is used, and under what licence

| Corpus | Licence | Verdict |
|---|---|---|
| **McGill Billboard 2.0** | **CC0** — "the DDMAL has waived all copyright and related or neighbouring rights to the McGill Billboard annotations" | **Adopted.** Redistribution and derivatives unrestricted. Annotations only, no audio, no lyrics. 890 annotated slots, 740 distinct songs. |
| Isophonics (Beatles, Queen, Carole King) | **Not formally specified.** Described as "freely available for research purposes"; derivative works have been released under CC BY 4.0, and other C4DM datasets carry NC terms | **Not adopted.** An unstated licence is not a permissive one. Could be added later behind a fetch script, never committed. |
| Hooktheory / TheoryTab | Commercial product, user-contributed content. An automated request for the terms page returned **HTTP 403** | **Refused.** A site that blocks bots from reading its own terms is not one to bulk-download from, and this project already refuses scraping chord sites (LEGAL.md). |

The corpus is **not committed**. `eval/fetch_corpus.sh` downloads and checksums
it into `eval/corpus/`, which is gitignored. CC0 would permit committing it, but
5MB of third-party research data would rot silently against upstream, and the
checksum makes "which data produced these numbers" answerable.

Cite Burgoyne, Wild & Fujinaga, *An Expert Ground-Truth Set for Audio Chord
Recognition and Music Analysis* (ISMIR 2011) in any published use.

## What this corpus can and cannot measure

It annotates chords, structure, timing and **tonic**. It does not annotate
mode, cadences or pivots.

| | |
|---|---|
| **Measurable** | Tonic accuracy (n=890). Modulation detection (83 songs declare more than one tonic). Tonic confusion matrix. |
| **Not measurable** | Mode accuracy — no mode labels, so Ionian vs Aeolian cannot be scored. Cadence precision/recall — no cadence labels. Pivot precision/recall — no pivot labels. |

The work order asked for cadence and pivot P/R. **Those numbers cannot be
produced from this corpus and have not been faked.** Modulation detection is
the nearest available proxy for pivots and is reported instead. Options for
genuine cadence figures, none of them free:

1. Hand-label a cadence set. Small n, but in-domain and honest about it.
2. Use a classical corpus that does label cadences (the DCML annotations, for
   instance). Out of domain for a rock tool; a cadence rule tuned on Mozart is
   not obviously the rule this app wants.
3. Drop cadence P/R and treat tonic accuracy as the aggregate signal, since a
   mis-fired cadence usually shows up as a wrong tonic anyway.

Option 3 is what the baseline does; option 1 is the recommendation if cadence
behaviour is ever tuned directly.

## Coverage gaps

The importer refuses to coerce what it cannot express, and reports instead. The
long tail is ~1.5% of chord instances: extended and altered qualities
(`min(b13)`, `maj13`, `sus4(b7,9,13)`, `maj7(#11)`), the corpus's `1(...)`
bare-root-with-extensions notation, and `/bb13` inversions. These chords are
skipped, not guessed at.

## Splits

Songs whose id ends in **8 or 9** are held out — about a fifth of the corpus,
selected by a stable property of the id so the split cannot drift between runs.
`src/lib/__tests__/heldout.test.ts` asserts the tuning path never reads them.
