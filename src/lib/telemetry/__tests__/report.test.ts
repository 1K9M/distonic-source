import { afterEach, describe, expect, it } from 'vitest'
import { parseSong } from '../../parser'
import { type Report, MAX_SHEET_BYTES, profile, reportAnalysis, reportError, reportWrong, setSender, httpSender, takeTimings, timed } from '../report'

/*
  Recording must never reach the app: the sender is swapped for a list and
  every path is checked for what it puts there — and for what it refuses to.
  Since Stage A the thing it must refuse is the sheet: no automatic report
  carries a line of it, and the Wrong? report carries it only when asked.
*/

const sent: Report[] = []
setSender((r) => sent.push(r))
afterEach(() => {
  sent.length = 0
  takeTimings()
})

const UG = `[Verse]
Am    F     C     G
lorem ipsum dolor sit`
const CHORDPRO = `{title: x}
[Am]lorem [F]ipsum [C]dolor [G]sit`

describe('the profile', () => {
  it('describes an Ultimate Guitar sheet by shape', () => {
    const song = parseSong(UG)
    const p = profile(UG, song, ['Am', 'F', 'C', 'G'])
    expect(p).toEqual({ bytes: UG.length, lines: 1, chords: 4, distinct: 4, sections: 1, format: 'ug', hasLyrics: true, warnings: 0 })
  })

  it('tells ChordPro apart, and counts distinct chords', () => {
    const song = parseSong(CHORDPRO)
    const p = profile(CHORDPRO, song, ['Am', 'F', 'C', 'Am'])
    expect(p.format).toBe('chordpro')
    expect(p.distinct).toBe(3)
  })

  it('says unknown when nothing parsed', () => {
    const p = profile('just words', parseSong('just words'), [])
    expect(p.format).toBe('unknown')
    expect(p.chords).toBe(0)
  })
})

describe('timings', () => {
  it('keeps the last reading per stage and clears on take', () => {
    expect(timed('parse', () => 42)).toBe(42)
    timed('analyse', () => {})
    const t = takeTimings()
    expect(t.parse).toBeGreaterThanOrEqual(0)
    expect(t.analyse).toBeGreaterThanOrEqual(0)
    expect(t.detect).toBeUndefined()
    expect(takeTimings()).toEqual({})
  })

  it('records the time even when the stage throws', () => {
    expect(() => timed('parse', () => { throw new Error('x') })).toThrow('x')
    expect(takeTimings().parse).toBeGreaterThanOrEqual(0)
  })
})

describe('reporting', () => {
  const base = { profile: profile(UG, parseSong(UG), ['Am']), timings: {}, key: 'A minor', confidence: 0.5, locale: 'en' }
  const noSheetText = (r: Report) => {
    const json = JSON.stringify(r)
    expect(json).not.toContain('lorem')
    expect(json).not.toMatch(/Am\s+F\s+C\s+G/)
    expect(json).not.toContain('[Verse]')
  }

  it('sends the profile and timings, and not one word of the sheet', () => {
    reportAnalysis({ ...base })
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ kind: 'analysis', key: 'A minor', locale: 'en' })
    expect(sent[0]).not.toHaveProperty('sheet')
    noSheetText(sent[0])
  })

  it('sends nothing for a paste with nothing in it', () => {
    reportAnalysis({ ...base, profile: { ...base.profile, chords: 0, lines: 0 } })
    expect(sent).toEqual([])
  })

  it('an error report goes through the same sender, as built (D533)', () => {
    reportError({ kind: 'error', source: 'error', name: 'TypeError', frames: ['index-abc.js:1:2'], build: 'dev', route: '/' })
    expect(sent[0]).toEqual({ kind: 'error', source: 'error', name: 'TypeError', frames: ['index-abc.js:1:2'], build: 'dev', route: '/' })
  })

  it('the Wrong? report carries the sheet only when the box is ticked, and only if it fits', () => {
    const r = { correction: 'D minor', chords: 'Am F C G', profile: base.profile, key: 'A minor', confidence: 0.5, locale: 'en' }
    reportWrong(r, UG, false)
    expect(sent[0]).toMatchObject({ kind: 'report', correction: 'D minor', sheet: '' })
    // The chord symbols are the report, as they always were; the words are not.
    expect(JSON.stringify(sent[0])).not.toContain('lorem')
    expect(JSON.stringify(sent[0])).not.toContain('[Verse]')
    reportWrong(r, UG, true)
    expect((sent[1] as { sheet: string }).sheet).toBe(UG)
    reportWrong(r, 'x'.repeat(MAX_SHEET_BYTES + 1), true)
    expect((sent[2] as { sheet: string }).sheet).toBe('')
  })

  it('the real sender never throws, even with no fetch at all', () => {
    const had = globalThis.fetch
    // @ts-expect-error — taking it away on purpose
    delete globalThis.fetch
    try {
      expect(() => httpSender({ kind: 'error', source: 'error', name: 'Error', frames: [], build: 'dev', route: '/' })).not.toThrow()
    } finally {
      globalThis.fetch = had
    }
  })

  it('the real sender posts a Wrong? report to /report, an error to /errors and everything else to /telemetry', () => {
    const calls: string[] = []
    const had = globalThis.fetch
    globalThis.fetch = ((url: string) => {
      calls.push(url)
      return Promise.resolve(new Response(null, { status: 204 }))
    }) as typeof fetch
    try {
      httpSender({ ...base, kind: 'analysis' })
      httpSender({ kind: 'report', correction: '', chords: '', sheet: '', profile: base.profile, key: null, confidence: null, locale: 'en' })
      httpSender({ kind: 'error', source: 'rejection', name: 'Error', frames: [], build: 'dev', route: '/g/:id' })
      expect(calls).toEqual(['/telemetry', '/report', '/errors'])
    } finally {
      globalThis.fetch = had
    }
  })
})
