import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { centreForSection, detectKeys, type SongKeys } from '../key'
import { flattenChords, parseSong } from '../parser'
import {
  displayedReading,
  existingAlt,
  findReadings,
  READING_TUNING,
  ruleR1,
  ruleR2,
  ruleR3,
  type R1Reading,
  type R2Reading,
  type R3Reading,
  type Reading,
} from '../readings'
import { READING_WORDS, readingLine } from '../readings.words'
import { songFacts } from '../summary'
import type { TonalCentre } from '../types'
import { LOCALES } from '../i18n/locale'

/*
  Hand-built progressions only: chords and section headers, no words. Each
  rule has a positive and at least one negative control that differs from it
  in exactly the thing the rule reads.
*/

const ALL = { r1: true, r2: true, r3: true }

function song(sheet: string, home?: TonalCentre) {
  const parsed = parseSong(sheet)
  const occ = flattenChords(parsed)
  let keys = detectKeys(occ)
  // Forcing home the way App.tsx applies a manual override.
  if (home)
    keys = { ...keys, home, sections: keys.sections.map((s) => (s.isModulation ? s : { ...s, centre: home })) }
  const chords = analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex))
  return { chords, keys, names: parsed.sections.map((s) => s.name) }
}

const bars = (...lines: string[]) => lines.join('\n')

// R1: the song opens on G and D closes both verses; home comes back G Ionian
// and D is the rival. (Until phase 88 this opened D C G G — a loop the
// corpora annotate in D, which the engine also reads once its confidence is
// the whole song's, D479.)
const R1_POS = bars('[Verse]', 'G   C   D   C', 'G   C   D   D', '[Chorus]', 'C   D   G   G', 'C   D   G   G', '[Verse]', 'G   C   D   C', 'G   C   D   D')
// A plain C major song: no tonic a fourth or fifth away opens or closes two sections.
const R1_NEG = bars('[Verse]', 'C   Am  F   G', 'C   Am  Dm  C', '[Chorus]', 'F   G   Em  Am', 'Dm  G   C   C')

// R2a: E minor, A major (C#) and C major (C natural) in both sections.
const R2A = bars('[Verse]', 'Em  A   Em  C', 'Em  A   Em  C', '[Chorus]', 'Em  C   A   Em', 'Em  C   A   Em')
// Same tonic, but each sixth lives in one section only.
const R2A_ONE_SECTION = bars('[Verse]', 'Em  A   Em  A', 'Em  A   Em  A', '[Chorus]', 'Em  C   D   Em', 'Em  C   D   Em')
// The C held across two bars is one attack, not two.
const R2A_HELD = bars('[Verse]', 'Em  A   Em  A', 'Em  C   C   Em', '[Chorus]', 'Em  A   Em  A', 'Em  D   Em  Em')
// The C natural a tint beside a steady C sharp: colours, not a second mode.
const R2A_TINT = bars('[Verse]', 'Em  A   Em  A', 'Em  A   Em  A', 'Em  C   Em  Em', '[Chorus]', 'Em  A   Em  A', 'Em  A   Em  A', 'Em  C   Em  Em')

// R2b: G major, F major attacked more often than D major, both in two sections.
const R2B = bars('[Verse]', 'G   F   C   F', 'G   F   D   G', '[Chorus]', 'G   F   C   F', 'G   F   D   G')
// F a passing colour beside a working D: the engine's borrowing stands.
const R2B_BORROWED = bars('[Verse]', 'G   D   C   D', 'G   F   D   G', '[Chorus]', 'G   D   C   D', 'G   F   D   G')

// R2c: F Lydian home, G major moving to C in two sections.
const R2C = bars('[Verse]', 'F   G   C   F', 'F   G   F   F', '[Chorus]', 'F   G   C   F', 'F   Dm  F   F')
// One passing V/V: G to C in one section only.
const R2C_ONE = bars('[Verse]', 'F   G   C   F', 'F   G   F   F', '[Chorus]', 'F   G   F   F', 'F   Dm  F   F')

// R3: opens A minor for two sections, closes on sixteen bars of C.
const R3_POS = bars('[Verse]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am', '[Chorus]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am', '[Outro]', 'C   F   G   C', 'C   F   G   C', 'C   F   G   C', 'C   F   G   C')
// Closes a tone up in the same mode: a lift, not a second home.
const R3_LIFT = bars('[Verse]', 'C   F   G   C', 'C   F   G   C', '[Chorus]', 'C   F   G   C', 'C   F   G   C', '[Outro]', 'D   G   A   D', 'D   G   A   D', 'D   G   A   D', 'D   G   A   D')
// A semitone up, same mode.
const R3_SEMITONE = bars('[Verse]', 'C   F   G   C', 'C   F   G   C', '[Chorus]', 'C   F   G   C', 'C   F   G   C', '[Outro]', 'Db  Gb  Ab  Db', 'Db  Gb  Ab  Db', 'Db  Gb  Ab  Db', 'Db  Gb  Ab  Db')
// The change is one eight-chord section at the end of forty: a short coda.
const R3_SHORT = bars(
  '[Verse]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am',
  '[Chorus]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am',
  '[Verse]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am',
  '[Chorus]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am',
  '[Outro]', 'C   F   G   C', 'C   F   G   C',
)

