#!/bin/bash
# Cache Pollack essays locally, once.
#
# Politeness first: two seconds between requests, and a file already in raw/ is
# never fetched again. This is a small volunteer-run mirror of a twenty-year-old
# scholarly series; there is no reason to be rude to it, and re-extraction
# should never mean re-fetching.
#
# raw/ is gitignored. The essays are someone else's copyright — cached so the
# extraction is repeatable, never committed, never quoted in a fixture.
#
#   ./bench/books/fetch.sh iwthyh sly-1 fmty-1 ...

set -uo pipefail
BASE="https://www.recmusicbeatles.com/public/files/awp"
RAW="$(cd "$(dirname "$0")" && pwd)/raw"
mkdir -p "$RAW"

first=1
for slug in "$@"; do
  out="$RAW/$slug.html"
  if [ -s "$out" ]; then
    printf "  %-14s cached (%s bytes)\n" "$slug" "$(wc -c < "$out" | tr -d ' ')"
    continue
  fi
  [ $first -eq 1 ] || sleep 2
  first=0
  code=$(curl -sL -o "$out" -w '%{http_code}' --max-time 30 \
    -A 'Distonic research cache (one-off, cached locally, not redistributed)' \
    "$BASE/$slug.html" 2>/dev/null)
  if [ "$code" = "200" ] && [ -s "$out" ]; then
    printf "  %-14s fetched (%s bytes)\n" "$slug" "$(wc -c < "$out" | tr -d ' ')"
  else
    rm -f "$out"
    printf "  %-14s FAILED (http %s)\n" "$slug" "$code"
  fi
done
