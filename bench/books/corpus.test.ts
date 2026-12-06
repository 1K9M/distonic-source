import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { kindOf, loadFixtures, problems, type Fixture } from './validate'

/**
 * The corpus scaffold, checked before there is a corpus.
 *
 * Two things worth having a test for. The validator has to actually reject a
 * bad fixture — a validator that passes everything is worse than none, because
 * it makes the next hundred fixtures feel checked. And every fixture on disk
 * has to satisfy it, which is vacuously true today and the whole point
 * tomorrow.
 */

const BOOKS = import.meta.dirname
const example = JSON.parse(readFileSync(join(BOOKS, 'example.json'), 'utf8')) as Fixture

describe('the book-corpus scaffold', () => {
  it('accepts the schema example', () => {
    expect(problems(example)).toEqual([])
  })

  it('rejects a key outside the twelve pitch classes', () => {
    expect(problems({ ...example, truth: { ...example.truth, song_key: { pc: 14, mode: 'ionian' } } }))
      .toContain('song_key: pc 14 out of range')
  })

  it('rejects a relationship the engine has no name for', () => {
    const f = structuredClone(example)
    f.truth.chords![0].relationship = 'backdoor_ii_V'
    expect(problems(f).join(' ')).toMatch(/relationship "backdoor_ii_V" not in schema/)
  })

  it('rejects a why-category invented in passing', () => {
    /*
      The vocabulary grows one commit at a time on purpose: its growth is the
      record of what the phrasebook could not say, and a category added
      silently mid-extraction loses that.
    */
    const f = structuredClone(example)
    f.truth.chords![1].why = 'sounds_nice'
    expect(problems(f).join(' ')).toMatch(/why "sounds_nice" not in schema/)
  })

  it('rejects a chord attached to a section that does not exist', () => {
    const f = structuredClone(example)
    f.truth.chords![0].section = 'Coda'
    expect(problems(f).join(' ')).toMatch(/section "Coda" is not one of the declared sections/)
  })

  it('holds every fixture on disk to the same rules', () => {
    for (const f of loadFixtures()) expect(problems(f), f.id).toEqual([])
  })

  it('knows video evidence from published, and checks the radar block', () => {
    const video: Fixture = {
      ...structuredClone(example),
      sources: [{ ref: 'Chan, "A breakdown" (YouTube, 2024)', url: 'https://www.youtube.com/watch?v=abcdefghijk', kind: 'video' }],
      radar: { song_key: 'a|b', video_ids: ['abcdefghijk'], generated: '2026-09-27', dropped: { sheet_error: 1 } },
    }
    expect(problems(video)).toEqual([])
    expect(kindOf(video)).toBe('video')
    expect(kindOf(example)).toBe('published')
    expect(kindOf({ ...video, sources: [...video.sources, { ref: 'A book' }] })).toBe('published')
    expect(problems({ ...video, radar: { ...video.radar!, video_ids: ['not an id'] } })).toContain('radar: video_ids missing or malformed')
    expect(problems({ ...video, sources: [{ ref: 'x', kind: 'podcast' as never }] })).toContain('source "x": kind "podcast" not in schema')
    const src = structuredClone(video)
    src.truth.chords = [{ ...(src.truth.chords ?? [])[0], src: 3 }]
    expect(problems(src)).toContain('src 3 does not name one of the 1 sources')
  })
})