describe('R1 — the key a fourth or fifth away', () => {
  it('fires when the rival tonic closes two sections and fits as well as home', () => {
    const s = song(R1_POS)
    expect(s.keys.home.tonic).toBe('G')
    const r = ruleR1(s.chords, s.keys, s.names) as R1Reading
    expect(r).not.toBeNull()
    expect(r.rival.tonic).toBe('D')
    expect(r.variant).toBe('fifth')
    expect(r.concept).toBe('three-chords')
    expect(readingLine(r, 'en', 2)).toBe(
      'Another way to hear it: D Mixolydian, with G as its IV — the same chords, heard from D.',
    )
  })

  it('stays quiet on a plain major song', () => {
    const s = song(R1_NEG)
    expect(ruleR1(s.chords, s.keys, s.names)).toBeNull()
  })

  it('is disabled by a manual key override', () => {
    const s = song(R1_POS)
    const on = findReadings(s.chords, s.keys, s.names, { override: false, enabled: ALL })
    const off = findReadings(s.chords, s.keys, s.names, { override: true, enabled: ALL })
    expect(on.some((r) => r.rule === 'r1')).toBe(true)
    expect(off.some((r) => r.rule === 'r1')).toBe(false)
  })

  it('without section boundaries needs a V–I or IV–I landing instead', () => {
    const s = song(R1_POS)
    // One "Song" section: the opens/closes clause is unavailable.
    expect(ruleR1(s.chords, s.keys, ['Song'])).toBeNull()
  })

  it('says "…with D as its V" when the rival is a fourth above home', () => {
    const s = song(R1_POS, { tonic: 'D', mode: 'mixolydian' })
    const r = ruleR1(s.chords, s.keys, s.names)
    expect(r?.rival.tonic).toBe('G')
    expect(r?.variant).toBe('fourth')
    expect(readingLine(r!, 'en', 2)).toMatch(/^Another way to hear it: G \w+, with D as its V/)
  })
})

describe('R2 — two modes on one tonic', () => {
  it('(a) both sixths, repeated in two sections', () => {
    const s = song(R2A, { tonic: 'E', mode: 'dorian' })
    const r = ruleR2(s.chords, s.keys) as R2Reading
    expect(r.shape).toBe('a')
    expect(r.variant).toBe('between')
    expect(r.rival).toEqual({ tonic: 'E', mode: 'aeolian' })
    expect(readingLine(r, 'en', 2)).toBe(
      'Both the C# and the C natural are here, so this sits between E Dorian and E Aeolian.',
    )
  })

  it('(a) the engine’s own reading of the same sheet also fires', () => {
    const s = song(R2A)
    expect(ruleR2(s.chords, s.keys)?.shape).toBe('a')
  })

  it('(a) negative: each sixth confined to one section', () => {
    const s = song(R2A_ONE_SECTION, { tonic: 'E', mode: 'dorian' })
    expect(ruleR2(s.chords, s.keys)).toBeNull()
  })

  it('(a) negative: a held chord is one attack, not a repeat', () => {
    const s = song(R2A_HELD, { tonic: 'E', mode: 'dorian' })
    expect(ruleR2(s.chords, s.keys)).toBeNull()
  })

  it('(a) mixture only: says "uses colours from", not a rival mode', () => {
    const s = song(R2A_TINT, { tonic: 'E', mode: 'dorian' })
    const r = ruleR2(s.chords, s.keys) as R2Reading
    expect(r.variant).toBe('colours')
    const line = readingLine(r, 'en', 2)
    expect(line).toContain('uses colours from E Aeolian')
    expect(line).not.toMatch(/between/)
  })

  it('(b) bVII and a major V, each in two sections', () => {
    const s = song(R2B)
    const r = ruleR2(s.chords, s.keys) as R2Reading
    expect(r.shape).toBe('b')
    expect(r.rival).toEqual({ tonic: 'G', mode: 'mixolydian' })
    expect(r.concept).toBe('flat-seven')
  })

  it('(b) negative: the engine already files a passing bVII as borrowed', () => {
    const s = song(R2B_BORROWED)
    expect(s.keys.home.mode).toBe('ionian')
    expect(ruleR2(s.chords, s.keys)).toBeNull()
  })

  it('(c) Lydian home with II resolving to V in two sections', () => {
    const s = song(R2C, { tonic: 'F', mode: 'lydian' })
    const r = ruleR2(s.chords, s.keys) as R2Reading
    expect(r.shape).toBe('c')
    expect(r.rival).toEqual({ tonic: 'F', mode: 'ionian' })
    expect(r.motion).toEqual({ from: 'G', to: 'C' })
    expect(r.concept).toBe('secondary-dominant')
  })

  it('(c) negative control: a single passing V/V', () => {
    const s = song(R2C_ONE, { tonic: 'F', mode: 'lydian' })
    expect(ruleR2(s.chords, s.keys)).toBeNull()
  })
})

