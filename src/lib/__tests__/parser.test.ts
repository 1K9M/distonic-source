import { describe, expect, it } from 'vitest'
import { flattenChords, isChordLine, isChordSymbol, parseSong } from '../parser'

// Fixture text is deliberately nonsense — no real lyrics live in this repo.
const UG_SHEET = `[Verse 1]
Am        F         C          G
the quick brown fox jumps over it
Am        F         C
lorem ipsum dolor sit amet

[Chorus]
F5   G5   A5   F5
| Dm | Bb | C  | Am |

[Bridge]
Dm/C      A7        Dm
sphinx of black quartz judge my vow`

const CHORDPRO_SHEET = `{title: Nonsense Test}
{start_of_verse}
[Em]lorem [C]ipsum dolor [G]sit [D]amet
{end_of_verse}
{start_of_chorus}
[Am]consectetur [F]adipiscing
{end_of_chorus}`

describe('chord symbol recognition', () => {
  it('accepts the shapes rock actually writes', () => {
    for (const s of ['E5', 'Dm/C', 'A7', 'Csus4', 'F#m7b5', 'Bbmaj7', 'G#dim', 'C6/9', 'A7#9'])
      expect(isChordSymbol(s), s).toBe(true)
  })

  it('rejects English words that start with a note letter', () => {
    for (const s of ['Bad', 'Cage', 'Dance', 'Fade', 'And', 'Are', 'Do', 'Ah', 'Face', 'Dead'])
      expect(isChordSymbol(s), s).toBe(false)
  })

  it('reads bar lines as structure, not chords', () => {
    expect(isChordLine('| Dm | Bb | C  | Am |')).toBe(true)
    expect(isChordLine('the quick brown fox jumps over it')).toBe(false)
  })
})

describe('Ultimate Guitar format', () => {
  const song = parseSong(UG_SHEET)

  it('finds every section header', () => {
    expect(song.sections.map((s) => s.name)).toEqual(['Verse 1', 'Chorus', 'Bridge'])
  })

  it('pairs each chord line with the lyric line beneath it', () => {
    const first = song.sections[0].lines[0]
    expect(first.lyric).toBe('the quick brown fox jumps over it')
    expect(first.chords.map((c) => c.symbol)).toEqual(['Am', 'F', 'C', 'G'])
  })

  it('keeps chord character offsets aligned to the columns they were typed in', () => {
    const first = song.sections[0].lines[0]
    expect(first.chords.map((c) => c.charIndex)).toEqual([0, 10, 20, 31])
    // Those offsets must land on word boundaries in the lyric.
    for (const c of first.chords)
      expect(first.lyric[c.charIndex - 1] ?? ' ').toBe(' ')
  })

  it('keeps a chord-only line with no lyric under it', () => {
    const chorus = song.sections[1]
    expect(chorus.lines[0].lyric).toBe('')
    expect(chorus.lines[0].chords.map((c) => c.symbol)).toEqual(['F5', 'G5', 'A5', 'F5'])
    expect(chorus.lines[1].chords.map((c) => c.symbol)).toEqual(['Dm', 'Bb', 'C', 'Am'])
  })

  it('reads slash chords and sevenths in the bridge', () => {
    expect(song.sections[2].lines[0].chords.map((c) => c.symbol)).toEqual(['Dm/C', 'A7', 'Dm'])
  })

  it('parses without warnings', () => {
    expect(song.warnings).toEqual([])
  })
})

describe('ChordPro format', () => {
  const song = parseSong(CHORDPRO_SHEET)

  it('reads the title directive', () => {
    expect(song.title).toBe('Nonsense Test')
  })

  it('names sections from start_of_* directives', () => {
    expect(song.sections.map((s) => s.name)).toEqual(['Verse', 'Chorus'])
  })

  it('strips brackets out of the lyric and records the offsets left behind', () => {
    const line = song.sections[0].lines[0]
    expect(line.lyric).toBe('lorem ipsum dolor sit amet')
    expect(line.chords).toEqual([
      { symbol: 'Em', charIndex: 0 },
      { symbol: 'C', charIndex: 6 },
      { symbol: 'G', charIndex: 18 },
      { symbol: 'D', charIndex: 22 },
    ])
  })
})

