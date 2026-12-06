import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { detectKeys, centreForSection } from '../key'
import { flattenChords, parseSong } from '../parser'
import { canonical, canonicalise, corpusInfo, countMoves, findMoves } from '../moves'

/** The app's own pipeline, so the query is what the UI would actually send. */
function numeralsOf(sheet: string): (string | null)[] {
  const occ = flattenChords(parseSong(sheet))
  const keys = detectKeys(occ)
  const chords = analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex))
  return canonicalise(chords.map((c) => c.romanNumeral))
}

const ask = (sheet: string, start: number, length: number) =>
  findMoves({ context: numeralsOf(sheet), start, length })

describe('canonical numerals', () => {
  it('drops voicing and keeps function', () => {
    expect(canonical('I64')).toBe('I')
    expect(canonical('V7')).toBe('V')
    expect(canonical('Vs4')).toBe('V')
    expect(canonical('ii7')).toBe('ii')
    expect(canonical('IVd7')).toBe('IV')
    expect(canonical('bVII6')).toBe('bVII')
  })

  it('keeps what an applied chord is aimed at', () => {
    expect(canonical('V/vi')).toBe('V/vi')
    expect(canonical('V42/IV')).toBe('V/IV')
    // A slash BASS is not a target and says nothing about function.
    expect(canonical('I/G')).toBe('I')
  })

  it('keeps quality that changes the chord rather than its voicing', () => {
    expect(canonical('vii°')).toBe('vii°')
    expect(canonical('iiø7')).toBe('iiø')
    expect(canonical('V+')).toBe('V+')
  })

  it('refuses to place what has no function', () => {
    expect(canonical('R')).toBeNull()
    expect(canonical('?')).toBeNull()
    expect(canonical('.')).toBeNull()
    expect(canonical('')).toBeNull()
  })
})

describe('the corpus', () => {
  it('ships analyses, with the attribution both licences require', () => {
    const info = corpusInfo()
    expect(info.songs).toBeGreaterThan(500)
    expect(info.sources.join(' ')).toMatch(/CC-BY-4\.0/)
    expect(info.sources.join(' ')).toMatch(/CC0/)
  })
})

describe('finding a move across songs', () => {
  it('is transposition invariant across all twelve keys', () => {
    const results = TWELVE.map((sheet) => ask(sheet, 0, 4).map((m) => m.song.title).sort())
    const first = results[0]
    expect(first.length).toBeGreaterThan(0)
    for (const r of results) expect(r).toEqual(first)
  })

  it('returns nothing rather than something weak when there is no match', () => {
    // Chromatic mediants stacked four deep: not a rock progression.
    const nonsense = ['bIII', '#IV', 'bII', '#V']
    expect(findMoves({ context: nonsense, start: 0, length: 4 })).toEqual([])
  })

  it('refuses a single chord, which is a label and not a progression', () => {
    expect(findMoves({ context: ['I', 'V', 'vi', 'IV'], start: 0, length: 1 })).toEqual([])
  })

  it('refuses a query it cannot place', () => {
    expect(findMoves({ context: ['I', null, 'vi'], start: 0, length: 3 })).toEqual([])
  })

  it('ranks a longer shared phrase above a bare two-chord hit', () => {
    const context = ['I', 'V', 'vi', 'IV', 'I', 'V']
    const matches = findMoves({ context, start: 1, length: 2 })
    expect(matches.length).toBeGreaterThan(1)
    // The head of the list agrees with us further than the tail does.
    expect(matches[0].score).toBeGreaterThanOrEqual(matches[matches.length - 1].score)
    expect(matches[0].score).toBeGreaterThan(2)
  })

  it('carries context and a citable source on every match', () => {
    const [m] = findMoves({ context: ['ii', 'V', 'I'], start: 0, length: 3 })
    expect(m).toBeDefined()
    expect(m.song.source).toMatch(/CC/)
    expect(m.song.numerals.slice(m.at, m.at + 3)).toEqual(['ii', 'V', 'I'])
    expect(m.occurrences).toBeGreaterThan(0)
  })

  it('counts without ranking', () => {
    const q = { context: ['I', 'V', 'vi', 'IV'], start: 0, length: 4 }
    expect(countMoves(q)).toBeGreaterThanOrEqual(findMoves(q, 20).length)
  })
})

/** I-V-vi-IV in all twelve keys, as sheets the parser will read. */
const TWELVE = [
  ['C', 'G', 'Am', 'F'],
  ['Db', 'Ab', 'Bbm', 'Gb'],
  ['D', 'A', 'Bm', 'G'],
  ['Eb', 'Bb', 'Cm', 'Ab'],
  ['E', 'B', 'C#m', 'A'],
  ['F', 'C', 'Dm', 'Bb'],
  ['F#', 'C#', 'D#m', 'B'],
  ['G', 'D', 'Em', 'C'],
  ['Ab', 'Eb', 'Fm', 'Db'],
  ['A', 'E', 'F#m', 'D'],
  ['Bb', 'F', 'Gm', 'Eb'],
  ['B', 'F#', 'G#m', 'E'],
].map((c) => `[Verse]\n${c.join('   ')}   ${c.join('   ')}`)
