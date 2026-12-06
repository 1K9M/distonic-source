import { describe, expect, it } from 'vitest'
import { renderNumeral } from '../../../bench/adapters/numeral'

const render = (key: string, n: string) => renderNumeral(key, n).symbol

/**
 * Benchmark correctness depends entirely on this: a mis-rendered numeral makes
 * the analyser look wrong about a chord that was never in the song.
 */
describe('numeral rendering', () => {
  it('renders diatonic triads in a major key', () => {
    const cases: [string, string, string][] = [
      ['C', 'I', 'C'], ['C', 'ii', 'Dm'], ['C', 'iii', 'Em'], ['C', 'IV', 'F'],
      ['C', 'V', 'G'], ['C', 'vi', 'Am'], ['F', 'I', 'F'], ['F', 'IV', 'Bb'],
      ['F', 'V', 'C'], ['Bb', 'V', 'F'], ['Bb', 'IV', 'Eb'], ['E', 'IV', 'A'],
    ]
    for (const [key, n, want] of cases) expect(render(key, n), `${n} in ${key}`).toBe(want)
  })

  it('spells flats as flats — the whole reason this is not done by pitch class', () => {
    // In F, bVII is Eb. Rendered as D# the analyser reads a chord that is not
    // in the song and the benchmark measures the renderer's error instead.
    expect(render('F', 'bVII')).toBe('Eb')
    expect(render('C', 'bVII')).toBe('Bb')
    expect(render('C', 'bVI')).toBe('Ab')
    expect(render('C', 'bIII')).toBe('Eb')
    expect(render('C', 'bII')).toBe('Db')
    expect(render('A', 'bVII')).toBe('G')
    expect(render('E', 'bVI')).toBe('C')
    expect(render('Bb', 'bVII')).toBe('Ab')
  })

  it('renders sharps as sharps', () => {
    expect(render('C', '#iv')).toBe('F#m')
    expect(render('G', '#iv')).toBe('C#m')
  })

  it('carries quality from the case', () => {
    expect(render('C', 'i')).toBe('Cm')
    expect(render('C', 'iv')).toBe('Fm')
    expect(render('C', 'v')).toBe('Gm')
    expect(render('A', 'i')).toBe('Am')
  })

  it('makes a seventh on V dominant and elsewhere diatonic', () => {
    expect(render('C', 'V7')).toBe('G7')
    expect(render('C', 'ii7')).toBe('Dm7')
    expect(render('C', 'vi7')).toBe('Am7')
    expect(render('C', 'IV7')).toBe('Fmaj7')
    expect(render('F', 'V7')).toBe('C7')
  })

  it('honours an explicit d7 as dominant on any degree', () => {
    // IVd7 is the rock IV7, not a IVmaj7 — the corpus distinguishes them and
    // collapsing the two would erase the distinction being measured.
    expect(render('C', 'IVd7')).toBe('F7')
    expect(render('C', 'Id7')).toBe('C7')
    expect(render('A', 'IVd7')).toBe('D7')
  })

  it('renders figured-bass inversions as slash chords', () => {
    expect(render('C', 'I6')).toBe('C/E')
    expect(render('C', 'I64')).toBe('C/G')
    expect(render('C', 'V6')).toBe('G/B')
    expect(render('C', 'IV64')).toBe('F/C')
    expect(render('C', 'V42')).toBe('G7/F')
    expect(render('C', 'V65')).toBe('G7/B')
    expect(render('C', 'V43')).toBe('G7/D')
  })

  it('renders suspensions', () => {
    expect(render('C', 'Vs4')).toBe('Gsus4')
    expect(render('C', 'Vs2')).toBe('Gsus2')
    expect(render('C', 'Is4')).toBe('Csus4')
  })

  it('renders diminished and augmented', () => {
    expect(render('C', 'viio')).toBe('Bdim')
    expect(render('C', 'viio7')).toBe('Bdim7')
    expect(render('C', 'III+')).toBe('Eaug')
  })

  it('renders applied chords against their target, not the key', () => {
    // V/V in C is D, the dominant of G — not G, and not the V of C.
    expect(render('C', 'V/V')).toBe('D')
    expect(render('C', 'V7/V')).toBe('D7')
    expect(render('C', 'V/vi')).toBe('E')
    expect(render('F', 'V/vi')).toBe('A')
    expect(render('C', 'V/IV')).toBe('C')
    expect(render('C', 'viio7/vi')).toBe('G#dim7')
  })

  it('renders an applied chord that is also inverted', () => {
    // V42/IV appears 81 times in the corpus.
    expect(render('C', 'V42/IV')).toBe('C7/Bb')
  })

  it('renders R as a power chord — it has a root, which is what is scored', () => {
    // The corpus's own "no third heard". Dropping it discarded 10% of all
    // comparison pairs, and precisely the ambiguous ones.
    expect(renderNumeral('C', 'R').symbol).toBe('C5')
    expect(renderNumeral('Bb', 'R').symbol).toBe('Bb5')
  })

  it('handles half-diminished and extensions rather than gapping on them', () => {
    expect(renderNumeral('C', 'iih7').symbol).toBe('Dm7b5')
    expect(renderNumeral('C', 'V11').symbol).toBe('G7')
    expect(renderNumeral('C', 'IV9').symbol).toBe('Fmaj7')
  })

  it('reports what it genuinely cannot express rather than coercing it', () => {
    expect(renderNumeral('C', 'wat').gap).toBeTruthy()
    expect(renderNumeral('C', 'wat').symbol).toBeNull()
  })
})
