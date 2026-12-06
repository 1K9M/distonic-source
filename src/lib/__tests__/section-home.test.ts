import { describe, expect, it } from 'vitest'
import { detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'

// D485: the home the first-chord rule settles on is the home the sections are read against.
const HOTEL = '[Intro]\nBm  F#  A  E\nG  D  Em  F#\n[Verse]\nBm  F#  A  E\nG  D  Em  F#\nBm  F#  A  E\nG  D  Em  F#\n[Chorus]\nG  D  F#  Bm\nG  D  Em  F#'

describe('home and its sections agree', () => {
  it('Hotel California: home B Aeolian, and every section that does not modulate is read in it', () => {
    const k = detectKeys(flattenChords(parseSong(HOTEL)))
    expect(`${k.home.tonic} ${k.home.mode}`).toBe('B aeolian')
    for (const s of k.sections) expect(`${s.centre.tonic} ${s.centre.mode}`, s.name).toBe('B aeolian')
  })

  it('a section is in another key only when it is marked a modulation', () => {
    for (const sheet of [HOTEL, '[Verse]\nC Am F G\nC Am F C\n[Bridge]\nEb Cm Ab Bb\nEb Cm Ab Eb\n[Chorus]\nC F G C', '[Verse]\nD C G G\nD C G G\n[Chorus]\nC D G G\nC D G G']) {
      const k = detectKeys(flattenChords(parseSong(sheet)))
      for (const s of k.sections)
        if (!s.isModulation) expect(`${s.centre.tonic} ${s.centre.mode}`).toBe(`${k.home.tonic} ${k.home.mode}`)
    }
  })
})
