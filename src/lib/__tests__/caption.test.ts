import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { caption, captionText, plainPhrase, showcaseClause } from '../caption'
import { flattenChords, parseSong } from '../parser'
import { pickShowcaseChord } from '../showcase'
import type { ModeName } from '../types'

const MINOR = { tonic: 'B', mode: 'aeolian' as ModeName }
const MAJOR = { tonic: 'C', mode: 'ionian' as ModeName }
const chordsOf = (line: string, centre = MAJOR) => analyseSong(flattenChords(parseSong('[Verse]\n' + line)), () => centre)
const input = (line: string, centre = MAJOR) => ({
  title: 'A Song', artist: 'Someone', url: 'https://distonic.app/g/abcdefgh/a-song-someone', centre,
  showcase: pickShowcaseChord(chordsOf(line, centre))!,
})

describe('the three lines under a clip', () => {
  it('names a borrowed chord and where it came from', () => {
    expect(showcaseClause(input('Bm F# A E', MINOR).showcase)).toBe('the F# is a V borrowed from B Ionian')
  })

  it('names a secondary dominant and what it pulls toward', () => {
    expect(showcaseClause(input('C A7 Dm G').showcase)).toMatch(/^the A7 is a V\/ii, pulling toward the ii$/)
  })

  it('has a sentence for the rare chord and for the IV', () => {
    expect(showcaseClause(input('C G Am F C G Am F Em C').showcase)).toBe('the Em is the one chord it barely uses')
    expect(showcaseClause(input('C G Am F').showcase)).toBe('the F is the IV, the chord that opens it up')
  })

  it('one plain phrase per role', () => {
    expect(plainPhrase(input('Bm F# A E', MINOR).showcase)).toBe("a major chord that isn't in the key")
    expect(plainPhrase(input('C Bb F C').showcase)).toBe('a chord borrowed from the parallel minor')
    expect(plainPhrase(input('C A7 Dm G').showcase)).toBe('a chord that points at the next chord')
    expect(plainPhrase(input('C F Fm C').showcase)).toBe('a minor chord where a major one should be')
    const chords = chordsOf('C F G C Am')
    const pivot = { ...chords[3], pivot: { from: MAJOR, to: { tonic: 'A', mode: 'aeolian' as ModeName }, fromNumeral: 'I', toNumeral: 'bIII', direct: false } }
    expect(plainPhrase({ chord: pivot, reason: 'pivot' })).toBe('the chord that changes the key')
    expect(plainPhrase(input('C G Am F C G Am F Em C').showcase)).toBe('the chord it plays only once')
    expect(plainPhrase(input('C G Am F').showcase)).toBe('the chord the chorus leans on')
  })

  it('the Hotel California fixture produces exactly the hook', () => {
    const line = '[Intro]\nBm  F#  A  E\nG  D  Em  F#'
    const showcase = pickShowcaseChord(analyseSong(flattenChords(parseSong(line)), () => MINOR))!
    const c = caption({ title: 'Hotel California', artist: 'Eagles', url: 'https://distonic.app/g/mJCikTBL/hotel-california-eagles', centre: MINOR, showcase })
    expect(c.title).toBe("Hotel California is in B minor, but the chord that makes it work is F# — a major chord that isn't in the key. I mapped the whole song.")
    expect(c.x.length).toBeLessThanOrEqual(200)
    expect(c.tagline).toBe('Hotel California, every chord explained')
    expect(c.tagline.length).toBeLessThanOrEqual(60)
  })

  it('writes title, x, tagline, alt and link, in that order, from the song name and the chord alone', () => {
    const text = captionText(input('Bm F# A E', MINOR))
    expect(text.split('\n').slice(0, 5).map((l) => l.split(':')[0])).toEqual(['Title', 'X', 'PH', 'Alt', 'Link'])
    expect(text).toContain('Distonic map of A Song (B Aeolian): hovering F# lights up')
    expect(text).toContain('Link:  https://distonic.app/g/abcdefgh/a-song-someone')
  })
})
