import { describe, expect, it } from 'vitest'
import { flattenChords, parseSong } from '../parser'

/** Real chord sheets are messier than the happy path. Nonsense text throughout. */

describe('sheets as people actually paste them', () => {
  const messy = `Capo 2nd fret

Intro:
N.C.    E5   G5   A5

Verse 1:
Am7           Dsus4        Fmaj7      G/B
lorem ipsum dolor sit amet consectetur adipisc

Pre-Chorus
| Dm  | Bb  | F   | C   |  x2

CHORUS
C6/9      A7#9       F#m7b5    Bbmaj7
sphinx of black quartz judge my vow again`

  const song = parseSong(messy)

  it('reads colon-terminated and bare section headers alike', () => {
    expect(song.sections.map((s) => s.name)).toEqual([
      'Intro',
      'Verse 1',
      'Pre-Chorus',
      'CHORUS',
    ])
  })

  it('keeps N.C. in the parse but out of the analysis', () => {
    const intro = song.sections[0].lines[0]
    expect(intro.chords.map((c) => c.symbol)).toEqual(['N.C.', 'E5', 'G5', 'A5'])
    // It is the absence of a chord, so it gets no block and no vote.
    expect(flattenChords(song).filter((c) => c.symbol === 'N.C.')).toHaveLength(0)
  })

  it('drops a chordless preamble instead of making it a phantom section', () => {
    expect(song.sections.every((s) => s.name !== 'Song')).toBe(true)
  })

  it('survives extended and altered symbols', () => {
    const chorus = song.sections[3].lines[0]
    expect(chorus.chords.map((c) => c.symbol)).toEqual(['C6/9', 'A7#9', 'F#m7b5', 'Bbmaj7'])
  })

  it('strips bar lines and repeat counts from a chords-only line', () => {
    const pre = song.sections[2].lines[0]
    expect(pre.chords.map((c) => c.symbol)).toEqual(['Dm', 'Bb', 'F', 'C'])
    expect(pre.lyric).toBe('')
  })

  it('treats a capo instruction as text, not harmony', () => {
    expect(flattenChords(song).some((c) => c.symbol === 'Capo')).toBe(false)
  })

  it('handles CRLF line endings', () => {
    const crlf = parseSong('[Verse]\r\nAm   F\r\nlorem ipsum dolor\r\n')
    expect(crlf.sections[0].lines[0].chords.map((c) => c.symbol)).toEqual(['Am', 'F'])
    expect(crlf.sections[0].lines[0].lyric).toBe('lorem ipsum dolor')
  })

  it('does not swallow a lyric line that happens to start with a chord word', () => {
    const s = parseSong('[Verse]\nAm       C\nA day goes by and by')
    expect(s.sections[0].lines[0].lyric).toBe('A day goes by and by')
  })
})

describe('degenerate input', () => {
  it('handles a single chord', () => {
    expect(flattenChords(parseSong('C'))).toHaveLength(1)
  })

  it('handles a sheet that is nothing but section headers', () => {
    const s = parseSong('[Verse]\n[Chorus]\n[Bridge]')
    expect(flattenChords(s)).toEqual([])
    expect(s.sections).toEqual([])
  })

  it('does not choke on very long garbage tokens', () => {
    expect(() => parseSong('C'.repeat(5000))).not.toThrow()
  })
})
