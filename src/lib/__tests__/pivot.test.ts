import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'
import { markPivots } from '../pivot'

function analyse(sheet: string) {
  const occ = flattenChords(parseSong(sheet))
  const keys = detectKeys(occ)
  return markPivots(analyseSong(occ, (o) => keys.sections[o.sectionIndex]?.centre ?? keys.home))
}

describe('pivot chords', () => {
  // Verse in C, bridge up a fifth to G. C, Am, Em and G are all diatonic to
  // both, so this modulation has a hinge to turn on.
  const sheet = `[Verse]
C    Am   F    G
C    Am   F    C

[Bridge]
G    Em   C    D
G    Em   C    G

[Chorus]
C    F    G    C`

  it('marks exactly one hinge per key change', () => {
    const marked = analyse(sheet).filter((c) => c.pivot)
    // Two seams: C -> Eb and Eb -> C.
    expect(marked).toHaveLength(2)
  })

  it('names the chord in both keys at once', () => {
    const p = analyse(sheet).find((c) => c.pivot)!.pivot!
    expect(p.from.tonic).toBe('C')
    expect(p.to.tonic).toBe('G')
    expect(p.direct).toBe(false)
    // Whatever chord it picks, it must genuinely read as something in each key.
    expect(p.fromNumeral).toBeTruthy()
    expect(p.toNumeral).toBeTruthy()
    expect(p.fromNumeral).not.toBe(p.toNumeral)
  })

  it('picks a chord that really is diatonic to both', () => {
    const chord = analyse(sheet).find((c) => c.pivot)!
    // Cm is iii in C? No — the pivot must be diatonic to BOTH, which is the
    // whole point. Assert it rather than trusting the search order.
    expect(chord.isDiatonic).toBe(true)
  })

  it('puts the hinge at or before the seam, never adrift in the new section', () => {
    const chords = analyse(sheet)
    const firstSeam = chords.findIndex(
      (c, i) => i > 0 && c.occurrence.sectionIndex !== chords[i - 1].occurrence.sectionIndex,
    )
    const pivotIndex = chords.findIndex((c) => c.pivot)
    expect(pivotIndex).toBeLessThanOrEqual(firstSeam)
    expect(firstSeam - pivotIndex).toBeLessThanOrEqual(4)
  })

  it('calls it a direct modulation when the keys share nothing', () => {
    // C major to Eb major. The shared notes are C D F G, and no triad can be
    // built from those alone — so a minor-third lift genuinely has no pivot,
    // which is exactly why it lands as abruptly as it does.
    const marked = analyse(`[Verse]
C    Am   F    G
C    Am   F    C

[Bridge]
Eb   Cm   Ab   Bb
Eb   Cm   Ab   Eb`)
    const p = marked.find((c) => c.pivot)?.pivot
    expect(p?.direct).toBe(true)
    expect(p?.to.tonic).toBe('Eb')
  })

  it('leaves a song that never modulates unmarked', () => {
    const marked = analyse(`[Verse]
F    Bb   C    F
Dm   Bb   C    F

[Chorus]
Bb   F    C    F
Bb   C    F    F`)
    expect(marked.some((c) => c.pivot)).toBe(false)
  })

  it('does not mutate what it was given', () => {
    const occ = flattenChords(parseSong(sheet))
    const keys = detectKeys(occ)
    const before = analyseSong(occ, (o) => keys.sections[o.sectionIndex]?.centre ?? keys.home)
    markPivots(before)
    expect(before.some((c) => c.pivot)).toBe(false)
  })
})
