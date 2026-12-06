/**
 * Demo material: chord progressions only.
 *
 * No lyrics live in this repo — not in fixtures, not in samples, not anywhere.
 * These are generic harmonic shapes chosen to exercise the analysis, not
 * transcriptions of anything.
 */

export interface Sample {
  id: string
  title: string
  blurb: string
  sheet: string
}

export const SAMPLES: Sample[] = [
  {
    id: 'phrygian-riff',
    title: 'Phrygian riff',
    blurb: 'Power chords only — the detector has to find the mode without hearing a third.',
    sheet: `[Riff]
E5   F5   G5   F5
E5   F5   G5   E5

[Chorus]
C5   D5   E5   E5
C5   Bb5  A5   E5`,
  },
  {
    id: 'secondary-dominants',
    title: 'Secondary dominants',
    blurb: 'A functional major key with two chords tonicised on the way through.',
    sheet: `[Verse]
F    Bb   C    F
Dm   A7   Dm   G7
Bb   C    F    F

[Chorus]
Bb   F    C    Dm
Bb   C7   F    F`,
  },
  {
    id: 'modal-interchange',
    title: 'Modal interchange',
    blurb: 'Major key raided for bVII, bVI and iv — the everyday rock borrowings.',
    sheet: `[Verse]
C    G    Am   F
C    Bb   F    C

[Chorus]
Ab   Eb   Bb   F
C    Fm   C    C`,
  },
  {
    id: 'dorian-vamp',
    title: 'Dorian vamp',
    blurb: 'The major IV against a minor i — Dorian and nothing else.',
    sheet: `[Vamp]
Am7  D9   Am7  D9
Am7  G    Am7  D9

[Bridge]
Em7  Am7  D9   Am7`,
  },
  {
    id: 'modulation',
    title: 'Key changes',
    blurb:
      'Two modulations: one turns on a pivot chord, the other has nothing in common and just lands.',
    sheet: `[Verse]
C    Am   F    G
C    Am   F    C

[Bridge]
G    Em   C    D
G    Em   C    G

[Last chorus]
Eb   Cm   Ab   Bb
Eb   Cm   Ab   Eb`,
  },
  {
    id: 'chordpro',
    title: 'Chords in brackets',
    blurb: 'Chords written inline among the words, rather than on a line above them.',
    sheet: `{title: ChordPro Demo}
{start_of_verse}
[Em]lorem ipsum [C]dolor sit [G]amet conse[D]ctetur
[Em]adipiscing [C]elit sed [Am]do eiusmod [B7]tempor
{end_of_verse}
{start_of_chorus}
[C]ut labore [D]et dolore [Em]magna aliqua
[C]ut enim ad [B7]minim ve[Em]niam
{end_of_chorus}`,
  },
]
