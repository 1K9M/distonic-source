import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { centreLabel, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'

/**
 * Every misdetection anyone reported, kept and re-run.
 *
 * The corpus benchmark scores agreement with an annotation across 150 songs.
 * It cannot tell you the app called a ii-V-I by its relative minor on the one
 * song a tester actually cared about — and that is the report that arrives.
 * This turns each of those into a file.
 *
 * Two states, and the second is the useful one:
 *
 *   fixed      the engine gets it right; a test fails if that stops being true
 *   known-gap  it still gets it wrong; counted, not failed — but promoted
 *              loudly if it ever starts passing
 *
 * A backlog you can measure beats a backlog you can remember. Fixing key
 * detection will flip several of these at once, and this is what will notice.
 */

interface Fixture {
  id: string
  note: string
  sheet: string
  expect: { key?: string }
  status: 'fixed' | 'known-gap'
}

const DIR = join(process.cwd(), 'fixtures', 'misdetections')

const fixtures: Fixture[] = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as Fixture)

function detectedKey(sheet: string): string {
  return centreLabel(detectKeys(flattenChords(parseSong(sheet))).home)
}

describe('reported misdetections', () => {
  it('has fixtures to run at all', () => {
    // A guard against the directory being renamed and this file quietly
    // passing over an empty list forever.
    expect(fixtures.length).toBeGreaterThan(0)
  })

  it('never contains lyrics', () => {
    // Same rule as the rest of the module. A report that arrives with words in
    // it gets them stripped before it becomes a fixture; this is the check.
    for (const f of fixtures) {
      const words = f.sheet.split(/\s+/).filter((w) => /^[a-z]{3,}$/.test(w))
      expect(words, `${f.id} looks like it contains lyrics`).toEqual([])
    }
  })

  for (const f of fixtures.filter((x) => x.status === 'fixed')) {
    it(`stays fixed: ${f.id}`, () => {
      if (f.expect.key) expect(detectedKey(f.sheet), f.note).toBe(f.expect.key)
    })
  }

  it('reports how many known gaps are still open', () => {
    const gaps = fixtures.filter((f) => f.status === 'known-gap')
    const nowPassing = gaps.filter(
      (f) => f.expect.key && detectedKey(f.sheet) === f.expect.key,
    )
    /*
      This is the one that earns the format. A known gap that starts passing is
      progress nobody would otherwise notice — and leaving it marked as a gap
      means the next person believes it is still broken. Promote it to `fixed`
      so it becomes a regression test.
    */
    expect(
      nowPassing.map((f) => f.id),
      'these known gaps now pass — set their status to "fixed"',
    ).toEqual([])
  })
})
