import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { explain, type Level } from '../explain'
import { flattenChords, parseSong } from '../parser'
import { degreeIn, substitution, suspension, tonicOverlap } from '../why'
import type { ModeName } from '../types'

const AEOLIAN = { tonic: 'A', mode: 'aeolian' as ModeName }

/** Analyse a bare progression against a fixed centre. */
function chordsOf(line: string, centre = AEOLIAN) {
  const occ = flattenChords(parseSong(`[Verse]\n${line}`))
  return analyseSong(occ, () => centre)
}

describe('scale degrees are spelled, not calculated', () => {
  it('names the flat seventh a flat seventh, not a sharp sixth', () => {
    expect(degreeIn('G', AEOLIAN)).toBe('b7')
    expect(degreeIn('C', AEOLIAN)).toBe('b3')
    expect(degreeIn('D', AEOLIAN)).toBe('4')
    expect(degreeIn('A', AEOLIAN)).toBe('1')
  })
})

describe('suspensions', () => {
  it('finds the note standing in for the third', () => {
    const [c] = chordsOf('Dsus4')
    const s = suspension(c, AEOLIAN)!
    expect(s.kind).toBe('sus4')
    expect(s.suspended.note).toBe('G')
    expect(s.suspended.chordRole).toBe('4th')
    // The key would have put a minor third here, so that is what is withheld.
    expect(s.displaces).toEqual({ note: 'F', quality: 'minor' })
  })

  it('handles sus2 as well', () => {
    const [c] = chordsOf('Dsus2')
    expect(suspension(c, AEOLIAN)!.kind).toBe('sus2')
  })

  it('is not a suspension when a third is present', () => {
    expect(suspension(chordsOf('Dm')[0], AEOLIAN)).toBeNull()
    expect(suspension(chordsOf('D')[0], AEOLIAN)).toBeNull()
  })

  it('is not a suspension when nothing stands in for the third', () => {
    // A power chord has no third and no substitute for it — a different thing.
    expect(suspension(chordsOf('D5')[0], AEOLIAN)).toBeNull()
  })

  it('knows whether it lands or just moves on', () => {
    const held = chordsOf('Dsus4   Am')
    expect(suspension(held[0], AEOLIAN, held[1])!.resolution).toBe('moves on')

    const landed = chordsOf('Dsus4   Dm')
    expect(suspension(landed[0], AEOLIAN, landed[1])!.resolution).toBe('resolves')
  })
})

describe('what the key predicted', () => {
  it('names the diatonic chord and the exact swap', () => {
    const sub = substitution(chordsOf('Dsus4')[0], AEOLIAN)!
    expect(sub.expected).toBe('Dm')
    expect(sub.expectedNumeral).toBe('iv')
    expect(sub.removed.map((r) => r.note)).toEqual(['F'])
    expect(sub.removed[0].chordRole).toBe('minor 3rd')
    expect(sub.added.map((r) => r.note)).toEqual(['G'])
    expect(sub.added[0].degree).toBe('b7')
  })

  it('reports that a substitute can still be entirely in the key', () => {
    expect(substitution(chordsOf('Dsus4')[0], AEOLIAN)!.allInKey).toBe(true)
    // A major IV in aeolian brings in a note the key does not have.
    const major = substitution(chordsOf('D')[0], AEOLIAN)!
    expect(major.allInKey).toBe(false)
    expect(major.added[0].note).toBe('F#')
  })

  it('says nothing when the chord IS the diatonic one', () => {
    expect(substitution(chordsOf('Dm')[0], AEOLIAN)).toBeNull()
  })

  it('says nothing when the root is not a degree of the key', () => {
    expect(substitution(chordsOf('Eb')[0], AEOLIAN)).toBeNull()
  })
})

describe('still inside the tonic', () => {
  it('spots a chord whose notes are all in the extended tonic', () => {
    const o = tonicOverlap(chordsOf('Dsus4')[0], AEOLIAN)
    expect(o.insideTonic?.symbol).toBe('Am11')
  })

  it('does not report the tonic triad as a discovery about itself', () => {
    expect(tonicOverlap(chordsOf('Am')[0], AEOLIAN).insideTonic).toBeNull()
  })

  it('does not claim it for a chord carrying a foreign note', () => {
    expect(tonicOverlap(chordsOf('D')[0], AEOLIAN).insideTonic).toBeNull()
  })
})

describe('the explanation a player actually reads', () => {
  const say = (level: Level) => {
    const c = chordsOf('Dsus4   A7sus4')
    return explain(c[0], { next: c[1] }, level).points.join(' \n ')
  }

  it('answers "why not the Dm the key predicts" at every level', () => {
    for (const level of [1, 2, 3] as Level[]) {
      expect(say(level), `level ${level}`).toMatch(/Dm/)
    }
    // Beginner names the notes and not the interval — that is the whole point
    // of the level, so asserting "3rd" there would be asserting the bug.
    expect(say(1)).not.toMatch(/3rd/)
    expect(say(2)).toMatch(/3rd/)
    expect(say(3)).toMatch(/3rd/)
  })

  it('says the suspension never lands, at every level', () => {
    for (const level of [1, 2, 3] as Level[]) {
      expect(say(level).toLowerCase(), `level ${level}`).toMatch(/colour, not|never lands|unresolved|never resolves/)
    }
  })

  it('gets more compressed as the level rises, not more verbose', () => {
    expect(say(1).length).toBeGreaterThan(say(3).length)
    expect(say(2).length).toBeGreaterThan(say(3).length)
  })

  it('no longer calls a suspension a power chord', () => {
    for (const level of [1, 2, 3] as Level[]) {
      expect(say(level).toLowerCase(), `level ${level}`).not.toMatch(/power chord/)
    }
  })

  it('reaches the same structural answer in every key', () => {
    // The sus4 built on the fourth degree of each aeolian centre. Different
    // letters, identical analysis — the reasoning is about degrees, not notes.
    const cases: [string, string][] = [
      ['A', 'Dsus4'],
      ['C', 'Fsus4'],
      ['Eb', 'Absus4'],
      ['F#', 'Bsus4'],
      ['Bb', 'Ebsus4'],
    ]
    for (const [tonic, symbol] of cases) {
      const centre = { tonic, mode: 'aeolian' as ModeName }
      const [c] = chordsOf(symbol, centre)
      const sub = substitution(c, centre)!
      const sus = suspension(c, centre)!
      expect(sub.removed[0].chordRole, symbol).toBe('minor 3rd')
      expect(sub.added[0].chordRole, symbol).toBe('4th')
      expect(sub.added[0].degree, symbol).toBe('b7')
      expect(sub.allInKey, symbol).toBe(true)
      expect(sus.kind, symbol).toBe('sus4')
      expect(tonicOverlap(c, centre).insideTonic?.name, symbol).toBe('eleventh')
    }
  })
})
