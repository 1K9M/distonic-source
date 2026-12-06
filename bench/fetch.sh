#!/bin/bash
# bench/fetch.sh — acquire the benchmark corpora. Idempotent.
#
# Developer tooling. The "no network requests" rule in LEGAL.md binds the
# shipped app, which handles a user's pasted text; this runs on a developer
# machine, touches no user content, and is not subject to the CSP.

set -uo pipefail

BENCH="$(cd "$(dirname "$0")" && pwd)"
CORPORA="$BENCH/corpora"
mkdir -p "$CORPORA"

# ── RS200 (primary) ────────────────────────────────────────────────────────
# Rolling Stone 200, de Clercq & Temperley. Two independent expert analyses of
# every song — which is the whole reason it is the primary corpus, because it
# makes an inter-analyst ceiling computable.
RS_DIR="$CORPORA/rs200-json"
if [ -d "$RS_DIR/.git" ]; then
  echo "rs200: already present, pulling"
  git -C "$RS_DIR" pull --ff-only >/dev/null 2>&1 || echo "  (pull failed; keeping what is here)"
else
  echo "rs200: cloning"
  git clone --depth 1 https://github.com/danigb/rock-corpus.git "$RS_DIR" >/dev/null 2>&1 \
    || { echo "  clone failed"; exit 1; }
fi

# Timing data does NOT need a separate download: the mirror vendors the whole
# of the original `source/` tree unmodified, including timing_data/ and the
# pre-expanded harmony files. Fetching from the portal as well was duplicating
# what was already on disk.
TIMING="$RS_DIR/source/data/timing_data"

# ── McGill Billboard (secondary) ───────────────────────────────────────────
# Already fetched by eval/fetch_corpus.sh; reuse it rather than downloading a
# second copy. CC0.
BB="$CORPORA/billboard"
if [ ! -d "$BB" ] && [ -d "$BENCH/../eval/corpus/McGill-Billboard" ]; then
  ln -sfn "$BENCH/../eval/corpus/McGill-Billboard" "$BB"
  echo "billboard: linked from eval/corpus"
elif [ ! -d "$BB" ]; then
  echo "billboard: not present — run ./eval/fetch_corpus.sh first (CC0)"
fi

echo
EXP="$RS_DIR/source/data/rs200_harmony_exp"
echo "rs200 songs:     $(node -e "console.log(Object.keys(require('$RS_DIR/corpus/songs.json')).length)" 2>/dev/null)"
echo "  DT analyses:   $(ls "$EXP"/*_dt.txt 2>/dev/null | wc -l | tr -d ' ')"
echo "  TdC analyses:  $(ls "$EXP"/*_tdc.txt 2>/dev/null | wc -l | tr -d ' ')"
echo "  timing files:  $(ls "$TIMING"/*.tim 2>/dev/null | wc -l | tr -d ' ')"
echo "billboard:       $(find "$BB/" -name 'salami_chords.txt' 2>/dev/null | wc -l | tr -d ' ') songs"
