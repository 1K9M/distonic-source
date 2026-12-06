import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../../App'
import { loadNotes } from '../notes'
import { loadPrefs, loadSongs } from '../storage'
import { recoverable } from '../schema'

/*
  R09: whatever is in localStorage — another app's leftovers, a half-written
  value, a hand edit — the library loads, nothing throws, the bad value is
  kept where it can be exported, and the store is never rewritten as empty
  just because it could not be read.
*/
const BAD = ['{}', 'null', '[null]', '[{"id":"a"}]', '[{"id":"a","title":"t","sheet":5,"savedAt":1}]', '[{"id":"a","title":"t","sheet":"C","savedAt":"x"}]', '"a string"', '[1,2]', 'not json at all', '[{"id":"n","anchor":"Am","text":1}]']
const KEYS = ['harmony.songs.v1', 'harmony.notes.v1', 'harmony.prefs.v1']

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('malformed stored data', () => {
  for (const key of KEYS) {
    it(`${key}: every bad value loads as nothing, is preserved, and is not rewritten`, () => {
      for (const bad of BAD) {
        localStorage.clear()
        localStorage.setItem(key, bad)
        expect(() => loadSongs(), `${key} ${bad}`).not.toThrow()
        expect(() => loadNotes(), `${key} ${bad}`).not.toThrow()
        expect(() => loadPrefs(), `${key} ${bad}`).not.toThrow()
        expect(localStorage.getItem(key), `${key} ${bad} rewritten`).toBe(bad)
        const prefs = loadPrefs()
        expect(typeof prefs.tuningId).toBe('string')
        expect(typeof prefs.orientation).toBe('string')
      }
    })
  }

  it('keeps the good records when only some are bad, and says what was set aside', () => {
    const good = { id: 'ok', title: 'ok', sheet: 'Am F', savedAt: 1 }
    localStorage.setItem('harmony.songs.v1', JSON.stringify([null, { id: 'bad', sheet: 7 }, good]))
    expect(loadSongs().map((s) => s.id)).toEqual(['ok'])
    const r = recoverable()
    expect(r.map((x) => x.key)).toEqual(['harmony.songs.v1'])
    expect(r[0].raw).toContain('"bad"')
  })

  it('the app renders and offers recovery over a broken library', async () => {
    localStorage.setItem('harmony.songs.v1', '{}')
    localStorage.setItem('harmony.notes.v1', '[null]')
    localStorage.setItem('harmony.prefs.v1', '"x"')
    render(<App />)
    expect(await screen.findByLabelText(/paste your chords/i)).toBeInTheDocument()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/could not be read/i)
    expect(screen.getByRole('button', { name: /export/i })).toBeInTheDocument()
    // Nothing was overwritten by rendering.
    expect(localStorage.getItem('harmony.songs.v1')).toBe('{}')
    expect(localStorage.getItem('harmony.notes.v1')).toBe('[null]')
  })
})
