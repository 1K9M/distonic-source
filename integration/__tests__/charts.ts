/**
 * Native charts for the facade's tests: chord progressions and lorem ipsum,
 * never lyrics (repository rule). Each one is here for a shape the plan
 * names (integration plan §12): repeats, ambiguity, a change of key, slash
 * chords and extensions, borrowed chords, applied dominants, chords with no
 * third, unreadable symbols, N.C., ChordPro.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export const CHARTS: Record<string, string> = {
  repeats: `[Verse]
G    D    Em   C
Lorem ipsum dolor sit amet
G    D    C    C
[Chorus]
C    G    D    Em
C    G    D    D
[Verse]
G    D    Em   C
Consectetur adipiscing elit
G    D    C    C
[Chorus]
C    G    D    Em
C    G    D    D`,

  relative: `[Verse]
Am   F    C    G
Am   F    C    G
[Chorus]
F    G    Am   Am
F    G    C    C`,

  modulating: `[Verse]\nF    Bb   C    F\nF    Bb   C    F\n[Bridge]\nA    D    E    A\nA    D    E    A\nF#m  D    E    A\n[Verse]\nF    Bb   C    F`,

  extensions: `[Intro]
Cmaj7   G/B   Am7   Fadd9
[Verse]
Dm7     G7sus4   Cmaj7   C6/9
Fmaj7   E7/G#    Am7     D9
Dm7     G13      C       C`,

  borrowed: `[Verse]
C    E7   Am   Fm
C    A7   Dm   G7
[Chorus]
F    Fm   C    Ab
Bb   G7   C    C`,

  power: `[Riff]
E5   G5   A5   C5
E5   G5   B5   A5
[Verse]
E5   D5   A5   E5`,

  unicode: `[Verse]
F♯m  D    A    E
A    E    F♯m  D
[Chorus]
D    A    E    E`,

  nc: `[Intro]
N.C.
[Verse]
     Am             F
Lorem ipsum dolor sit amet
     C              G
consectetur adipiscing elit
N.C.         E7
sed do eiusmod tempor`,

  chordpro: `{title: Lorem}
{start_of_verse}
[C]Lorem ipsum [G]dolor sit [Am]amet [F]elit
[C]Sed do [G]eiusmod [F]tempor [C]magna
{end_of_verse}
{start_of_chorus}
[F]Ut enim [G]ad minim [C]veniam [Am]quis
[F]Nostrud [G]exercitation [C]ullamco
{end_of_chorus}`,

  unreadable: `[Verse]
C    G    Am   F
C    G    Xq7  F  Hm
C    F    G    C`,

  blues: `[Head]
A7   D7   A7   A7
D7   D7   A7   A7
E7   D7   A7   E7`,
}

/** The committed calibration charts (chords only), by file name. */
export function calibCharts(): Record<string, string> {
  const dir = join(import.meta.dirname, '..', '..', 'calib', 'charts')
  const out: Record<string, string> = {}
  // The public repository carries no calibration charts (song chord sheets stay private).
  if (!existsSync(dir)) return out
  for (const f of readdirSync(dir).sort()) if (f.endsWith('.txt')) out[`calib/${f}`] = readFileSync(join(dir, f), 'utf8')
  return out
}

/** Every chart above with a key the user chose, for the override paths: one per shape that matters. */
export const OVERRIDES: [string, { tonic: string; mode: string }][] = [
  ['modulating', { tonic: 'F', mode: 'lydian' }],
  ['relative', { tonic: 'C', mode: 'major' }],
  ['repeats', { tonic: 'E', mode: 'minor' }],
  ['borrowed', { tonic: 'C', mode: 'mixolydian' }],
]
