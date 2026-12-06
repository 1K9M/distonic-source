import { describe, expect, it } from 'vitest'
import { CONCEPTS, CONCEPT_IDS } from '../learn/concepts'
import { keyScale, spell, spellLift, symbols, toneNotes } from '../learn/progression'

describe('degrees become chords in a key', () => {
  it('spells the source document\'s examples in C and in G', () => {
    expect(symbols(['I', 'IV', 'V', 'I'], 'C')).toEqual(['C', 'F', 'G', 'C'])
    expect(symbols(['I', 'IV', 'V', 'I'], 'G')).toEqual(['G', 'C', 'D', 'G'])
    expect(symbols(['I', 'V', 'vi', 'IV'], 'G')).toEqual(['G', 'D', 'Em', 'C'])
    expect(symbols(['vi', 'IV', 'V', 'vi'], 'C')).toEqual(['Am', 'F', 'G', 'Am'])
    expect(symbols(['ii7', 'V7', 'I'], 'C')).toEqual(['Dm7', 'G7', 'C'])
    expect(symbols(['ii7', 'V7', 'I'], 'G')).toEqual(['Am7', 'D7', 'G'])
    expect(symbols(['I', 'IV', 'iv', 'I'], 'G')).toEqual(['G', 'C', 'Cm', 'G'])
    expect(symbols(['I', 'bVII', 'IV', 'I'], 'C')).toEqual(['C', 'Bb', 'F', 'C'])
    expect(symbols(['I', 'bVII', 'IV', 'I'], 'G')).toEqual(['G', 'F', 'C', 'G'])
    expect(symbols(['I', 'vi', 'II7', 'V'], 'C')).toEqual(['C', 'Am', 'D7', 'G'])
    expect(symbols(['I', 'IV', 'V', 'vi'], 'G')).toEqual(['G', 'C', 'D', 'Em'])
  })

  it('a key lift spells the second half a step up', () => {
    const s = spellLift(CONCEPTS['key-lift'].withMove, 'C', 2).map((x) => x?.symbol ?? '|')
    expect(s).toEqual(['C', 'G', 'Am', 'F', '|', 'D', 'A', 'Bm', 'G'])
  })

  it('keeps the key\'s own spelling: F major has a Bb, G major an F#', () => {
    expect(keyScale('F')).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E'])
    expect(keyScale('G')).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F#'])
    expect(toneNotes(['b6'], 'C')).toEqual(['Ab'])
    expect(toneNotes(['#4'], 'G')).toEqual(['C#'])
    expect(toneNotes(['7'], 'G')).toEqual(['F#'])
  })

  it('every concept\'s A and B spell without error in every quiz key, with pitches to play', () => {
    for (const id of CONCEPT_IDS) {
      const c = CONCEPTS[id]
      for (const key of ['C', 'G', 'D', 'A', 'E', 'F']) {
        for (const s of [...spell(c.plain, key), ...spell(c.withMove, key)]) if (s) expect(s.pitches.length).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

describe('display-only accidentals (phase 76, 3e)', async () => {
  const { pretty } = await import('../learn/pretty')
  it('turns b and # into ♭ and ♯ without touching letters that are not accidentals', () => {
    expect(pretty('Bb')).toBe('B♭')
    expect(pretty('F#m7')).toBe('F♯m7')
    expect(pretty('Ab/C')).toBe('A♭/C')
    expect(pretty('Cb5')).toBe('C♭5')
    expect(pretty('Bbm7b5')).toBe('B♭m7b5')
    expect(pretty('C')).toBe('C')
  })
})
