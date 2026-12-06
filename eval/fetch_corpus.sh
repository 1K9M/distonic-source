#!/bin/bash
# harmony/eval/fetch_corpus.sh — download the evaluation corpus.
#
# This is DEVELOPER TOOLING, not part of the app. The "no network requests"
# rule in LEGAL.md binds the shipped bundle, which handles a user's pasted
# text; this runs on a developer machine, touches no user content, and is not
# subject to the CSP. That distinction is written down in LEGAL.md so it cannot
# be mistaken for an exception being carved out quietly.
#
# CORPUS: McGill Billboard, version 2.0 / 2.0.1.
#   740 distinct songs sampled from the Billboard charts, hand-annotated with
#   chords, key, structure and timing. Annotations only — no audio, no lyrics.
#
# LICENCE: CC0. DDMAL waived all copyright and neighbouring rights, so
#   redistribution and derivative works are unrestricted. The data is still NOT
#   committed to this repository: it is ~5MB of third-party research data with
#   its own citation norms, and a checked-in copy would rot silently against
#   upstream. Fetch it, verify the checksum, keep it out of git.
#
# Scholarly norm: cite Burgoyne, Wild & Fujinaga (ISMIR 2011) in any published
# use. See eval/CORPUS.md.
#
#   ./eval/fetch_corpus.sh            # download and verify
#   ./eval/fetch_corpus.sh --verify   # verify an existing download only

set -uo pipefail

HARMONY_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$HARMONY_DIR/eval/corpus"
SUMS="$HARMONY_DIR/eval/corpus.sha256"

INDEX_URL="https://www.dropbox.com/s/o0olz0uwl9z9stb/billboard-2.0-index.csv?dl=1"
CHORDS_URL="https://www.dropbox.com/s/2lvny9ves8kns4o/billboard-2.0-salami_chords.tar.gz?dl=1"

cd "$HARMONY_DIR"
mkdir -p "$DEST"

verify() {
  if [ ! -f "$SUMS" ]; then
    echo "no checksum file yet — writing one from what was just downloaded"
    ( cd "$DEST" && shasum -a 256 billboard-index.csv billboard-salami_chords.tar.gz ) > "$SUMS"
    cat "$SUMS" | sed 's/^/  /'
    return 0
  fi
  ( cd "$DEST" && shasum -a 256 -c "$SUMS" ) || {
    echo
    echo "CHECKSUM MISMATCH. The upstream files changed, or the download is corrupt."
    echo "Do not tune against data you cannot identify — investigate before continuing."
    return 1
  }
}

if [ "${1:-}" = "--verify" ]; then
  verify
  exit $?
fi

echo "fetching McGill Billboard 2.0 (CC0, annotations only)…"
curl -sSL --max-time 300 -o "$DEST/billboard-index.csv" "$INDEX_URL" || {
  echo "index download failed"; exit 1; }
curl -sSL --max-time 600 -o "$DEST/billboard-salami_chords.tar.gz" "$CHORDS_URL" || {
  echo "annotation download failed"; exit 1; }

# A Dropbox error page is HTML and will happily save as a .tar.gz.
if ! file "$DEST/billboard-salami_chords.tar.gz" | grep -qi 'gzip'; then
  echo "downloaded file is not gzip — Dropbox probably served an error page:"
  head -c 200 "$DEST/billboard-salami_chords.tar.gz"
  exit 1
fi

tar -xzf "$DEST/billboard-salami_chords.tar.gz" -C "$DEST"
echo
verify
echo
echo "songs annotated: $(find "$DEST" -name 'salami_chords.txt' | wc -l | tr -d ' ')"
echo "index rows:      $(($(wc -l < "$DEST/billboard-index.csv") - 1))"
echo "location:        $DEST  (gitignored)"
