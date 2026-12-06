import { describe, expect, it } from 'vitest'
import { Note } from 'tonal'
import { QUIZ_KEYS } from '../learn/progression'
import { chipData, chordNotes, intervalsOf, keyTriads, liftedKey, numeralIn, qualityOf, voiceLeading } from '../learn/theory'

/*
  Appendix B of docs/learn-pages-redo.md: the key box, the chord cards
  and every What-changes table are computed, and in C they must match
  the hand values in the spec.
*/

const shift = (a: string, b: string) => ((Note.chroma(chordNotes(b)[0])! - Note.chroma(chordNotes(a)[0])!) % 12 + 12) % 12
const lead = (from: string, to: string) => voiceLeading(chordNotes(from), chordNotes(to)).moves.map((m) => `${m.from}→${m.to}${m.frets === 0 ? '=' : m.frets > 0 ? `+${m.frets}` : m.frets}`)

describe('the seven natural chords, from the scale', () => {
  it('C major and D major (the key-lift rows), and every quiz key spells', () => {
    expect(keyTriads('C').map((k) => `${k.symbol} ${k.numeral}`)).toEqual(['C I', 'Dm ii', 'Em iii', 'F IV', 'G V', 'Am vi', 'B° vii°'])
    expect(keyTriads('D').map((k) => `${k.symbol} ${k.numeral}`)).toEqual(['D I', 'Em ii', 'F#m iii', 'G IV', 'A V', 'Bm vi', 'C#° vii°'])
    for (const k of QUIZ_KEYS) expect(keyTriads(k)).toHaveLength(7)
    expect(liftedKey('C', 2)).toBe('D')
    expect(liftedKey('F', 2)).toBe('G')
  })
  it('knows which example chords are outside the key', () => {
    expect(numeralIn('Fm', 'C')).toBeNull()
    expect(numeralIn('Bb', 'C')).toBeNull()
    expect(numeralIn('D7', 'C')).toBeNull()
    expect(numeralIn('Dm7', 'C')).toBe('ii')
    expect(numeralIn('G7', 'C')).toBe('V')
    expect(numeralIn('Am', 'C')).toBe('vi')
  })
})

describe('chord cards (Appendix A, in C)', () => {
  const card = (symbol: string) => intervalsOf(chordNotes(symbol)).map((i) => `${i.note} ${i.name} ${i.frets}`)
  it('triads and sevenths', () => {
    expect(card('C')).toEqual(['C root 0', 'E major 3rd 4', 'G 5th 7'])
    expect(card('Am')).toEqual(['A root 0', 'C minor 3rd 3', 'E 5th 7'])
    expect(card('B°')).toEqual(['B root 0', 'D minor 3rd 3', 'F flat 5th 6'])
    expect(card('Dm7')).toEqual(['D root 0', 'F minor 3rd 3', 'A 5th 7', 'C minor 7th 10'])
    expect(card('G7')).toEqual(['G root 0', 'B major 3rd 4', 'D 5th 7', 'F minor 7th 10'])
    expect(card('Fm')).toEqual(['F root 0', 'Ab minor 3rd 3', 'C 5th 7'])
    expect(card('Bb')).toEqual(['Bb root 0', 'D major 3rd 4', 'F 5th 7'])
    expect(card('D7')).toEqual(['D root 0', 'F# major 3rd 4', 'A 5th 7', 'C minor 7th 10'])
    expect(qualityOf(chordNotes('Dm7'))).toBe('min7')
    expect(qualityOf(chordNotes('G7'))).toBe('dom7')
    expect(qualityOf(chordNotes('B°'))).toBe('dim')
  })
  it('a chip carries its numeral, quality and whether it is outside the key', () => {
    expect(chipData('iv', 'C')).toMatchObject({ symbol: 'Fm', quality: 'minor', outside: true, numeral: 'iv' })
    expect(chipData('bVII', 'C')).toMatchObject({ symbol: 'Bb', quality: 'major', outside: true })
    expect(chipData('II7', 'C', 'V/V')).toMatchObject({ symbol: 'D7', quality: 'dom7', outside: true, numeral: 'V/V' })
    expect(chipData('ii7', 'C')).toMatchObject({ symbol: 'Dm7', quality: 'min7', outside: false, numeral: 'ii' })
    expect(chipData('V', 'G')).toMatchObject({ symbol: 'D', numeral: 'V', outside: false })
  })
})

