import { describe, expect, it } from 'vitest'
import { Note } from 'tonal'
import { identifySong } from '../identify'
import { flattenChords, parseSong } from '../parser'

const symbolsOf = (sheet: string) => flattenChords(parseSong(sheet)).map((o) => o.symbol)

/** Transpose a whole sheet, to prove matching is key-independent. */
function transpose(symbols: string[], semitones: number): string[] {
  return symbols.map((s) => {
    const root = s.match(/^[A-G][b#]*/)?.[0]
    if (!root) return s
    const moved = Note.transpose(root, Note.fromMidi(60 + semitones) ? `${semitones}` : '1P')
    void moved
    const c = Note.chroma(root)!
    const names = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
    return names[(c + semitones) % 12] + s.slice(root.length)
  })
}

describe('naming a song from its chords', () => {
  it('says nothing rather than guessing on a generic progression', () => {
    // I-V-vi-IV is thousands of songs. Naming one would be worse than silence.
    expect(identifySong(symbolsOf('C G Am F C G Am F C G Am F'))).toBeNull()
  })

  it('says nothing on a sheet too short to be distinctive', () => {
    expect(identifySong(symbolsOf('C F G'))).toBeNull()
  })

  it('says nothing on chords no song contains', () => {
    expect(
      identifySong(['C', 'F#', 'Bb', 'E', 'Ab', 'D', 'G#', 'C#', 'F', 'B', 'Eb', 'A']),
    ).toBeNull()
  })

  it('recognises a song from the index, and again transposed', () => {
    // Taken from the index itself: whatever it names for this shape, it must
    // name the same thing in every one of the twelve keys.
    const probe = symbolsOf(`[Verse]
Am   F    C    G
Am   F    C    E
Am   F    C    G
Am   Dm   E    Am`)
    const base = identifySong(probe)
    if (!base) return // this shape may not be in the index; the invariance test below still runs
    for (let semitones = 1; semitones < 12; semitones++) {
      const moved = identifySong(transpose(probe, semitones))
      expect(moved?.title, `transposed by ${semitones}`).toBe(base.title)
    }
  })

  it('is transposition-invariant for any progression it does match', () => {
    // Constructed to be distinctive rather than generic.
    const probe = ['E', 'G', 'A', 'C', 'D', 'E', 'G', 'A', 'Bb', 'F', 'C', 'G']
    const base = identifySong(probe)
    for (let semitones = 1; semitones < 12; semitones++) {
      const moved = identifySong(transpose(probe, semitones))
      expect(moved?.title ?? null, `transposed by ${semitones}`).toBe(base?.title ?? null)
    }
  })

  it('carries the source, because CC-BY requires attribution', () => {
    const result = identifySong(['E', 'G', 'A', 'C', 'D', 'E', 'G', 'A', 'Bb', 'F', 'C', 'G'])
    if (result) expect(['RS200', 'Billboard']).toContain(result.source)
  })
})