describe('flattening', () => {
  const flat = flattenChords(parseSong(UG_SHEET))

  it('walks the song in playing order', () => {
    expect(flat).toHaveLength(18)
    expect(flat[0].symbol).toBe('Am')
    expect(flat.at(-1)!.symbol).toBe('Dm')
  })

  it('marks the structural positions the key detector leans on', () => {
    expect(flat[0].isSongStart).toBe(true)
    expect(flat[0].isSectionStart).toBe(true)
    expect(flat.at(-1)!.isSongEnd).toBe(true)
    const sectionStarts = flat.filter((c) => c.isSectionStart).map((c) => c.symbol)
    expect(sectionStarts).toEqual(['Am', 'F5', 'Dm/C'])
  })

  it('carries the lyric fragment each chord sits over', () => {
    expect(flat[0].lyricFragment).toBe('the quick')
    expect(flat[1].lyricFragment).toBe('brown fox')
  })
})

describe('failure handling', () => {
  it('reports empty input rather than throwing', () => {
    const song = parseSong('   \n\n')
    expect(song.sections).toEqual([])
    expect(song.warnings.length).toBeGreaterThan(0)
  })

  it('keeps prose as lyric lines with no chords', () => {
    const song = parseSong('nothing here looks like harmony at all')
    expect(flattenChords(song)).toEqual([])
  })
})

describe('lyric fragments', () => {
  const frags = (sheet: string) => flattenChords(parseSong(sheet)).map((o) => o.lyricFragment)

  it('never cuts a word in half', () => {
    // Chord columns land on syllables, which is routinely mid-word.
    const line = 'Lorem ipsum dolor sit amet consectetur adipiscing elit sed'
    const sheet = `[Verse]
C              Am             F              G
${line}`
    // Every word survives whole, in order, split across the fragments.
    expect(frags(sheet).join(' ').split(/\s+/)).toEqual(line.split(' '))
    expect(frags(sheet)[0]).toBe('Lorem ipsum')
  })

  it('gives a chord the whole word it lands inside', () => {
    // C sits on the 6th letter of "consectetur". Without snapping the split
    // would read "Lorem ipsum conse" / "ctetur".
    const sheet = `[Verse]
Am               C
Lorem ipsum consectetur`
    expect(frags(sheet)).toEqual(['Lorem ipsum', 'consectetur'])
  })

  it('leaves a chord that lands on a space where it is', () => {
    const sheet = `[Verse]
Am          C
Lorem ipsum dolor sit`
    expect(frags(sheet)).toEqual(['Lorem ipsum', 'dolor sit'])
  })

  it('keeps behaving when there is no lyric at all', () => {
    expect(frags('[Verse]\nC   Am   F   G')).toEqual(['', '', '', ''])
  })
})