describe('R3 — where it starts against where it ends', () => {
  it('fires on a song that opens in A minor and closes on a long stretch of C', () => {
    const s = song(R3_POS)
    const r = ruleR3(s.chords, s.keys, s.names) as R3Reading
    expect(r.opening.tonic).toBe('A')
    expect(r.closing.tonic).toBe('C')
    expect(r.variant).toBe('rival')
    expect(r.concept).toBe('relative-minor')
    expect(readingLine(r, 'en', 2)).toBe('It opens in A Aeolian and ends in C Ionian; either could be heard as home.')
  })

  it('uses neutral words when the closing key is not a whole-song candidate', () => {
    const s = song(R3_POS)
    const keys: SongKeys = {
      ...s.keys,
      global: { ...s.keys.global, all: s.keys.global.all.filter((c) => c.tonic !== 'C') },
    }
    const r = ruleR3(s.chords, keys, s.names) as R3Reading
    expect(r.variant).toBe('neutral')
    expect(readingLine(r, 'en', 2)).toBe('Ends in C Ionian after opening in A Aeolian.')
  })

  it('excludes a closing key a tone above, same mode', () => {
    const s = song(R3_LIFT)
    expect(s.keys.sections.at(-1)?.centre.tonic).toBe('D')
    expect(ruleR3(s.chords, s.keys, s.names)).toBeNull()
  })

  it('excludes a closing key a semitone above, same mode', () => {
    const s = song(R3_SEMITONE)
    expect(ruleR3(s.chords, s.keys, s.names)).toBeNull()
  })

  it('excludes a change confined to a short final stretch', () => {
    const s = song(R3_SHORT)
    expect(ruleR3(s.chords, s.keys, s.names)).toBeNull()
  })

  it('needs real sections: one "Song" section never fires', () => {
    const s = song(R3_POS)
    expect(ruleR3(s.chords, s.keys, ['Song'])).toBeNull()
  })

  it('needs eight chords in the first and last sections', () => {
    const s = song(R3_POS)
    const saved = READING_TUNING.minSectionChords
    READING_TUNING.minSectionChords = 17
    try {
      expect(ruleR3(s.chords, s.keys, s.names)).toBeNull()
    } finally {
      READING_TUNING.minSectionChords = saved
    }
  })
})

describe('precedence — one line per song, one highlight per section', () => {
  const home: TonalCentre = { tonic: 'G', mode: 'ionian' }
  const r1: R1Reading = {
    rule: 'r1', home, rival: { tonic: 'D', mode: 'mixolydian' }, variant: 'fifth', concept: 'three-chords', evidence: [],
    spans: [{ sectionIndex: 0, startIndex: 3, endIndex: 4 }, { sectionIndex: 0, startIndex: 7, endIndex: 8 }, { sectionIndex: 1, startIndex: 11, endIndex: 12 }],
  }
  const r2: R2Reading = {
    rule: 'r2', shape: 'b', home, rival: { tonic: 'G', mode: 'mixolydian' }, variant: 'between', concept: 'flat-seven', evidence: [],
    notes: { home: 'F#', rival: 'F' }, spans: [{ sectionIndex: 0, startIndex: 1, endIndex: 2 }],
  }
  const r3: R3Reading = {
    rule: 'r3', home, rival: { tonic: 'E', mode: 'aeolian' }, opening: home, closing: { tonic: 'E', mode: 'aeolian' },
    variant: 'rival', concept: 'relative-minor', evidence: [], spans: [{ sectionIndex: 2, startIndex: 16, endIndex: 24 }],
  }

  it('merges the existing alt with R1 when they name the same key', () => {
    const d = displayedReading([r2, r1], { tonic: 'D', mode: 'mixolydian' })
    expect(d).toMatchObject({ kind: 'reading', mergedWithAlt: true })
    expect(d?.kind === 'reading' && d.reading.rule).toBe('r1')
  })

  it('lets the existing alt win over every rule when it names another key', () => {
    const d = displayedReading([r1, r2, r3], { tonic: 'C', mode: 'ionian' })
    expect(d).toEqual({ kind: 'alt', alt: { tonic: 'C', mode: 'ionian' }, highlights: [] })
  })

  it('orders R1 > R3 > R2 without an alt', () => {
    const pick = (rs: Reading[]) => {
      const d = displayedReading(rs)
      return d?.kind === 'reading' ? d.reading.rule : null
    }
    expect(pick([r2, r3, r1])).toBe('r1')
    expect(pick([r2, r3])).toBe('r3')
    expect(pick([r2])).toBe('r2')
    expect(pick([])).toBeNull()
  })

  it('highlights once per section, and leaves ambiguous spans their own highlight', () => {
    const d = displayedReading([r1])
    expect(d?.highlights.map((h) => h.sectionIndex)).toEqual([0, 1])
    const withAmbiguity = displayedReading([r1], null, [{ startIndex: 10, endIndex: 14 }])
    expect(withAmbiguity?.highlights.map((h) => h.sectionIndex)).toEqual([0])
  })

  it('existingAlt is the alt summary.ts puts on the home fact', () => {
    for (const sheet of [R1_POS, R1_NEG, R2A, R3_POS, bars('[Verse]', 'C   G   Am  F', 'C   G   Am  F')]) {
      const s = song(sheet)
      const facts = songFacts(s.chords, s.keys, [])
      const homeFact = facts.find((f) => f.kind === 'home')
      expect(homeFact && homeFact.kind === 'home' ? homeFact.alt : 'missing').toEqual(existingAlt(s.keys))
    }
  })
})

