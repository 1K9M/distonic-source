import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { explain } from '../explain'
import { flattenChords, parseSong } from '../parser'
import type { TonalCentre } from '../types'

/**
 * Phase 86, Block 3: the wording rules the owner's books asked for.
 * Wording only — no key or numeral changes here (BENCH is byte-identical).
 */
const read = (sheet: string, centre: TonalCentre) =>
  analyseSong(flattenChords(parseSong(`[Verse]\n${sheet}`)), centre)
const C: TonalCentre = { tonic: 'C', mode: 'ionian' }
const say = (sheet: string, at: number, level: 1 | 2 | 3, centre = C) => {
  const chords = read(sheet, centre)
  return explain(chords[at], { next: chords[at + 1], prev: chords[at - 1] }, level).points.join(' ')
}

describe('rule 1 — "tonicises" only when the target arrives', () => {
  it('A7 going to Dm tonicises ii, as before', () => {
    const chords = read('C A7 Dm G C', C)
    expect(chords[1].romanNumeral).toBe('V/ii')
    expect(chords[1].landing).toEqual({ resolves: true, target: 'D', next: 'Dm' })
    expect(say('C A7 Dm G C', 1, 3)).toMatch(/Tonicises ii/)
  })

  it('A7 going to F keeps its numeral but is called dominant colour', () => {
    const chords = read('C A7 F G C', C)
    expect(chords[1].romanNumeral).toBe('V/ii')
    expect(chords[1].landing?.resolves).toBe(false)
    expect(say('C A7 F G C', 1, 1)).toContain('A7 is shaped like a lead-in to D, but it goes to F instead')
    expect(say('C A7 F G C', 1, 2)).toMatch(/\*\*Dominant colour\*\*/)
    expect(say('C A7 F G C', 1, 3)).not.toMatch(/Tonicises/)
  })

  it('a held or re-voiced chord is the same chord: A7 A D still lands', () => {
    expect(read('C A7 A Dm C', C)[1].landing?.resolves).toBe(true)
  })

  it('ending on the secondary dominant is not a landing', () => {
    expect(read('C F A7', C)[2].landing).toEqual({ resolves: false, target: 'D', next: null })
    expect(say('C F A7', 2, 1)).toContain('the song stops on it')
  })
})

describe('rule 4 — bIII, bVI, bVII in a major key are rock chords first', () => {
  it('Bb in C: native first, borrowing second', () => {
    const chords = read('C Bb F C', C)
    expect(chords[1].relationship).toBe('modal-interchange') // the enum is unchanged
    const points = explain(chords[1], { next: chords[2], prev: chords[0] }, 2).points
    expect(points[0]).toMatch(/native rock chord.*also described as \*\*borrowed\*\*/)
  })

  it('Fm in C is still plain modal interchange', () => {
    expect(say('C Fm C G', 1, 2)).not.toMatch(/native rock chord/)
  })
})

describe('known gaps', () => {
  // Yesterday (in F): Em7 → A7 → Dm is ii–V–i of the relative minor. The books
  // read Em7 as ii/vi; the engine has no applied-ii and says something else.
  it.fails('Yesterday: Em7 before A7 → Dm reads ii/vi', () => {
    const chords = read('F Em7 A7 Dm Bb C7 F', { tonic: 'F', mode: 'ionian' })
    expect(chords[1].romanNumeral).toBe('ii/vi')
  })
})
