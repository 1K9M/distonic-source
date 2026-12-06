import { describe, expect, it } from 'vitest'
import { DEFAULT_WINDOW, voiceSection } from '../voicer'

const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const name = (m: number) => `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`
const midis = (symbols: string[]) => voiceSection(symbols).map((v) => v!.notes.map((n) => n.midi))

describe('the voicer', () => {
  it('C G/B Am Fm in C: basses C4 B3 A3 F3, and Fm holds Ab3, not Ab4', () => {
    const v = voiceSection(['C', 'G/B', 'Am', 'Fm'])
    expect(v.map((x) => name(x!.notes[0].midi))).toEqual(['C4', 'B3', 'A3', 'F3'])
    const fm = v[3]!.notes.map((n) => name(n.midi))
    expect(fm).toContain('Ab3')
    expect(fm).not.toContain('Ab4')
  })

  it('triads give three notes, sevenths four, extensions above the 7th are left out; no doubling', () => {
    const [c, g7, cmaj9, cOverD] = voiceSection(['C', 'G7', 'Cmaj9', 'C/D'])
    expect(c!.notes).toHaveLength(3)
    expect(g7!.notes).toHaveLength(4)
    expect(cmaj9!.notes).toHaveLength(4)
    expect(cOverD!.notes).toHaveLength(4) // D in the bass, C E G above
    for (const v of [c, g7, cmaj9, cOverD]) expect(new Set(v!.notes.map((n) => n.midi % 12)).size).toBe(v!.notes.length)
  })

  it('never leaves the window and never crosses voices', () => {
    const sheet = ['C', 'Am7', 'F/A', 'G7/B', 'Bbmaj7', 'Ebm', 'B7', 'E/G#', 'F#m7b5', 'Dsus4', 'A7sus4', 'Gb', 'Db/F', 'G#dim7']
    for (const v of voiceSection(sheet)) {
      const ms = v!.notes.map((n) => n.midi)
      expect(Math.min(...ms)).toBeGreaterThanOrEqual(DEFAULT_WINDOW.lo)
      expect(Math.max(...ms)).toBeLessThanOrEqual(DEFAULT_WINDOW.hi)
      expect([...ms].sort((a, b) => a - b)).toEqual(ms)
      expect(v!.notes[0].voice).toBe('bass')
      expect(v!.notes[ms.length - 1].voice).toBe('top')
    }
  })

  it('is deterministic', () => {
    const s = ['Em7', 'A7', 'Dm', 'G7', 'Cmaj7', 'Fmaj7/A']
    expect(midis(s)).toEqual(midis(s))
  })

  it('falls back to the triad for a symbol it cannot spell, and marks it', () => {
    const [odd] = voiceSection(['C7b9#11b13'])
    expect(odd!.fallback).toBe(true)
    expect(odd!.notes.map((n) => n.midi % 12).sort((a, b) => a - b)).toEqual([0, 4, 7])
    expect(voiceSection(['C'])[0]!.fallback).toBe(false)
    expect(voiceSection(['N.C.'])[0]).toBeNull()
  })
})
