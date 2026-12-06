import { describe, expect, it } from 'vitest'
import { analyseChord } from '../analysis'
import { centreLabel, detectKey, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'

const detect = (sheet: string) => detectKey(flattenChords(parseSong(sheet)))

describe('modal rock is not major/minor', () => {
  it('calls E5 F5 G5 E Phrygian, not E major', () => {
    const k = detect('E5 F5 G5')
    expect(centreLabel(k.winner)).toBe('E Phrygian')
  })

  it('numbers that riff i bII bIII with no quality claimed', () => {
    const k = detect('E5 F5 G5')
    const analyses = ['E5', 'F5', 'G5'].map((s) => analyseChord(s, k.winner))
    expect(analyses.map((a) => a.romanNumeral)).toEqual(['i', 'bII', 'bIII'])
    expect(analyses.every((a) => a.qualityCertain === false)).toBe(true)
  })

  it('hears a Mixolydian vamp as Mixolydian, not as its relative major', () => {
    const k = detect(`[Riff]
A    G    D    A
A    G    D    A`)
    expect(centreLabel(k.winner)).toBe('A Mixolydian')
  })

  it('hears a Dorian vamp as Dorian, not as its relative major', () => {
    const k = detect(`[Riff]
Am   D    Am   D
Am   G    Am   D`)
    expect(centreLabel(k.winner)).toBe('A Dorian')
  })

  it('hears an Aeolian progression as Aeolian', () => {
    const k = detect(`[Verse]
Am   F    C    G
Am   F    C    Am`)
    expect(centreLabel(k.winner)).toBe('A Aeolian')
  })
})

describe('functional major', () => {
  it('finds F Ionian through a secondary dominant', () => {
    const k = detect(`[Verse]
F    Bb   C    F
Dm   A7   Dm   Bb
F    C    F`)
    expect(centreLabel(k.winner)).toBe('F Ionian')
    expect(k.confidence).toBeGreaterThan(0)
  })

  it('weights the chord a section opens and closes on', () => {
    // Same seven chords; only the frame changes, and the answer follows it.
    const g = detect(`[Verse]
G    C    D    Em
C    D    G`)
    expect(centreLabel(g.winner)).toBe('G Ionian')

    const e = detect(`[Verse]
Em   C    D    G
C    D    Em`)
    expect(centreLabel(e.winner)).toBe('E Aeolian')
  })
})

describe('a functioning dominant beats an extra scale tone', () => {
  // Every chord here fits C Mixolydian except two, and only one fits C Ionian
  // better — the major V. Counting notes says Mixolydian; the leading tone
  // says major key borrowing bVII, which is how anyone would actually hear it.
  const sheet = `[Verse]
C    G    Am   F
C    Bb   F    C

[Chorus]
Ab   Eb   Bb   F
C    Fm   C    C`

  it('calls it C Ionian, not C Mixolydian', () => {
    expect(centreLabel(detect(sheet).winner)).toBe('C Ionian')
  })

  it('still admits it is a close call', () => {
    const k = detect(sheet)
    expect(k.confidence).toBeLessThan(0.4)
    expect(centreLabel(k.runnersUp[0])).toBe('C Mixolydian')
  })

  it('leaves a genuine Mixolydian vamp alone', () => {
    // No major V anywhere, so nothing contradicts the mode.
    expect(centreLabel(detect('A G D A').winner)).toBe('A Mixolydian')
  })
})

describe('confidence is calibrated, not decorative', () => {
  it('saturates on an unambiguous reading', () => {
    expect(detect(`[Riff]
E5   F5   G5   F5
E5   F5   G5   E5`).confidence).toBe(1)
  })

  it('collapses on a two-chord vamp that could sit in several keys', () => {
    expect(detect('Am G').confidence).toBeLessThan(0.4)
  })
})

describe("the detector's own uncertainty", () => {
  it('offers runners-up to override with', () => {
    const k = detect('Am F C G')
    expect(k.runnersUp.length).toBe(5)
    expect(k.runnersUp.every((r) => r.score <= k.all[0].score)).toBe(true)
    expect(k.all[0].evidence.length).toBeGreaterThan(0)
  })

  it('reports low confidence on a single ambiguous chord', () => {
    expect(detect('C').confidence).toBeLessThan(0.35)
  })

  it('degrades to C Ionian on empty input instead of throwing', () => {
    const k = detect('')
    expect(centreLabel(k.winner)).toBe('C Ionian')
    expect(k.confidence).toBe(0)
  })

  it('can be pinned to a tonic the user chooses', () => {
    const flat = flattenChords(parseSong('Am F C G'))
    const k = detectKey(flat, { onlyTonic: 'F' })
    expect(k.winner.tonic).toBe('F')
    expect(k.all.every((c) => c.tonic === 'F')).toBe(true)
  })
})

describe('cadences, not just chord sets', () => {
  it('is certain about a ii-V-I', () => {
    const k = detect(`[Verse]
Am   Dm   G    C
Am   Dm   G    C`)
    expect(centreLabel(k.winner)).toBe('C Ionian')
    // Set-membership alone rated this 0.17, with A Aeolian a hair behind.
    expect(k.confidence).toBeGreaterThan(0.5)
    expect(k.all[0].evidence.some((e) => e.includes('cadence'))).toBe(true)
  })

  it('does not mistake a two-chord vamp for a cadence', () => {
    // Am->D is V->I in D, but the motion runs both ways: this is Dorian.
    const k = detect(`[Vamp]
Am   D    Am   D
Am   G    Am   D`)
    expect(centreLabel(k.winner)).toBe('A Dorian')
  })

  it('will not read a cadence it never heard the quality of', () => {
    // F5 -> G5 looks like bVII -> I, but F5 has no third and we don't invent one.
    expect(centreLabel(detect('E5 F5 G5').winner)).toBe('E Phrygian')
  })
})

describe('per-section keys', () => {
  const modulating = `[Verse]
C    Am   F    G
C    Am   F    C

[Bridge]
Eb   Cm   Ab   Bb
Eb   Cm   Ab   Eb

[Chorus]
C    F    G    C`

  const keys = () => detectKeys(flattenChords(parseSong(modulating)))

  it('reads the modulating bridge in its own key', () => {
    const s = keys().sections
    expect(s.map((x) => `${x.name}: ${centreLabel(x.centre)}`)).toEqual([
      'Verse: C Ionian',
      'Bridge: Eb Ionian',
      'Chorus: C Ionian',
    ])
  })

  it('flags only the bridge as a modulation', () => {
    expect(keys().sections.filter((s) => s.isModulation).map((s) => s.name)).toEqual([
      'Bridge',
    ])
  })

  it('beats the single compromise key the whole song scores to', () => {
    const k = keys()
    // Scored as one lump the bridge's flats drag the answer to C Mixolydian,
    // which is wrong for every section and knows it.
    expect(centreLabel(k.global.winner)).toBe('C Mixolydian')
    expect(k.global.confidence).toBeLessThan(0.35)
    // Per section it is three answers, each with real conviction.
    expect(centreLabel(k.home)).toBe('C Ionian')
    expect(k.sections.every((s) => s.confidence > 0.5)).toBe(true)
  })

  it('does not let a short section wander off on its own', () => {
    const k = detectKeys(
      flattenChords(
        parseSong(`[Verse]\nC    Am   F    G\nC    Am   F    C\n\n[Tag]\nEb   Bb`),
      ),
    )
    const tag = k.sections.find((s) => s.name === 'Tag')!
    expect(tag.ownEvidence).toBe(false)
    expect(tag.isModulation).toBe(false)
    // It inherits the home key, not the whole-song lump score — which this very
    // two-chord tag is enough to drag somewhere else entirely. Asserted as a
    // property rather than a literal: which wrong answer the lump lands on is
    // incidental and changes whenever the scoring is tuned.
    expect(centreLabel(tag.centre)).toBe('C Ionian')
    expect(centreLabel(k.global.winner)).not.toBe('C Ionian')
  })

  it('leaves a song that never modulates alone', () => {
    const k = detectKeys(
      flattenChords(
        parseSong(`[Verse]\nF    Bb   C    F\nDm   Bb   C    F\n\n[Chorus]\nBb   F    C    F\nBb   C    F    F`),
      ),
    )
    expect(k.sections.every((s) => !s.isModulation)).toBe(true)
  })
})
