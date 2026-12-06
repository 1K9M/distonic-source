import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { factsFor, pick, type Fact } from '../facts'
import { flattenChords, parseSong } from '../parser'
import type { ModeName } from '../types'

const AEOLIAN = { tonic: 'A', mode: 'aeolian' as ModeName }
const chordsOf = (line: string, centre = AEOLIAN) =>
  analyseSong(flattenChords(parseSong(`[Verse]\n${line}`)), () => centre)

const kinds = (f: Fact[]) => f.map((x) => x.kind)

describe('what the analyser reports, before anything is said about it', () => {
  it('always reports the role, the quality, the tones and the scales', () => {
    const [c] = chordsOf('Am')
    const k = kinds(factsFor(c))
    for (const required of ['role', 'quality', 'chordTones', 'chordScales'])
      expect(k, required).toContain(required)
  })

  it('reports a suspension and whether it lands', () => {
    const c = chordsOf('Dsus4   Am')
    const f = pick(factsFor(c[0], { next: c[1] }), 'suspension')
    expect(f?.suspension.kind).toBe('sus4')
    expect(f?.suspension.resolution).toBe('moves on')
  })

  it('reports the substitution against what the key predicted', () => {
    const [c] = chordsOf('Dsus4')
    const f = pick(factsFor(c), 'substitution')
    expect(f?.substitution.expected).toBe('Dm')
    expect(f?.substitution.allInKey).toBe(true)
  })

  it('reports which way along bright-to-dark a borrowed chord sits', () => {
    const [c] = chordsOf('E7')
    const f = pick(factsFor(c), 'brightness')
    expect(f?.brightness.direction).toBe('brighter')
    expect(f?.brightness.steps).toBeGreaterThan(0)
  })

  it('reports what moved from the chord before', () => {
    const c = chordsOf('Am   F')
    const f = pick(factsFor(c[1], { prev: c[0] }), 'voiceLeading')
    expect(f?.from).toBe('Am')
    expect(f?.leading.common).toContain('A')
    expect(f?.leading.smooth).toBe(true)
  })

  it('says nothing about the tonic having moved away from home', () => {
    // The observation is that the bass moved while the harmony did not. On a
    // chord rooted at home the bass has not moved.
    expect(pick(factsFor(chordsOf('Am')[0]), 'insideTonic')).toBeUndefined()
    expect(pick(factsFor(chordsOf('A5')[0]), 'insideTonic')).toBeUndefined()
  })

  it('never hides that a quality was inferred rather than heard', () => {
    const [power] = chordsOf('E5')
    expect(pick(factsFor(power), 'quality')?.certain).toBe(false)
    const [triad] = chordsOf('Am')
    expect(pick(factsFor(triad), 'quality')?.certain).toBe(true)
  })

  it('only reports a resolution when the note actually steps somewhere', () => {
    // E7's G# rises a semitone into A.
    const moving = chordsOf('E7   Am')
    expect(pick(factsFor(moving[0], { next: moving[1] }), 'resolution')?.note).toBe('G#')
    // With nothing following it, there is no pull to report.
    expect(pick(factsFor(moving[0]), 'resolution')).toBeUndefined()
  })

  it('reports facts, not sentences', () => {
    const c = chordsOf('E7   Am')
    for (const f of factsFor(c[0], { next: c[1], prev: c[0] }))
      for (const v of Object.values(f))
        expect(typeof v === 'string' ? v.length : 0, JSON.stringify(f)).toBeLessThan(40)
  })
})
