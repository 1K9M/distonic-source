import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { findAmbiguousSpans } from '../ambiguity'
import { findMoments } from '../interest'
import { centreForSection, detectKey, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'
import { markPivots } from '../pivot'
import { songFacts, summarise, type SongFact } from '../summary'

function brief(sheet: string) {
  const occ = flattenChords(parseSong(sheet))
  const keys = detectKeys(occ)
  const chords = markPivots(analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex)))
  const moments = findMoments(
    chords,
    findAmbiguousSpans(occ, (w) => ({ candidates: detectKey(w).all })),
  )
  const facts = songFacts(chords, keys, moments)
  return { facts, text: summarise(facts), kinds: facts.map((f) => f.kind) }
}

const PLAIN = `[Verse]\nC   G   Am  F\nC   G   Am  F\n[Chorus]\nF   C   G   C\nF   C   G   C`
const BORROWED = `[Verse]\nAm  F   C   G\nAm  F   E7  Am\n[Chorus]\nF   G   Am  Fm\nF   G   C   C`
const MODULATING = `[Verse]\nC   Am  F   G\nC   Am  F   G\n[Bridge]\nEb  Bb  Cm  Ab\nEb  Bb  Ab  Bb`

describe('the song in a paragraph', () => {
  it('names the key and the sections', () => {
    const b = brief(BORROWED)
    expect(b.kinds).toContain('home')
    expect(b.kinds).toContain('structure')
    expect(b.text).toMatch(/A Aeolian/)
    expect(b.text.toLowerCase()).toMatch(/verse/)
  })

  it('names one device and one click when nothing departs from the key (A3)', () => {
    // A I-V-vi-IV loop is genuinely unremarkable; the summary no longer says
    // "nothing happens" but names the one chord that defines the mode and
    // asks the reader to click it — a concrete observation and a prompt.
    const b = brief(PLAIN)
    expect(b.kinds).toContain('plain')
    expect(b.kinds).not.toContain('moments')
    expect(b.text).not.toMatch(/not the harmony/)
    expect(b.text).toMatch(/Click G/) // the dominant, present in the sheet
    expect(b.text).toMatch(/\bG\b.*home/i)
  })

  it('a decisive key says throughout; an undecided one says possible alternative reading and never throughout (A4)', () => {
    const sure = brief(PLAIN)
    expect(sure.text).toMatch(/throughout/)
    expect(sure.text).not.toMatch(/possible alternative/i)
    // Four chords shared by a major key and its relative minor, ending nowhere: the detector cannot be decisive.
    const undecided = brief('[Verse]\nAm  F  C  G\nAm  F  C  G\n[Chorus]\nF  C  G  Am\nF  C  G  Am')
    const home = undecided.facts.find((f) => f.kind === 'home')
    if (home && 'sure' in home && !home.sure) {
      expect(undecided.text).toMatch(/possible alternative reading: /i)
      expect(undecided.text).not.toMatch(/throughout/)
    }
  })

  it('the worked example (G dorian) names its major IV and asks for the click', () => {
    const DORIAN = `[Intro]\nGm  C  Gm  C\n[Verse]\nGm  C  Gm  C\nGm  C  Dm  Gm\n[Chorus]\nGm  C  Gm  C`
    const b = brief(DORIAN)
    expect(b.text).toMatch(/Dorian/)
    expect(b.text).toMatch(/\bC\b/)
    expect(b.text).toMatch(/Click C/)
  })

  it('does not count an ambiguous reading as something worth a second look', () => {
    // The moments rail flags I-V-vi-IV as sitting between a major and its
    // relative minor, and is right to. It is not a reason to open a brief.
    const moments = brief(PLAIN).facts.find((f: SongFact) => f.kind === 'moments')
    expect(moments).toBeUndefined()
  })

  it('reports a modulation and where it goes', () => {
    const b = brief(MODULATING)
    const mod = b.facts.find((f): f is Extract<SongFact, { kind: 'modulates' }> => f.kind === 'modulates')
    expect(mod?.to[0].name.toLowerCase()).toBe('bridge')
    expect(b.text).toMatch(/does not stay there/)
  })

  it('names each interesting chord once, however often it is flagged', () => {
    const b = brief(BORROWED)
    const m = b.facts.find((f): f is Extract<SongFact, { kind: 'moments' }> => f.kind === 'moments')
    const symbols = m?.top.map((t) => t.symbol) ?? []
    expect(symbols.length).toBe(new Set(symbols).size)
  })

  it('says when the chords are not deciding major or minor', () => {
    const b = brief(`[Riff]\nE5  G5  A5  E5\nE5  G5  D5  A5`)
    expect(b.kinds).toContain('noThirds')
    expect(b.text).toMatch(/decided by the melody/)
  })

  it('never puts a pasted word in the summary', () => {
    // The brief reads section names, chords and keys. The words someone pasted
    // are not summarised, quoted, or used — and this is the test that keeps it
    // that way as the composer grows.
    const words = ['zarquon', 'blivet', 'frobnicate', 'wibble', 'grommet']
    const sheet = `[Verse]\nAm        F         C         G\n${words.join(' ')} and more`
    const { text } = brief(sheet)
    for (const w of words) expect(text.toLowerCase(), w).not.toContain(w)
  })

  it('returns nothing for nothing', () => {
    expect(songFacts([], { global: {} as never, home: { tonic: 'C', mode: 'ionian' }, homeConfidence: 0, sections: [] }, [])).toEqual([])
    expect(summarise([])).toBe('')
  })
})
