import { describe, expect, it } from 'vitest'
import { findAmbiguousSpans } from '../ambiguity'
import { detectKey, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'

function spans(sheet: string) {
  const occ = flattenChords(parseSong(sheet))
  const keys = detectKeys(occ)
  const s = findAmbiguousSpans(occ, (w) => ({ candidates: detectKey(w).all }))
  return { spans: s, keys }
}

/** Three that pivot between keys, three that plainly do not. */
const PIVOTING = [
  ['C to G via a shared span', `[Verse]
C    Am   F    G
C    Am   F    C

[Bridge]
G    Em    C    D
G    Em    C    G

[Chorus]
C    F    G    C`],
  ['G to D', `[Verse]
G    Em   C    D
G    Em   C    G

[Bridge]
D    Bm   G    A
D    Bm   G    D

[Chorus]
G    C    D    G`],
  ['F to Bb', `[Verse]
F    Dm   Bb   C
F    Dm   Bb   F

[Bridge]
Bb   Gm   Eb   F
Bb   Gm   Eb   Bb

[Chorus]
F    Bb   C    F`],
] as const

const SETTLED = [
  ['plain I IV V', `[Verse]
C    F    G    C
C    F    G    C

[Chorus]
C    F    G    C
C    F    G    C`],
  ['plain blues', `[Verse]
A7   A7   A7   A7
D7   D7   A7   A7
E7   D7   A7   A7`],
  ['plain minor', `[Verse]
Am   F    C    G
Am   F    C    Am

[Chorus]
Am   F    C    G
Am   F    C    Am`],
] as const

describe('ambiguity fires on music that is genuinely in two keys', () => {
  for (const [name, sheet] of PIVOTING) {
    it(`finds a span in: ${name}`, () => {
      const { spans: s } = spans(sheet)
      expect(s.length, `${name} produced no ambiguous span`).toBeGreaterThan(0)
      for (const span of s) {
        expect(span.gap).toBeLessThanOrEqual(0.02)
        // Both readings must be real, distinct centres.
        expect(
          span.primary.tonic !== span.secondary.tonic ||
            span.primary.mode !== span.secondary.mode,
        ).toBe(true)
      }
    })
  }
})

describe('ambiguity stays quiet on music that is settled', () => {
  for (const [name, sheet] of SETTLED) {
    it(`finds nothing in: ${name}`, () => {
      expect(spans(sheet).spans, name).toEqual([])
    })
  }
})

describe('the three previously-fixed false positives do not come back as ambiguity', () => {
  // Each of these was once mis-analysed. A new feature that reads the same
  // scores could resurrect them in a different costume.
  it('E5 F5 G5 is E Phrygian, not a two-key span', () => {
    // Once read as G Mixolydian via a phantom bVII cadence.
    expect(spans('[Riff]\nE5   F5   G5   F5\nE5   F5   G5   E5').spans).toEqual([])
  })

  it('the Dorian vamp is not ambiguous between A and D', () => {
    // Once read as D Mixolydian by mistaking a vamp for a cadence.
    const { spans: s } = spans('[Vamp]\nAm   D    Am   D\nAm   G    Am   D')
    expect(s.filter((x) => x.secondary.tonic === 'D')).toEqual([])
  })

  it('a plain major song is not ambiguous with its own subdominant', () => {
    // The Lydian bug: a D major song once came back as G Lydian.
    const { spans: s } = spans(`[Verse]
D    G    A    D
D    Bm   G    A

[Chorus]
D    G    A    D
D    G    A    D`)
    expect(s.filter((x) => x.secondary.mode === 'lydian')).toEqual([])
  })
})

describe('the kind of ambiguity is named', () => {
  it('calls a parallel-mode second reading interchange, not a key change', () => {
    const { spans: s } = spans(`[Verse]
C    F    G    C
C    Fm   G    C

[Chorus]
C    Ab   Bb   C
C    Ab   Bb   C`)
    for (const span of s.filter((x) => x.isParallel)) {
      expect(span.primary.tonic).toBe(span.secondary.tonic)
    }
  })

  it('reports the chords that belong to both keys', () => {
    const { spans: s } = spans(PIVOTING[0][1])
    if (s.length > 0) {
      expect(s[0].sharedChords.length).toBeGreaterThan(0)
    }
  })
})

describe('a limitation, measured rather than assumed', () => {
  it('does not catch relative-key ambiguity at this threshold', () => {
    // C Ionian against A Aeolian, over the seam between a C verse and an
    // Am interlude with no leading tone, sits at ~8.7% — four times the
    // threshold. That is not a tuning oversight.
    //
    // Relative keys share *every* note, so the gap between them can only ever
    // come from emphasis, and emphasis is weak evidence. The empirical anchor
    // used to pick AMBIGUITY_GAP was discrimination against annotated
    // modulation, and relative ambiguity is a different phenomenon — most
    // songs containing it never change key at all, so the proxy is blind to
    // it. Catching it needs its own condition (both tonics asserted, and a
    // looser gap), which the corpus cannot currently justify.
    //
    // Asserted so the limitation is visible and breaks loudly if it changes.
    const { spans: s } = spans(`[Verse]
C    F    G    C
C    F    G    C

[Interlude]
Am   Em   Dm   Am
Am   Em   Dm   Am

[Chorus]
C    F    G    C`)
    expect(s.filter((x) => x.isRelative)).toEqual([])
  })
})
