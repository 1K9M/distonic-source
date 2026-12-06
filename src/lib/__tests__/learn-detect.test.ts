import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { centreForSection, detectKeys } from '../key'
import { badgeFor, detectConcepts } from '../learn/detect'
import { flattenChords, parseSong } from '../parser'
import { markPivots } from '../pivot'
import type { ModeName } from '../types'

/*
  The detector names concepts from the engine's own findings (phase 75).
  Each concept with a detection has a sheet that produces it and nothing
  else; the two without one are never reported.
*/

const run = (sheet: string, centre?: { tonic: string; mode: ModeName }) => {
  const song = parseSong(sheet)
  const occ = flattenChords(song)
  const keys = detectKeys(occ)
  const chords = markPivots(analyseSong(occ, centre ? () => centre : (o) => centreForSection(keys, o.sectionIndex)))
  return detectConcepts(chords, song.sections.map((s) => s.name))
}
const concepts = (sheet: string, centre?: { tonic: string; mode: ModeName }) => [...new Set(run(sheet, centre).map((d) => d.concept))]
const C = { tonic: 'C', mode: 'ionian' as ModeName }

describe('what the engine finds, named as concepts', () => {
  it('a perfect cadence at a phrase end is three-chords', () => {
    expect(concepts('[Verse]\nC  F  G  C', C)).toEqual(['three-chords'])
  })
  it('a plagal one is the amen ending', () => {
    expect(concepts('[Verse]\nC  Am  F  C', C)).toEqual(['amen-ending'])
  })
  it('V to vi at a phrase end is the deceptive cadence, and mid-phrase it is not', () => {
    expect(concepts('[Verse]\nC  F  G  Am', C)).toEqual(['deceptive-cadence'])
    expect(concepts('[Verse]\nC  G  Am  F', C)).toEqual([])
  })
  it('iv in a major key is the borrowed iv; bVII is flat-seven', () => {
    expect(concepts('[Verse]\nC  F  Fm  C', C)).toContain('borrowed-iv')
    expect(concepts('[Verse]\nC  Bb  F  C', C)).toContain('flat-seven')
  })
  it('a secondary dominant is itself', () => {
    expect(concepts('[Verse]\nC  Am  D7  G', C)).toEqual(['secondary-dominant'])
  })
  it('a section in the relative minor is relative-minor; a chorus a step up is key-lift', () => {
    const rel = run('[Verse]\nC  F  G  C\nC  F  G  C\n[Bridge]\nAm  Dm  E7  Am\nAm  Dm  E7  Am')
    expect(rel.map((d) => d.concept)).toContain('relative-minor')
    const lift = run('[Chorus]\nC  G  Am  F\nC  G  Am  F\n[Chorus]\nD  A  Bm  G\nD  A  Bm  G')
    expect(lift.map((d) => d.concept)).toContain('key-lift')
  })
  it('V to bVI at a phrase end is deceptive too; inside a looping section, neither counts', () => {
    expect(concepts('[Verse]\nC  F  G  Ab', C)).toContain('deceptive-cadence')
    // I–V–vi–IV round and round: the V → vi at the section end has no ending to fake.
    expect(concepts('[Verse]\nC  G  Am  F\nC  G  Am  F\nC  G  Am  F', C)).not.toContain('deceptive-cadence')
    expect(concepts('[Verse]\nF  C  G  Am\nF  C  G  Am', C)).not.toContain('deceptive-cadence')
  })
  it('the four-chord loop: I–V–vi–IV or a rotation, at least twice in a row — once is not a loop', () => {
    expect(concepts('[Verse]\nC  G  Am  F\nC  G  Am  F', C)).toContain('four-chord-loop')
    expect(concepts('[Verse]\nAm  F  C  G\nAm  F  C  G', C)).toContain('four-chord-loop')
    expect(concepts('[Verse]\nC  G  Am  F\nC  F  G  C', C)).not.toContain('four-chord-loop')
    expect(run('[Verse]\nC  G  Am  F\nC  G  Am  F\nC  G  Am  F', C).filter((d) => d.concept === 'four-chord-loop')).toHaveLength(1)
  })
  it('the ii–V–I in the home key, with or without sevenths — not a ii–V aimed elsewhere, not IV–V–I', () => {
    expect(concepts('[Verse]\nC  Dm7  G7  C', C)).toContain('two-five-one')
    expect(concepts('[Verse]\nC  Dm  G  C', C)).toContain('two-five-one')
    expect(concepts('[Verse]\nC  F  G  C', C)).not.toContain('two-five-one')
    // ii–V into a chord that is not home: the V's target is the ii itself elsewhere, not I.
    expect(concepts('[Verse]\nC  Dm  G  Am', C)).not.toContain('two-five-one')
  })
  it('the badge is the lowest interest rank, a chorus occurrence first', () => {
    const d = run('[Verse]\nC  F  G  C\n[Chorus]\nC  F  Fm  C\n[Verse]\nC  F  Fm  C', C)
    const b = badgeFor(d)!
    expect(b.concept).toBe('borrowed-iv')
    expect(b.section).toBe('chorus')
    expect(badgeFor([])).toBeNull()
  })
})