describe('no word is dropped', () => {
  const frags = (sheet: string) => flattenChords(parseSong(sheet)).map((o) => o.lyricFragment)

  it('keeps the words before the first chord of a line', () => {
    // A chord rarely lands on the first word; there is usually a pickup.
    const sheet = `[Verse]
          Am             F
Lorem ipsum dolor sit amet consectetur`
    expect(frags(sheet)[0]).toBe('Lorem ipsum dolor sit')
  })

  it('keeps a lyric line that has no chords above it', () => {
    const sheet = `[Verse]
Am             F
Lorem ipsum dolor sit amet
adipiscing elit sed do eiusmod`
    // Cut by the previous line's columns rather than piled onto one chord, so
    // each word sits under the chord it is sung against.
    const shown = frags(sheet).join(' ').split(/\s+/)
    for (const w of ['adipiscing', 'elit', 'sed', 'do', 'eiusmod']) expect(shown).toContain(w)
    expect(frags(sheet)[0]).toContain('adipiscing')
    expect(frags(sheet)[1]).toContain('eiusmod')
  })

  it('keeps the words either side of a no-chord marker', () => {
    const sheet = `[Verse]
Am        N.C.       F
Lorem ipsum dolor sit amet consectetur`
    const all = frags(sheet).join(' ').split(/\s+/)
    expect(all).toContain('dolor')
    expect(all).toContain('sit')
  })

  it('reproduces every word of the sheet exactly once', () => {
    const sheet = `[Verse]
          Am             F
Lorem ipsum dolor sit amet consectetur
adipiscing elit sed do eiusmod tempor
       C              G
Incididunt ut labore et dolore magna`
    const shown = frags(sheet).join(' ').split(/\s+/).filter(Boolean).sort()
    const expected = sheet
      .split('\n')
      .filter((l) => !/^\[/.test(l) && !isChordLine(l) && l.trim())
      .join(' ')
      .split(/\s+/)
      .filter(Boolean)
      .sort()
    expect(shown).toEqual(expected)
  })
})

describe('chords squeezed onto a lyric line', () => {
  /*
    Reported from a real Space Oddity sheet, twice. A line like
    `G#  lorem ipsum dolor` reads as a lyric, because one token in five is a
    chord — so the chord was lost twice over: never emitted, and printed inside
    the words of the chord before it.

    The first fix took a leading chord only, only one of them, and refused
    single-character symbols so "A day in the life" was not decapitated. That
    left five shapes broken, including every one of C D E F G. The signal is
    the gap, not the position or the length: two or more spaces on both sides
    is how a sheet puts a chord over its words, and is not how prose is spaced.

    Fixtures are placeholder text. No song lyrics live in this module, and the
    first version of this test broke that rule.
  */
  const chords = (sheet: string) =>
    flattenChords(parseSong(sheet)).map((o) => `${o.symbol}:${(o.lyricFragment ?? '').trim()}`)

  it('rescues a leading chord and keeps it out of the words', () => {
    expect(
      chords(`[Bridge]\nBb        Am        G        F\nlorem ipsum dolor sit amet consectetur\nG#  adipiscing elit sed do`),
    ).toEqual(['Bb:lorem', 'Am:ipsum dolor', 'G:sit amet', 'F:consectetur', 'G#:adipiscing elit sed do'])
  })

  it('handles the line standing alone', () => {
    expect(chords('[V]\nFm   lorem ipsum dolor')).toEqual(['Fm:lorem ipsum dolor'])
  })

  it('takes a single-letter chord, which the first fix refused', () => {
    // C D E F G are the commonest chords there are; the length guard dropped
    // all of them and left the letter sitting in the sentence.
    expect(chords('[V]\nC     lorem ipsum dolor')).toEqual(['C:lorem ipsum dolor'])
  })

  it('takes a chord at the end of the line', () => {
    const line = parseSong('[V]\nlorem ipsum dolor     Em').sections[0].lines[0]
    expect(line.chords).toEqual([{ symbol: 'Em', charIndex: 22 }])
    expect(line.lyric).toBe('lorem ipsum dolor')
  })

  it('takes a chord in the middle, and leaves the words either side', () => {
    const song = parseSong('[V]\nlorem ipsum     Am     dolor sit')
    expect(song.sections[0].lines[0].chords).toEqual([{ symbol: 'Am', charIndex: 16 }])
    expect(song.sections[0].lines[0].lyric).toBe('lorem ipsum            dolor sit')
  })

  it('takes more than one', () => {
    expect(chords('[V]\nFmaj7        Em        lorem ipsum dolor')).toEqual([
      'Fmaj7:', 'Em:lorem ipsum dolor',
    ])
  })

  it('blanks the chord in place rather than closing the gap', () => {
    // lyricFragment finds the words under a chord by counting characters, so
    // cutting the token out would slide every word left of where it is sung.
    const line = parseSong('[V]\nlorem ipsum     Am/G     dolor sit').sections[0].lines[0]
    expect(line.lyric.indexOf('dolor')).toBe('lorem ipsum     Am/G     '.length)
  })

  it('does not decapitate a line that opens on a chord letter', () => {
    // "A day in the life" — `A` is a valid chord symbol and this is a lyric.
    expect(chords('[V]\nC   G   Am  F\nA lorem ipsum dolor sit amet')[0]).toBe('C:A')
  })

  it('needs the two-space gap a sheet actually uses', () => {
    // One space means prose, not a chord over its words.
    expect(chords('[V]\nC   G\nAm lorem ipsum dolor sit')[0]).toBe('C:Am')
  })

  it('will not take a symbol carrying punctuation', () => {
    // `Am,` is a word in a sentence. `Am` is a chord.
    // The chord line above pairs with this lyric, so both live on one line:
    // what matters is that `Am,` stayed in the words and was not emitted.
    const line = parseSong('[V]\nC   G\nlorem ipsum     Am,     dolor sit').sections[0].lines[0]
    expect(line.chords.map((c) => c.symbol)).toEqual(['C', 'G'])
    expect(line.lyric).toBe('lorem ipsum     Am,     dolor sit')
  })
})
