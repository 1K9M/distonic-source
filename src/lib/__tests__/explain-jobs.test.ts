import { beforeEach, describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { explain } from '../explain'
import { setLocale } from '../i18n/useLocale'
import { flattenChords, parseSong } from '../parser'
import type { TonalCentre } from '../types'
import { tonicOverlap } from '../why'

/** The role sentence has to be true of the chord it is about (2026-10-01). */
const line = (sheet: string, at: number, centre: TonalCentre, level: 1 | 2 = 2) => {
  const chords = analyseSong(flattenChords(parseSong(`[Verse]\n${sheet}`)), centre)
  return { text: explain(chords[at], { next: chords[at + 1], prev: chords[at - 1] }, level).points.join(' '), chord: chords[at] }
}
const B_MINOR: TonalCentre = { tonic: 'B', mode: 'aeolian' }
const C: TonalCentre = { tonic: 'C', mode: 'ionian' }

beforeEach(() => setLocale('en'))

describe('function sentences', () => {
  it('only the I is "the chord the key is measured from"; iii, vi, bIII and bVI are stand-ins', () => {
    expect(line('C F G C', 0, C).text).toContain('the chord the key is measured from')
    expect(line('C Am F G', 1, C).text).toContain('a stand-in for home')
    expect(line('Bm G D A', 1, B_MINOR).text).toContain('a stand-in for home')
    expect(line('Bm G D A', 2, B_MINOR).text).not.toContain('measured from')
  })

  it('the strongest pull belongs to a chord with the leading tone; bVII and a minor v lead back gently', () => {
    expect(line('C F G C', 2, C).text).toContain('the strongest pull back to the tonic')
    expect(line('C Bdim C', 1, C).text).toContain('the strongest pull back to the tonic')
    expect(line('Bm G D A', 3, B_MINOR).text).toContain('gentler than a V with the leading tone')
    expect(line('Bm Em F#m Bm', 2, B_MINOR).text).toContain('gentler than a V with the leading tone')
    expect(line('Bm Em F# Bm', 2, B_MINOR).text).not.toContain('gentler')
  })

  it('a beginner reads the same distinction', () => {
    expect(line('Bm G D A', 3, B_MINOR, 1).text).toContain('leading tone')
    expect(line('C Am F G', 1, C, 1).text).toContain('stand in for home')
  })
})

describe('inside the tonic', () => {
  it('a chord with a third is the tonic extended only within its seventh', () => {
    expect(tonicOverlap(line('Bm D', 1, B_MINOR).chord, B_MINOR).insideTonic?.symbol).toBe('Bm7')
    expect(tonicOverlap(line('Bm A', 1, B_MINOR).chord, B_MINOR).insideTonic).toBeNull() // was "inside Bm11"
    expect(tonicOverlap(line('Bm G', 1, B_MINOR).chord, B_MINOR).insideTonic).toBeNull() // was "inside Bm13"
  })
})
