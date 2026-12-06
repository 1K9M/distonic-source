import { describe, expect, it } from 'vitest'
import { improviseOver } from '../improvise'
import { en } from '../compose/en.phrases'
import { fr } from '../compose/fr.phrases'
import type { ModeName } from '../types'

describe('what to play over the key', () => {
  it('drops the fourth and the seventh in a major key', () => {
    const a = improviseOver({ tonic: 'C', mode: 'ionian' as ModeName })
    expect(a.pentatonic?.kind).toBe('major')
    expect(a.pentatonic?.notes).toEqual(['C', 'D', 'E', 'G', 'A'])
    expect(a.careful).toEqual(['F', 'B'])
  })

  it('drops the second and the sixth in a minor key', () => {
    const a = improviseOver({ tonic: 'A', mode: 'aeolian' as ModeName })
    expect(a.pentatonic?.kind).toBe('minor')
    expect(a.careful).toEqual(['B', 'F'])
  })

  it('admits when the pentatonic drops the note that makes the mode', () => {
    /*
      The trap this exists to name. E Mixolydian's identity is its D — the flat
      seventh — and the major pentatonic is exactly the scale without it. Play
      the safe shape over a Mixolydian vamp and you sound like nothing in
      particular, which is worse than a wrong note because it is not obviously
      wrong.
    */
    const a = improviseOver({ tonic: 'E', mode: 'mixolydian' as ModeName })
    expect(a.careful).toEqual(['A', 'D'])
    expect(a.characteristic).toBe('D')

    // Dorian loses its natural sixth the same way; Lydian its sharp fourth.
    expect(improviseOver({ tonic: 'D', mode: 'dorian' as ModeName }).characteristic).toBe('B')
    expect(improviseOver({ tonic: 'F', mode: 'lydian' as ModeName }).characteristic).toBe('B')
  })

  it('has no colour note to lose in Ionian or Aeolian', () => {
    // These are the two the pentatonics were cut from, so nothing goes missing
    // and warning about it would be noise.
    expect(improviseOver({ tonic: 'C', mode: 'ionian' as ModeName }).characteristic).toBeNull()
    expect(improviseOver({ tonic: 'A', mode: 'aeolian' as ModeName }).characteristic).toBeNull()
  })

  it('names no pentatonic for locrian', () => {
    // The shape that makes a pentatonic safe is the perfect fifth, which is
    // the one thing locrian has not got.
    expect(improviseOver({ tonic: 'B', mode: 'locrian' as ModeName }).pentatonic).toBeNull()
  })

  it('says it in the reader’s language, and says why the notes are left out', () => {
    const a = improviseOver({ tonic: 'A', mode: 'aeolian' as ModeName })
    const line = en.improviseHint('A Aeolian', 'A', a.pentatonic!.kind, a.careful, null)
    expect(line).toContain('A minor pentatonic')
    expect(line).toContain('B and F')
    expect(line).toContain('not wrong notes')
    expect(fr.improviseHint('La éolien', 'La', a.pentatonic!.kind, a.careful, null))
      .toContain('pentatonique mineure de La')
  })

  it('warns, in prose, that the safe shape is the colourless one', () => {
    const a = improviseOver({ tonic: 'E', mode: 'mixolydian' as ModeName })
    const line = en.improviseHint('E Mixolydian', 'E', a.pentatonic!.kind, a.careful, a.characteristic)
    expect(line).toContain('D is the note that makes this E Mixolydian')
    expect(line).toContain('colourless')
  })

  it('still says something useful where there is no pentatonic', () => {
    const line = en.improviseHint('B Locrian', 'B', null, [], null)
    expect(line).toContain('every note lit here fits')
    expect(line).not.toContain('pentatonic')
  })
})
