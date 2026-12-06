import { describe, expect, it } from 'vitest'
import { lookup } from '../glossary'
import { analyseSong } from '../analysis'
import { LEVELS, explain, type Level } from '../explain'
import { detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'

const SHEET = `[Verse]
F    Bb   C    F
Dm   A7   Dm   Bb
F    C    F    F`

function chordAt(symbol: string) {
  const occ = flattenChords(parseSong(SHEET))
  const keys = detectKeys(occ)
  const chords = analyseSong(occ, (o) => keys.sections[o.sectionIndex]?.centre ?? keys.home)
  const i = chords.findIndex((c) => c.symbol === symbol)
  return { chord: chords[i], next: chords[i + 1], prev: chords[i - 1] }
}

describe('the explanation gradient', () => {
  it('says something at every level for a secondary dominant', () => {
    const { chord, next, prev } = chordAt('A7')
    for (const level of LEVELS) {
      const e = explain(chord, { next, prev }, level)
      expect(e.headline.length, `level ${level}`).toBeGreaterThan(0)
      expect(e.points.length, `level ${level}`).toBeGreaterThan(0)
    }
  })

  it('uses no theory vocabulary at Beginner', () => {
    const { chord, next } = chordAt('A7')
    const text = JSON.stringify(explain(chord, { next }, 1)).toLowerCase()
    for (const jargon of ['dominant', 'tonic', 'diatonic', 'cadence', 'mixolydian', 'numeral'])
      expect(text, jargon).not.toContain(jargon)
  })

  it('introduces and defines the terms at Intermediate', () => {
    const { chord, next } = chordAt('A7')
    const text = JSON.stringify(explain(chord, { next }, 2))
    expect(text).toContain('secondary dominant')
    /*
      "scale degree" is no longer spelled out here. The sentence explaining how
      Roman numerals work was identical on every chord that had a degree, so it
      moved to the glossary, where the term explains itself on hover the first
      time a reader meets it rather than every time.
    */
    expect(lookup('scale degree')).not.toBeNull()
  })

  it('spends less on an ordinary chord as the level rises, not more', () => {
    // The gradient is about what earns a mention, not word count.
    const { chord, next, prev } = chordAt('Bb')
    const len = (l: Level) =>
      JSON.stringify(explain(chord, { next, prev }, l)).length
    expect(len(1)).toBeGreaterThan(len(3))
    expect(len(2)).toBeGreaterThan(len(3))
  })

  it('spends more on an interesting chord as the level rises', () => {
    const { chord, next, prev } = chordAt('A7')
    const advanced = explain(chord, { next, prev }, 3)
    expect(advanced.points.join(' ')).toContain('subV')
    expect(advanced.points.join(' ')).toContain('Tonicises')
  })

  it('traces the resolution of the note outside the key', () => {
    const { chord, next, prev } = chordAt('A7')
    const text = explain(chord, { next, prev }, 3).points.join(' ')
    // A7 -> Dm: the C# rises a semitone into D.
    expect(text).toMatch(/C#.*(rises|falls).*semitone/)
  })

  it('never claims a quality it did not hear', () => {
    const occ = flattenChords(parseSong('[Riff]\nE5   F5   G5   E5'))
    const keys = detectKeys(occ)
    const chords = analyseSong(occ, () => keys.home)
    const text = JSON.stringify(explain(chords[0], {}, 1))
    expect(text).toContain('neither happy nor sad')
  })
})

describe('degree names describe chords, not just roots', () => {
  it('does not call a secondary dominant by its root degree', () => {
    const occ = flattenChords(parseSong(SHEET))
    const keys = detectKeys(occ)
    const chords = analyseSong(occ, () => keys.home)
    const i = chords.findIndex((c) => c.symbol === 'A7')
    const e = explain(chords[i], { next: chords[i + 1] }, 2)

    // A's root is F's 3rd degree, but A7 is not "the mediant", and V/vi does
    // not mean "the third scale degree".
    expect(e.headline).not.toContain('mediant')
    expect(e.headline).toContain('secondary dominant')
    expect(JSON.stringify(e)).not.toMatch(/That is what the numeral V\/vi means/)
  })

  it('still names the degree for a chord that really is of the key', () => {
    const occ = flattenChords(parseSong(SHEET))
    const keys = detectKeys(occ)
    const chords = analyseSong(occ, () => keys.home)
    const bb = chords.find((c) => c.symbol === 'Bb')!
    expect(explain(bb, {}, 2).headline).toContain('subdominant')
  })
})
