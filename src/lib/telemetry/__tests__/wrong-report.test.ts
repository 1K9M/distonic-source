import { afterEach, describe, expect, it } from 'vitest'
import { parseSong } from '../../parser'
import { MAX_REPORT_BYTES, MAX_SHEET_BYTES, profile, sendWrongReport } from '../report'

/*
  R11: the Wrong? report is a thing a person pressed a button for, and the
  button said "sent" before anything had been sent. Now it waits for the
  answer, and only a 204 is "sent". The attachment is bounded by what the
  server takes on the wire — serialised bytes, not characters — and a sheet
  that will not fit is dropped from the report and said so, rather than
  the whole report failing.
*/
const had = globalThis.fetch
afterEach(() => {
  globalThis.fetch = had
})
const answer = (status: number | 'offline') => {
  const seen: { url: string; bytes: number; body: unknown }[] = []
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const body = String(init.body)
    seen.push({ url, bytes: new TextEncoder().encode(body).length, body: JSON.parse(body) })
    if (status === 'offline') throw new TypeError('Failed to fetch')
    return new Response(null, { status })
  }) as typeof fetch
  return seen
}
const UG = '[Verse]\nAm F C G\nlorem ipsum'
const base = { correction: 'D minor', chords: 'Am F C G', profile: profile(UG, parseSong(UG), ['Am']), key: 'A minor', confidence: 0.5, locale: 'en' }

describe('sending a Wrong? report', () => {
  it('is sent only on a 204', async () => {
    for (const [status, want] of [[204, 'sent'], [401, 'failed'], [429, 'failed'], [500, 'failed'], ['offline', 'failed']] as const) {
      answer(status)
      expect((await sendWrongReport(base, UG, true)).status, String(status)).toBe(want)
    }
  })

  it('carries a sheet of exactly 64 KiB, and drops one whose serialised form would not fit', async () => {
    let seen = answer(204)
    const exact = 'A'.repeat(MAX_SHEET_BYTES)
    let r = await sendWrongReport(base, exact, true)
    expect(r).toEqual({ status: 'sent', attached: true })
    expect((seen[0].body as { sheet: string }).sheet).toHaveLength(MAX_SHEET_BYTES)
    expect(seen[0].bytes).toBeLessThanOrEqual(MAX_REPORT_BYTES)
    // Escape-heavy: every byte becomes two on the wire, and the whole would exceed the cap.
    seen = answer(204)
    const escapes = '\n'.repeat(MAX_SHEET_BYTES - 100)
    r = await sendWrongReport(base, escapes, true)
    expect(r).toEqual({ status: 'sent', attached: false })
    expect((seen[0].body as { sheet: string }).sheet).toBe('')
    expect(seen[0].bytes).toBeLessThanOrEqual(MAX_REPORT_BYTES)
    // Multi-byte text counts in bytes, not characters.
    seen = answer(204)
    const wide = 'é'.repeat(MAX_SHEET_BYTES - 10)
    r = await sendWrongReport(base, wide, true)
    expect(r.attached).toBe(false)
  })

  it('the report itself goes out, with the correction, when the box is not ticked', async () => {
    const seen = answer(204)
    const r = await sendWrongReport(base, UG, false)
    expect(r).toEqual({ status: 'sent', attached: false })
    expect((seen[0].body as { correction: string; sheet: string })).toMatchObject({ correction: 'D minor', sheet: '' })
    expect(seen[0].url).toBe('/report')
  })
})
