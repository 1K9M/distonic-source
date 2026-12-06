/**
 * The front page's songs as chords only (phase 82, block 6): the worked
 * example and three cards. Bundled, not fetched — opening one costs no
 * request and works offline — and chords and section names only, like
 * everything else in this repository (guardrails.test.ts).
 *
 * The worked example is the owner's song that the landing page used to
 * open through a pinned share link (D368); the share machinery is no
 * longer involved. The three cards are progressions everyone knows, so the
 * analysis has something to recognise.
 */

export interface Example {
  id: string
  title: string
  artist: string
  sheet: string
}

export const WORKED_EXAMPLE: Example = {
  id: 'you-and-me',
  title: 'You and Me',
  artist: '',
  sheet: `[Intro]
Gm      C
Gm      C

[Verse]
Gm              C       Gm      C
Gm              C       Gm      C

[Chorus]
Gm      C
Gm              C
Gm      C
Gm      Bb      C       Gm`,
}

export const EXAMPLES: Example[] = [
  {
    id: 'hotel-california',
    title: 'Hotel California',
    artist: 'Eagles',
    sheet: `[Verse]
Bm    F#    A    E
G     D     Em   F#
Bm

[Chorus]
G     D     F#   Bm
G     D     Em   F#
Bm`,
  },
  {
    id: 'creep',
    title: 'Creep',
    artist: 'Radiohead',
    sheet: `[Verse]
G    B    C    Cm
G    B    C    Cm
G

[Chorus]
G    B    C    Cm
G    B    C    Cm
G`,
  },
  {
    id: 'yesterday',
    title: 'Yesterday',
    artist: 'The Beatles',
    sheet: `[Verse]
F    Em7   A7   Dm   Dm/C
Bb   C7    F
C/E  Dm    G7   Bb   F

[Bridge]
Em7  A7    Dm   C    Bb
Gm6  C7    F`,
  },
]
