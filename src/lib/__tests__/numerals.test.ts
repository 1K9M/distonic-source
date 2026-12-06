import { describe, expect, it } from 'vitest'
import { spokenNumeral } from '../numerals'

describe('numerals said aloud', () => {
  it('reads accidentals as flat and sharp, not as symbols', () => {
    expect(spokenNumeral('bVII')).toBe('flat seven')
    expect(spokenNumeral('bIII')).toBe('flat three')
    expect(spokenNumeral('#IV')).toBe('sharp four')
  })

  it('carries quality from the case, the way it is written', () => {
    expect(spokenNumeral('I')).toBe('one')
    expect(spokenNumeral('vi')).toBe('six minor')
    expect(spokenNumeral('iv')).toBe('four minor')
    expect(spokenNumeral('bvii')).toBe('flat seven minor')
  })

  it('reads secondary functions as "of"', () => {
    expect(spokenNumeral('V/vi')).toBe('five of six minor')
    expect(spokenNumeral('V/V')).toBe('five of five')
    expect(spokenNumeral('subV/I')).toBe('sub-five of one')
  })

  it('names the odd qualities', () => {
    expect(spokenNumeral('vii°')).toBe('seven diminished')
    expect(spokenNumeral('iiø7')).toBe('two half-diminished')
    expect(spokenNumeral('III+')).toBe('three augmented')
  })

  it('mentions a seventh without reciting every extension', () => {
    expect(spokenNumeral('V7')).toBe('five seven')
    expect(spokenNumeral('Imaj7')).toBe('one major seven')
    expect(spokenNumeral('V13')).toBe('five seven')
  })

  it('drops a slash bass, which is noise when spoken', () => {
    expect(spokenNumeral('vi/C')).toBe('six minor')
  })

  it('passes through anything it cannot parse', () => {
    expect(spokenNumeral('?')).toBe('?')
    expect(spokenNumeral('')).toBe('')
  })
})
