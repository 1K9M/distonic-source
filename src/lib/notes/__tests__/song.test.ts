/**
 * D531: a song that never leaves its key still gets something said about it —
 * the progression it keeps returning to — and "from the key" is said once.
 * Charts are chord progressions only.
 */
import { describe, expect, it } from 'vitest'
import { buildPayload } from '../../../../liner/payload.ts'
import { checkNotes } from '../checks.ts'
import { writeNotes } from '../compose.ts'
import EN from '../pools/en.json'
import ES from '../pools/es.json'
import FR from '../pools/fr.json'
import JA from '../pools/ja.json'
import PT from '../pools/pt.json'
import { baseNumeral, mainProgression } from '../song.ts'
import type { Pools } from '../types.ts'

const pools = EN as unknown as Pools
const payload = (chords: string) => buildPayload({ title: '', artist: null, chords, key_override: null })
const write = (chords: string, p: Pools = pools) => writeNotes(payload(chords), p)

const IN_KEY = `[Intro]
Cm Cm7 Cm
[Verse]
Cm Ab Bb Cm
Gm Ab Bb Cm
Gm Ab Bb Cm
[Chorus]
AbM7 Bb Cm
AbM7 Bb6 Cm
[Bridge]
Ab Bb Cm
Ab Bb Cm`

describe('the main progression', () => {
  it('compares chords by numeral, not colour, and names them plainly', () => {
    const m = mainProgression(payload(IN_KEY))!
    expect(m.chords.map((c) => c.symbol)).toEqual(['Ab', 'Bb', 'Cm'])
    expect(m.times).toBe(7)
  })
  it('is not claimed for a song with no loop that carries it', () => {
    expect(mainProgression(payload('[Verse]\nC Dm Em F\nG Am Bdim C\n[Chorus]\nF G C Am\nDm E Am G'))).toBeNull()
  })
  it('needs at least three plays', () => {
    expect(mainProgression(payload('[Verse]\nC G Am F\nC G Am F'))).toBeNull()
  })
  it('keeps what a numeral says and drops only its colour and bass', () => {
    expect(baseNumeral('bVImaj7')).toBe('bVI')
    expect(baseNumeral('V7/vi')).toBe('V/vi')
    expect(baseNumeral('V/G#')).toBe('V')
    expect(baseNumeral('subV/v')).toBe('subV/v')
  })
})

describe('the notes of a song that stays in its key', () => {
  it('say the progression and what its chords do', () => {
    const n = write(IN_KEY)
    expect(n.song).toContain('Ab–Bb–Cm (♭VI–♭VII–i)')
    expect(n.song).toContain('Cm is home base')
    expect(n.song).toContain('Bb is the chord that pulls back toward home')
  })
  it('say "from the key" once, for all of them', () => {
    const n = write(IN_KEY)
    expect(n.sections).toEqual([])
    expect(n.inside).toHaveLength(1)
    expect(n.inside[0].clause).toBe('Every chord in the song is from the key.')
    expect(n.inside[0].covers).toEqual(['verse', 'chorus', 'bridge'])
  })
  it('pass every check', () => {
    const p = payload(IN_KEY)
    expect(checkNotes(writeNotes(p, pools), p, pools)).toEqual([])
  })
  it('do not take a power chord for a number', () => {
    const p = payload('[Verse]\nE C# G#5\nE C# G#5\nE C# G#5\nE C# G#5')
    expect(checkNotes(writeNotes(p, pools), p, pools).filter((f) => /digits/.test(f.detail))).toEqual([])
  })
  it('name a chord a loop visits twice only once', () => {
    const n = write('[Verse]\nG C G D\nG C G D\nG C G D\nG C G D')
    expect(n.song).toContain('G–C–G–D')
    expect(n.song!.match(/G is home base/g)).toHaveLength(1)
  })
})

describe('sections in a song that also leaves its key', () => {
  const chart = `[Intro]\nC F C F\n[Verse]\nC E F Fm\nC E F Fm\n[Bridge]\nAm G Am G\n[Coda]\nF G C F`
  it('name the in-key sections in one line and keep the others', () => {
    const n = write(chart)
    expect(n.inside).toHaveLength(1)
    expect(n.inside[0].clause).toMatch(/stay inside the key/)
    expect(n.sections.map((s) => s.section)).toContain('verse')
  })
  it('leave one in-key section its own sentence, chords named', () => {
    const n = write('[Intro]\nC F C F\n[Verse]\nC E F Fm\nC E F Fm')
    expect(n.inside).toHaveLength(1)
    expect(n.inside[0].clause).toContain('C and F')
  })
})

describe('in every language', () => {
  for (const [lang, pool] of Object.entries({ fr: FR, es: ES, pt: PT, ja: JA }) as [string, unknown][]) {
    it(`${lang}: says the line and the fold, and passes the checks`, () => {
      const p = payload(IN_KEY)
      const n = writeNotes(p, pool as Pools)
      expect(n.song).toContain('Ab–Bb–Cm')
      expect(n.song).not.toMatch(/\{|\}|undefined| is /)
      expect(n.inside).toHaveLength(1)
      expect(checkNotes(n, p, pool as Pools)).toEqual([])
    })
  }
})

describe('slash chords', () => {
  it('say the third, not whichever tone is listed second', () => {
    const plain = write('[Verse]\nAm Dm E Am\nAm Dm E Am')
    const slash = write('[Verse]\nAm Dm E/G# Am\nAm Dm E/G# Am')
    expect(plain.sections[0].text).toContain('G♯')
    expect(slash.sections[0].text).toContain('G♯, a semitone under A')
    expect(slash.sections[0].text).not.toContain('whole tone under A')
  })
})
