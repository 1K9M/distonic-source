import { describe, expect, it } from 'vitest'
import { titleFor } from '../title'

describe('naming a sheet', () => {
  it('takes an explicit ChordPro title over everything else', () => {
    expect(titleFor('{title: Lorem Ipsum}\n[Verse]\nC Am F G')).toBe('Lorem Ipsum')
    expect(titleFor('{t: Dolor Sit}\nC Am')).toBe('Dolor Sit')
  })

  it('takes the heading a paste puts on line one', () => {
    expect(
      titleFor(`Lorem Ipsum - Dolor Sit
[Intro]
C   Am   F   G`),
    ).toBe('Lorem Ipsum - Dolor Sit')
  })

  it('does not mistake a chord line for a heading', () => {
    // This is the bug: the sheet had lyrics and a name, and got called "C Am F G".
    expect(
      titleFor(`Lorem Ipsum
C              Am
Consectetur adipiscing elit`),
    ).toBe('Lorem Ipsum')
  })

  it('skips the metadata a tab site puts above the song', () => {
    expect(
      titleFor(`Lorem Ipsum
Capo: 2
Tuning: 5th fret
[Verse]
C Am`),
    ).toBe('Lorem Ipsum')
  })

  it('strips the decoration a tab site puts after the name', () => {
    expect(titleFor('Lorem Ipsum Chords\n[Verse]\nC Am')).toBe('Lorem Ipsum')
    expect(titleFor('Lorem Ipsum (ver 3)\n[Verse]\nC Am')).toBe('Lorem Ipsum')
    expect(titleFor('Lorem Ipsum - Guitar Tab\n[Verse]\nC Am')).toBe('Lorem Ipsum')
  })

  it('falls back to a lyric before falling back to chords', () => {
    expect(
      titleFor(`[Verse]
C              Am
Consectetur adipiscing elit sed do eiusmod`),
    ).toBe('Consectetur adipiscing elit sed do eiusmod')
  })

  it('names a chords-only sheet after its chords, which is all there is', () => {
    expect(titleFor('[Verse]\nC   Am   F   G   Em   Dm')).toBe('C Am F G Em')
  })

  it('returns null for nothing', () => {
    expect(titleFor('')).toBeNull()
    expect(titleFor('   \n\n  ')).toBeNull()
  })

  it('does not run away with a whole paragraph', () => {
    const long = 'Lorem ipsum dolor sit amet '.repeat(20)
    expect(titleFor(`${long}\n[Verse]\nC Am`)!.length).toBeLessThanOrEqual(60)
  })
})
