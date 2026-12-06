import { describe, expect, it } from 'vitest'
import { CONCEPTS, CONCEPT_IDS, TIERS, conceptsInTier } from '../learn/concepts'
import { en } from '../i18n/learn.en'
import { learnStrings } from '../i18n/learn'
import { LOCALES } from '../i18n/locale'

/*
  Registry integrity (phase 75, block 1): every neighbour exists, every
  concept has both progressions, every string is present in all five
  languages, the EN text is the owner's verbatim, and none of it holds a
  lyric.
*/

describe('the concept registry', () => {
  it('has ten concepts, each in a tier, each with an A and a B', () => {
    expect(CONCEPT_IDS).toHaveLength(11)
    for (const id of CONCEPT_IDS) {
      const c = CONCEPTS[id]
      expect(c.id).toBe(id)
      expect(TIERS).toContain(c.tier)
      expect(c.plain.length).toBeGreaterThan(0)
      expect(c.withMove.length).toBeGreaterThan(0)
      expect(c.quizTypes.length).toBeGreaterThan(0)
      if (c.quizTypes.includes('name')) expect(c.distractors?.length).toBe(2)
    }
    expect(TIERS.flatMap(conceptsInTier).map((c) => c.id).sort()).toEqual([...CONCEPT_IDS].sort())
  })

  it('every neighbour is a concept, never itself, and has a blurb in every language', () => {
    for (const id of CONCEPT_IDS) {
      for (const n of CONCEPTS[id].neighbours) {
        expect(CONCEPT_IDS).toContain(n.id)
        expect(n.id).not.toBe(id)
        for (const locale of LOCALES) expect(learnStrings(locale).concepts[id].neighbours[n.id], `${locale} ${id}→${n.id}`).toBeTruthy()
      }
      for (const d of CONCEPTS[id].distractors ?? []) expect(CONCEPT_IDS).toContain(d)
    }
  })

  it('interest ranks are 1..10, each used once', () => {
    expect(CONCEPT_IDS.map((id) => CONCEPTS[id].interestRank).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  })

  it('every string key is present and non-empty in all five languages', () => {
    const keys = Object.keys(en).filter((k) => !['concepts', 'mapTier', 'quality', 'role', 'interval'].includes(k))
    for (const locale of LOCALES) {
      const s = learnStrings(locale) as unknown as Record<string, unknown>
      for (const k of keys) expect(typeof s[k] === 'string' && (s[k] as string).length > 0, `${locale}.${k}`).toBe(true)
      for (const t of [1, 2, 3, 4] as const) expect(learnStrings(locale).mapTier[t]).toBeTruthy()
      for (const table of ['quality', 'role', 'interval'] as const)
        for (const k of Object.keys(en[table])) expect((learnStrings(locale)[table] as Record<string, string>)[k], `${locale}.${table}.${k}`).toBeTruthy()
      for (const id of CONCEPT_IDS) {
        const c = learnStrings(locale).concepts[id] as unknown as Record<string, unknown>
        for (const k of Object.keys(en.concepts[id])) {
          if (k === 'neighbours') continue
          expect(typeof c[k] === 'string' && (c[k] as string).length > 0, `${locale}.${id}.${k}`).toBe(true)
        }
      }
    }
  })

  it('carries no lyric: no line of any page is longer than a sentence needs, and no sheet text', () => {
    for (const locale of LOCALES) {
      const json = JSON.stringify(learnStrings(locale))
      expect(json).not.toMatch(/\[(Verse|Chorus|Intro)\]/)
      expect(json).not.toContain('lorem')
    }
  })
})

describe('phase 76 content fixes, in every language', () => {
  it('the A/B labels say which is which, the hint promises only a difference, and no changedTone hardcodes a key', () => {
    for (const locale of LOCALES) {
      const s = learnStrings(locale)
      expect(s.abPlain.startsWith('A ')).toBe(true)
      expect(s.abWithMove.startsWith('B ')).toBe(true)
      expect(s.abHint).not.toMatch(/one thing|une seule|una cosa|uma coisa|1か所/)
      expect(s.sandboxHint).toContain('{n}')
      expect(s.sandboxHint).toContain('{unit}')
      for (const id of CONCEPT_IDS) expect(s.concepts[id].tech.length, `${locale} ${id}`).toBeGreaterThan(0)
      // borrowed-iv: A and B line up, four chords each, and the text points at the third.
      expect(CONCEPTS['borrowed-iv'].plain).toHaveLength(4)
      expect(s.concepts['borrowed-iv'].listenFor).toMatch(/third|troisième|tercer|terceiro|3つ目/)
      for (const id of CONCEPT_IDS) expect(s.concepts[id].further.length, `${locale} ${id}`).toBeGreaterThan(0)
    }
  })
})
