/**
 * Display-only accidentals (phase 76, 3e): `Bb` reads as `B♭`, `F#m7` as
 * `F♯m7`. Parsing and stored data keep the ASCII spelling; only what the
 * eye sees changes. `/` and the note after it are handled the same.
 */
export function pretty(symbol: string): string {
  return symbol.replace(/([A-G])b/g, '$1♭').replace(/([A-G])#/g, '$1♯')
}