describe('the words', () => {
  const home: TonalCentre = { tonic: 'E', mode: 'dorian' }
  const every: Reading[] = [
    { rule: 'r1', home, rival: { tonic: 'A', mode: 'dorian' }, variant: 'fourth', concept: 'three-chords', evidence: [], spans: [] },
    { rule: 'r1', home, rival: { tonic: 'B', mode: 'aeolian' }, variant: 'fifth', concept: 'three-chords', evidence: [], spans: [] },
    { rule: 'r2', shape: 'a', home, rival: { tonic: 'E', mode: 'aeolian' }, variant: 'between', notes: { home: 'C#', rival: 'C' }, concept: 'borrowed-iv', evidence: [], spans: [] },
    { rule: 'r2', shape: 'a', home, rival: { tonic: 'E', mode: 'aeolian' }, variant: 'colours', notes: { home: 'C#', rival: 'C' }, concept: 'borrowed-iv', evidence: [], spans: [] },
    { rule: 'r2', shape: 'c', home: { tonic: 'F', mode: 'lydian' }, rival: { tonic: 'F', mode: 'ionian' }, variant: 'lean', notes: { home: 'B', rival: 'Bb' }, motion: { from: 'G', to: 'C' }, concept: 'secondary-dominant', evidence: [], spans: [] },
    { rule: 'r3', home, rival: { tonic: 'G', mode: 'ionian' }, opening: home, closing: { tonic: 'G', mode: 'ionian' }, variant: 'rival', concept: 'relative-minor', evidence: [], spans: [] },
    { rule: 'r3', home, rival: { tonic: 'G', mode: 'ionian' }, opening: home, closing: { tonic: 'G', mode: 'ionian' }, variant: 'neutral', concept: 'key-lift', evidence: [], spans: [] },
  ]

  it('has every variant at every level in every locale', () => {
    expect(Object.keys(READING_WORDS).sort()).toEqual([...LOCALES].sort())
    for (const loc of LOCALES)
      for (const r of every)
        for (const level of [1, 2, 3] as const) {
          const line = readingLine(r, loc, level)
          expect(line.length, `${loc} ${r.rule} ${level}`).toBeGreaterThan(8)
          expect(line).not.toMatch(/undefined|\$\{|NaN/)
        }
  })

  it('keeps level 1 free of mode names', () => {
    for (const r of every) {
      const line = readingLine(r, 'en', 1)
      expect(line).not.toMatch(/Ionian|Dorian|Aeolian|Mixolydian|Lydian/)
    }
  })

  it('names notes and keys the way the rest of the app does, per locale', () => {
    expect(readingLine(every[2], 'fr', 2)).toBe(
      'Le Do♯ et le Do bécarre sont tous deux présents : on se tient entre Mi dorien et Mi éolien.',
    )
    expect(readingLine(every[6], 'en', 2)).toBe('Ends in G Ionian after opening in E Dorian.')
    expect(readingLine(every[6], 'xx', 2)).toBe('Ends in G Ionian after opening in E Dorian.')
  })

  it('never referees: no "neither is wrong", no quarrel words', () => {
    for (const loc of LOCALES)
      for (const r of every)
        for (const level of [1, 2, 3] as const)
          expect(readingLine(r, loc, level)).not.toMatch(/neither is wrong|disputed|controversial|some analysts|often said/i)
  })
})
