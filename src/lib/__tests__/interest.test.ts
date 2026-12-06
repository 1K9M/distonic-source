import { describe, expect, it } from 'vitest'
import { en } from '../compose/en.phrases'
import { fr } from '../compose/fr.phrases'
import { ja } from '../compose/ja.phrases'
import { analyseSong } from '../analysis'
import { findMoments } from '../interest'
import { centreForSection, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'
import { markPivots } from '../pivot'

function moments(sheet: string) {
  const occ = flattenChords(parseSong(sheet))
  const keys = detectKeys(occ)
  const chords = markPivots(analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex)))
  return { moments: findMoments(chords), chords }
}

describe('a plain song has nothing to say', () => {
  it('surfaces nothing from a I-IV-V-I loop', () => {
    const { moments: m } = moments(`[Verse]
C    F    G    C
C    F    G    C
C    F    G    C
C    F    G    C`)
    // Not "the three least boring chords" — genuinely empty.
    expect(m).toEqual([])
  })

  it('surfaces nothing from a plain minor loop', () => {
    const { moments: m } = moments(`[Verse]
Am   Dm   Em   Am
Am   Dm   Em   Am`)
    expect(m).toEqual([])
  })
})

describe('the interesting bars come first', () => {
  // Hand-labelled: the A7 (V/vi) and the Ab (bVI) are the two that matter;
  // everything else is I, IV, V, vi in C.
  const SHEET = `[Verse]
C    F    G    C
C    Am   F    G
C    F    A7   Dm
G    C    Ab   C`

  it('ranks the marked bars at the top', () => {
    const { moments: m, chords } = moments(SHEET)
    expect(m.length).toBeGreaterThan(0)
    const top = m.slice(0, 2).map((x) => chords[x.index].symbol)
    expect(top).toContain('A7')
    expect(top).toContain('Ab')
  })

  it('names why, specifically', () => {
    /*
      Asserted on the fact, not on the sentence. These used to match English
      substrings, which is how "secondary dominant of six minor" ended up
      inside a Japanese brief without any test noticing.
    */
    const { moments: m, chords } = moments(SHEET)
    const a7 = m.find((x) => chords[x.index].symbol === 'A7')!
    expect(a7.reason.kind).toBe('secondary-dominant')
    const ab = m.find((x) => chords[x.index].symbol === 'Ab')!
    expect(['modal-interchange', 'chromatic-mediant', 'outside-key']).toContain(ab.reason.kind)
  })

  it('says it in the chosen language, not in English', () => {
    const { moments: m, chords } = moments(SHEET)
    const a7 = m.find((x) => chords[x.index].symbol === 'A7')!
    expect(en.momentReason(a7.reason)).toBe('secondary dominant of two minor')
    expect(fr.momentReason(a7.reason)).toBe('dominante secondaire de ii')
    expect(ja.momentReason(a7.reason)).toBe('ii のセカンダリードミナント')
  })

  it('scales the count with song length rather than padding', () => {
    const short = moments(SHEET).moments
    const long = moments(`${SHEET}\n${SHEET}\n${SHEET}`).moments
    expect(long.length).toBeGreaterThanOrEqual(short.length)
    // And a long plain song still yields nothing.
    const plain = moments(
      Array.from({ length: 12 }, () => 'C    F    G    C').join('\n'),
    ).moments
    expect(plain).toEqual([])
  })
})

describe('rarity is measured, and conditioned on the mode', () => {
  it('rates rare degrees above common ones within a mode', async () => {
    const { NUMERAL_RARITY } = await import('../rarity')
    expect(NUMERAL_RARITY['ionian|bVI']).toBeGreaterThan(NUMERAL_RARITY['ionian|IV'])
    expect(NUMERAL_RARITY['ionian|I']).toBeLessThan(NUMERAL_RARITY['ionian|vi'])
  })

  it('knows bVII is exotic in major and ordinary in minor', async () => {
    const { NUMERAL_RARITY } = await import('../rarity')
    // 0.9% of chords in a major key, 12.3% in a minor one. A single global
    // frequency cannot express that, and rated every plain minor song as
    // full of interesting moments.
    expect(NUMERAL_RARITY['ionian|bVII']).toBeGreaterThan(NUMERAL_RARITY['aeolian|bVII'])
    expect(NUMERAL_RARITY['aeolian|iv']).toBeLessThan(NUMERAL_RARITY['ionian|iv'])
  })
})
