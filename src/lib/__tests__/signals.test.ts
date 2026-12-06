import { describe, expect, it } from 'vitest'
import { centreLabel, detectKey, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'
import type { KeyCandidate } from '../types'

const detect = (sheet: string) => detectKey(flattenChords(parseSong(sheet)))
const sum = (c: KeyCandidate) =>
  Object.values(c.signals).reduce((a, b) => a + b, 0)

/** Every sheet the key tests assert a winner for, so R2 can prove it changed nothing. */
const CORPUS: [string, string][] = [
  ['phrygian riff', 'E5 F5 G5'],
  ['mixolydian vamp', '[Riff]\nA    G    D    A\nA    G    D    A'],
  ['dorian vamp', '[Riff]\nAm   D    Am   D\nAm   G    Am   D'],
  ['aeolian', '[Verse]\nAm   F    C    G\nAm   F    C    Am'],
  ['major with V/vi', '[Verse]\nF    Bb   C    F\nDm   A7   Dm   Bb\nF    C    F'],
  ['ionian frame', '[Verse]\nG    C    D    Em\nC    D    G'],
  ['aeolian frame', '[Verse]\nEm   C    D    G\nC    D    Em'],
  ['ii-V-I', '[Verse]\nAm   Dm   G    C\nAm   Dm   G    C'],
  ['borrowed bVII', '[Verse]\nC    G    Am   F\nC    Bb   F    C'],
]

describe('the ranking is exposed, not changed', () => {
  it('ranks descending, with the winner at the top', () => {
    for (const [name, sheet] of CORPUS) {
      const k = detect(sheet)
      expect(centreLabel(k.all[0]), name).toBe(centreLabel(k.winner))
      for (let i = 1; i < k.all.length; i++) {
        expect(k.all[i - 1].score, `${name} @${i}`).toBeGreaterThanOrEqual(k.all[i].score)
      }
    }
  })

  it('reports a runner-up and a gap for every song', () => {
    for (const [name, sheet] of CORPUS) {
      const k = detect(sheet)
      expect(k.runnersUp.length, name).toBeGreaterThan(0)
      const gap = k.all[0].score - k.all[1].score
      expect(gap, name).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('the per-signal breakdown is auditable', () => {
  it('sums exactly to the reported score, for every candidate of every song', () => {
    for (const [name, sheet] of CORPUS) {
      for (const c of detect(sheet).all) {
        expect(sum(c), `${name} ${centreLabel(c)}`).toBeCloseTo(c.score, 9)
      }
    }
  })

  it('distinguishes a gate that failed from one that never opened', () => {
    const k = detect('[Verse]\nG    C    D    Em\nC    D    G')
    // G Ionian has a tonic chord and its fingerprint fires.
    const g = k.all.find((c) => c.tonic === 'G' && c.mode === 'ionian')!
    expect(g.gate).toBe('passed')
    expect(g.signals.fingerprint).toBeGreaterThan(0)

    // No chord is rooted on F#, so the gate is never reachable there — which
    // is a different statement from "its fingerprint was tested and missed".
    const fsharp = k.all.find((c) => c.tonic === 'F#')
    if (fsharp) {
      expect(fsharp.gate).toBe('not-applicable')
      expect(fsharp.signals.fingerprint).toBe(0)
    }
  })

  it('records where a major V contradicted a mode', () => {
    // Am Dm G C: a major V (G) contradicts C Mixolydian, which has a minor v.
    const k = detect('[Verse]\nAm   Dm   G    C\nAm   Dm   G    C')
    const mixo = k.all.find((c) => c.tonic === 'C' && c.mode === 'mixolydian')!
    expect(mixo.contradicted).toBe(true)
    expect(mixo.signals.contradiction).toBeLessThan(0)
    expect(mixo.evidence.join(' ')).toContain('major V contradicts')

    // And that Ionian, which has a major V, is not penalised for having one.
    const ionian = k.all.find((c) => c.tonic === 'C' && c.mode === 'ionian')!
    expect(ionian.contradicted).toBe(false)
    expect(ionian.signals.contradiction).toBe(0)
  })
})

describe('both per-section passes are surfaced', () => {
  // The bridge reads as Eb on its own evidence; the primed pass has to beat
  // the home key before it is allowed to say so.
  const keys = () =>
    detectKeys(
      flattenChords(
        parseSong(`[Verse]
C    Am   F    G
C    Am   F    C

[Bridge]
Eb   Cm   Ab   Bb
Eb   Cm   Ab   Eb

[Chorus]
C    F    G    C`),
      ),
    )

  it('keeps what each section said before the home key was known', () => {
    for (const s of keys().sections.filter((s) => s.ownEvidence)) {
      expect(s.firstPass, s.name).not.toBeNull()
      expect(s.candidates.length, s.name).toBeGreaterThan(0)
    }
  })

  it('flags a section that alone reads as the relative minor', () => {
    // The canonical disagreement, and by far the commonest: a section built on
    // vi reads as A Aeolian on its own evidence, then settles on C Ionian once
    // the home key is known. 538 of the 890 corpus songs contain at least one.
    const k = detectKeys(
      flattenChords(
        parseSong(`[Verse]
C    F    G    C
C    F    G    C

[Interlude]
Am   F    Am   F
Am   Dm   Am   F

[Chorus]
C    F    G    C
C    F    G    C`),
      ),
    )
    const interlude = k.sections.find((s) => s.name.startsWith('Interlude'))!
    expect(centreLabel(k.home)).toBe('C Ionian')
    expect(interlude.passesDisagree).toBe(true)
    expect(centreLabel(interlude.firstPass!)).toBe('A Aeolian')
    expect(centreLabel(interlude.centre)).toBe('C Ionian')
    // And it is not reported as a modulation, because it is not one.
    expect(interlude.isModulation).toBe(false)
  })
})
