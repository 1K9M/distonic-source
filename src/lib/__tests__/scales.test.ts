import { describe, expect, it } from 'vitest'
import { scaleName, scaleNotes } from '../scales'

describe('chord-scale display names round-trip to notes', () => {
  it('translates guitarist spellings tonal does not know', () => {
    expect(scaleNotes('A Mixolydian b13')).toEqual(['A', 'B', 'C#', 'D', 'E', 'F', 'G'])
    expect(scaleNotes('Db Lydian Dominant')).toEqual(['Db', 'Eb', 'F', 'G', 'Ab', 'Bb', 'Cb'])
    expect(scaleNotes('D Harmonic Minor')).toEqual(['D', 'E', 'F', 'G', 'A', 'Bb', 'C#'])
  })

  it('handles the plain modes and pentatonics', () => {
    expect(scaleNotes('E Phrygian')).toEqual(['E', 'F', 'G', 'A', 'B', 'C', 'D'])
    expect(scaleNotes('E Minor Pentatonic')).toEqual(['E', 'G', 'A', 'B', 'D'])
    expect(scaleNotes('E Blues (minor)')).toEqual(['E', 'G', 'A', 'Bb', 'B', 'D'])
  })

  it('returns nothing for a name it cannot resolve', () => {
    expect(scaleNotes('not a scale')).toEqual([])
    expect(scaleNotes('C Klingon')).toEqual([])
  })

  it('builds display names the resolver accepts', () => {
    const n = scaleName('Bb', 'mixolydian b13')
    expect(n).toBe('Bb Mixolydian b13')
    expect(scaleNotes(n).length).toBe(7)
  })
})