describe('What changes — every table in the spec, in C', () => {
  it('three-chords: G → C', () => expect(lead('G', 'C')).toEqual(['G→G=', 'B→C+1', 'D→C-2']))
  it('four-chord-loop: F → C, and Am is a minor chord', () => {
    expect(lead('F', 'C')).toEqual(['F→E-1', 'A→G-2', 'C→C='])
    expect(intervalsOf(chordNotes('Am'))[1].frets).toBe(3)
  })
  it('relative-minor: C → Am', () => expect(lead('C', 'Am')).toEqual(['C→C=', 'E→E=', 'G→A+2']))
  it('two-five-one: Dm7 adds D under F, G7 adds F on top, and the tritone closes into C', () => {
    expect(voiceLeading(chordNotes('F'), chordNotes('Dm7')).added).toEqual(['D'])
    expect(voiceLeading(chordNotes('G'), chordNotes('G7')).added).toEqual(['F'])
    const into = lead('G7', 'C')
    expect(into).toContain('B→C+1')
    expect(into).toContain('F→E-1')
    expect(into).toContain('G→G=')
  })
  it('amen-ending: G → C pushes, F → C relaxes', () => {
    expect(lead('G', 'C')).toEqual(['G→G=', 'B→C+1', 'D→C-2'])
    expect(lead('F', 'C')).toEqual(['F→E-1', 'A→G-2', 'C→C='])
  })
  it('deceptive-cadence: G → Am keeps two of the moves and sends the bass up 2', () => {
    expect(lead('G', 'Am')).toEqual(['G→A+2', 'B→C+1', 'D→C-2'])
  })
  it('borrowed-iv: F → Fm drops one note a fret, Fm → C melts', () => {
    expect(lead('F', 'Fm')).toEqual(['F→F=', 'A→Ab-1', 'C→C='])
    expect(lead('Fm', 'C')).toEqual(['F→E-1', 'Ab→G-1', 'C→C='])
  })
  it('flat-seven: G → Bb loses the leading note; Bb → F', () => {
    expect(lead('G', 'Bb')).toEqual(['G→F-2', 'B→Bb-1', 'D→D='])
    expect(lead('Bb', 'F')).toEqual(['Bb→A-1', 'D→C-2', 'F→F='])
  })
  it('flat-two: Bb → Db lowers the second; Db → Cm, every voice falls', () => {
    expect(lead('Bb', 'Db')).toEqual(['Bb→Ab-2', 'D→Db-1', 'F→F='])
    expect(lead('Db', 'Cm')).toEqual(['Db→C-1', 'F→Eb-2', 'Ab→G-1'])
    expect(lead('Bb', 'Cm')).toEqual(['Bb→C+2', 'D→Eb+1', 'F→Eb-2'])
  })
  it('secondary-dominant: Dm → D7 raises the 3rd and adds the 7th; D7 → G closes the tritone', () => {
    const l = voiceLeading(chordNotes('Dm'), chordNotes('D7'))
    expect(l.moves.map((m) => `${m.from}→${m.to}${m.frets}`)).toEqual(['D→D0', 'F→F#1', 'A→A0'])
    expect(l.added).toEqual(['C'])
    expect(lead('D7', 'G')).toEqual(['D→D=', 'F#→G+1', 'A→G-2', 'C→B-1'])
    expect(lead('D7', 'G').filter((m) => m.endsWith('+1'))).toEqual(['F#→G+1'])
  })
  it('key-lift: every chord up 2 frets; the join F → D', () => {
    const c = ['C', 'G', 'Am', 'F'], d = ['D', 'A', 'Bm', 'G']
    // A lift is a transposition, not a voice leading: every root moves the same two frets.
    c.forEach((x, i) => expect(shift(x, d[i])).toBe(2))
    expect(lead('F', 'D')).toEqual(['F→F#+1', 'A→A=', 'C→D+2'])
  })
  it('recomputes in every key without error', () => {
    for (const k of QUIZ_KEYS) for (const [a, b] of [['V', 'I'], ['IV', 'I'], ['V', 'vi'], ['IV', 'iv'], ['V', 'bVII'], ['ii', 'II7'], ['II7', 'V']]) {
      const l = voiceLeading(chipData(a, k)!.notes, chipData(b, k)!.notes)
      expect(l.moves.length).toBeGreaterThan(0)
      for (const m of l.moves) expect(Math.abs(m.frets)).toBeLessThanOrEqual(6)
    }
  })
})
