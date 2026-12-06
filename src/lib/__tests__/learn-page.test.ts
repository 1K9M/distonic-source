import { describe, expect, it } from 'vitest'
import { CONCEPTS, CONCEPT_IDS } from '../learn/concepts'
import { pageData } from '../learn/page'
import { QUIZ_KEYS } from '../learn/progression'

/* Appendix B, page level: used chips, outside chords, tables and boards from one source, in every key. */

const sym = (xs: ({ symbol: string } | null)[]) => xs.map((x) => x?.symbol ?? '|')

describe('page data in C', () => {
  it('three-chords: I IV V used, none outside, the table compares the third chord into C', () => {
    const p = pageData(CONCEPTS['three-chords'], 'C')
    expect(sym(p.A)).toEqual(['C', 'F', 'C', 'C'])
    expect(sym(p.B)).toEqual(['C', 'F', 'G', 'C'])
    expect([...p.used].sort()).toEqual(['I', 'IV', 'V'])
    expect(p.outside).toEqual([])
    expect(p.changes).toHaveLength(1)
    expect(p.changes[0].b.symbol).toBe('G')
    expect(p.changes[0].intoB!.leading.moves.map((m) => `${m.from}→${m.to}:${m.frets}`)).toEqual(['G→G:0', 'B→C:1', 'D→C:-2'])
    expect(p.boards.A[0].from.symbol + '→' + p.boards.A[0].to.symbol).toBe('C→C')
    expect(p.boards.B[0].from.symbol + '→' + p.boards.B[0].to.symbol).toBe('G→C')
    expect(p.A[0]!.role).toBe('home')
    expect(p.B[2]!.role).toBe('doorstep')
    expect(p.B[2]!.quality).toBe('major')
  })
  it('the outside chords are exactly the example chords not among the seven', () => {
    expect(pageData(CONCEPTS['borrowed-iv'], 'C').outside.map((c) => c.symbol)).toEqual(['Fm'])
    expect(pageData(CONCEPTS['flat-seven'], 'C').outside.map((c) => c.symbol)).toEqual(['Bb'])
    const sd = pageData(CONCEPTS['secondary-dominant'], 'C')
    expect(sd.outside.map((c) => `${c.symbol} ${c.numeral} ${c.quality}`)).toEqual(['D7 V/V dom7'])
    expect(pageData(CONCEPTS['two-five-one'], 'C').outside).toEqual([])
    expect(sym(pageData(CONCEPTS['two-five-one'], 'C').B)).toEqual(['Dm7', 'G7', 'C'])
    expect(pageData(CONCEPTS['two-five-one'], 'C').B[0]!.numeral).toBe('ii')
  })
  it('relative-minor names the relative; key-lift has a second row and the shared chords', () => {
    expect(pageData(CONCEPTS['relative-minor'], 'C').relative).toBe('A')
    expect(pageData(CONCEPTS['relative-minor'], 'G').relative).toBe('E')
    const kl = pageData(CONCEPTS['key-lift'], 'C')
    expect(kl.lifted!.key).toBe('D')
    expect(kl.lifted!.triads.map((t) => t.symbol)).toEqual(['D', 'Em', 'F#m', 'G', 'A', 'Bm', 'C#°'])
    expect(kl.lifted!.shared).toEqual(['Em', 'G'])
    expect(sym(kl.B)).toEqual(['C', 'G', 'Am', 'F', '|', 'D', 'A', 'Bm', 'G'])
    expect(sym(kl.A)).toEqual(['C', 'G', 'Am', 'F', '|', 'C', 'G', 'Am', 'F'])
    expect(kl.B[5]!.numeral).toBe('I')
    expect(kl.B[8]!.numeral).toBe('IV')
    expect(kl.outside).toEqual([])
    expect(kl.boards.B[0].from.symbol + '→' + kl.boards.B[0].to.symbol).toBe('F→D')
  })
  it('the boards follow the spec on the borrowed, flat-seven and secondary pages', () => {
    const b = (id: keyof typeof CONCEPTS, v: 'A' | 'B') => pageData(CONCEPTS[id], 'C').boards[v].map((p) => `${p.from.symbol}→${p.to.symbol}`)
    expect(b('borrowed-iv', 'B')).toEqual(['F→Fm', 'Fm→C'])
    expect(b('flat-seven', 'B')).toEqual(['G→Bb', 'Bb→F'])
    expect(b('secondary-dominant', 'B')).toEqual(['Dm→D7', 'D7→G'])
    expect(b('four-chord-loop', 'B')).toEqual(['F→C'])
    expect(b('relative-minor', 'A')).toEqual(['C→Am'])
    expect(b('two-five-one', 'B')).toEqual(['Dm7→G7', 'G7→C'])
  })
  it('every page computes in every key', () => {
    for (const id of CONCEPT_IDS) for (const k of QUIZ_KEYS) {
      const p = pageData(CONCEPTS[id], k)
      expect(p.triads).toHaveLength(7)
      expect(p.boards.A.length + p.boards.B.length).toBeGreaterThan(0)
      for (const c of [...p.A, ...p.B]) if (c) expect(c.notes.length).toBeGreaterThanOrEqual(3)
    }
  })
})
