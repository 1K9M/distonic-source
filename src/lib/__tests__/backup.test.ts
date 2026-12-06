import { beforeEach, describe, expect, it } from 'vitest'
import { backupFilename, exportLibrary, ImportError, importLibrary } from '../backup'
import { loadNotes, putNote, type Anchor } from '../notes'
import { loadSongs, saveSong, savePrefs, loadPrefs } from '../storage'

const song = (id: string, sheet: string) => ({ id, title: id, sheet, savedAt: 1000 })
const anchor = (symbol: string): Anchor => ({
  kind: 'chord', symbol, section: 'Verse', before: [], after: [], ordinal: 0,
})

describe('the library as a file', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips songs and notes through an empty browser', () => {
    saveSong(song('a', 'Am F C G'))
    putNote('k', 'A song', anchor('Am'), 'the one that hangs')
    const file = exportLibrary()

    localStorage.clear()
    expect(loadSongs()).toHaveLength(0)

    const r = importLibrary(file)
    expect(r).toMatchObject({ songsAdded: 1, notesAdded: 1 })
    expect(loadSongs()[0].sheet).toBe('Am F C G')
    expect(loadNotes()[0].text).toBe('the one that hangs')
  })

  it('merges rather than replacing what is already here', () => {
    saveSong(song('a', 'Am F'))
    const file = exportLibrary()
    localStorage.clear()
    saveSong(song('b', 'C G'))

    importLibrary(file)
    expect(loadSongs().map((s) => s.id).sort()).toEqual(['a', 'b'])
  })

  it('leaves an existing copy alone rather than overwriting it', () => {
    saveSong(song('a', 'Am F'))
    const file = exportLibrary()
    localStorage.clear()
    saveSong(song('a', 'EDITED SINCE'))

    const r = importLibrary(file)
    expect(r.songsSkipped).toBe(1)
    expect(r.songsAdded).toBe(0)
    // The file loses ties. A restore that silently reverted an edit would be
    // the worst bug this feature could have.
    expect(loadSongs()[0].sheet).toBe('EDITED SINCE')
  })

  it('does not import a stranger', () => {
    expect(() => importLibrary({ format: 'something.else', version: 1 })).toThrow(ImportError)
    expect(() => importLibrary(null)).toThrow(ImportError)
    expect(() => importLibrary('nonsense')).toThrow(ImportError)
  })

  it('refuses a file from a newer version rather than guessing', () => {
    expect(() => importLibrary({ format: 'harmony.library', version: 99 })).toThrow(/newer version/)
  })

  it('survives a file with junk in the arrays', () => {
    saveSong(song('keep', 'Am'))
    const r = importLibrary({
      format: 'harmony.library',
      version: 1,
      songs: [null, { id: 'no-sheet' }, song('ok', 'C G')],
      notes: [null, { id: 'no-anchor' }],
    })
    expect(r.songsAdded).toBe(1)
    expect(loadSongs().map((s) => s.id).sort()).toEqual(['keep', 'ok'])
  })

  /*
    Fifty malformed files, none of which may do anything but throw ImportError
    or import what is well-formed. Every song and note that survives must be
    the shape the rest of the app reads — the parser gets a string, the notes
    index gets an anchor — and the library that was there before is intact.
  */
  it('survives fifty hostile files without crashing, corrupting, or importing a malformed record', () => {
    const keep = song('keep', 'Am F')
    saveSong(keep)
    putNote('k', 'keep', anchor('Am'), 'mine')
    const keptNoteId = loadNotes()[0].id
    const before = JSON.stringify([loadSongs(), loadNotes()])

    const base = { format: 'harmony.library', version: 1 }
    const bad: unknown[] = [
      null, undefined, 0, 'x', [], {}, { format: 'other' }, { ...base, version: 99 }, { ...base, version: 'one' },
      { ...base, songs: 'not an array' }, { ...base, songs: {} }, { ...base, songs: 42 }, { ...base, notes: 'nope' },
      { ...base, songs: [null, 1, 'str', [], true] },
      { ...base, songs: [{ id: 1, sheet: 'C', savedAt: 1 }] },
      { ...base, songs: [{ id: 'a', sheet: 5, savedAt: 1 }] },
      { ...base, songs: [{ id: 'a', sheet: { evil: true }, savedAt: 1 }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 'yesterday' }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: NaN }] },
      { ...base, songs: [{ id: 'a', sheet: '', savedAt: 1 }] },
      { ...base, songs: [{ id: '', sheet: 'C', savedAt: 1 }] },
      { ...base, songs: [{ id: 'x'.repeat(1000), sheet: 'C', savedAt: 1 }] },
      { ...base, songs: [{ id: 'a', sheet: 'C'.repeat(300_000), savedAt: 1 }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1, title: { toString: () => 'x' } }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1, centre: 'C major' }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1, centre: { tonic: 1, mode: null } }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1, identified: { source: [], confidence: '1' } }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1, constructor: { prototype: { x: 1 } } }] },
      { ...base, songs: [{ id: 'keep', sheet: 'HACKED', savedAt: 9 }] },
      { ...base, notes: [null, 1, 'x', []] },
      { ...base, notes: [{ id: 'n1' }] },
      { ...base, notes: [{ id: 'n1', anchor: 'Am', text: 't', songKey: 'k', createdAt: 1, updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n1', anchor: {}, text: 't', songKey: 'k', createdAt: 1, updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n1', anchor: { kind: 'bar' }, text: 't', songKey: 'k', createdAt: 1, updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n1', anchor: { kind: 'chord', before: 'not-array', after: 7 }, text: 't', songKey: 'k', createdAt: 1, updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n1', anchor: { kind: 'chord' }, text: 7, songKey: 'k', createdAt: 1, updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n1', anchor: { kind: 'chord' }, text: 't', songKey: 5, createdAt: 1, updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n1', anchor: { kind: 'chord' }, text: 't', songKey: 'k', createdAt: 'x', updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n1', anchor: { kind: 'chord' }, text: 'x'.repeat(50_000), songKey: 'k', createdAt: 1, updatedAt: 1 }] },
      { ...base, notes: [{ id: 'n-keep', anchor: { kind: 'chord' }, text: 'HACKED', songKey: 'k', createdAt: 1, updatedAt: 1 }] },
      { ...base, songs: new Array(3) },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1, get title() { throw new Error('getter') } }] },
      { ...base, songs: Object.create({ length: 1, 0: { id: 'proto', sheet: 'C', savedAt: 1 } }) },
      { ...base, prefs: { tuningId: 'evil', explainLevel: 'nine' } },
      { ...base, exported: 12345 },
      { format: ['harmony.library'], version: 1 },
      JSON.parse('{"format":"harmony.library","version":1,"songs":[{"id":"a","sheet":"C","savedAt":1,"__proto__":{"x":1}}]}'),
      JSON.parse('{"format":"harmony.library","version":1,"__proto__":{"songs":[{"id":"proto2","sheet":"C","savedAt":1}]}}'),
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1e400 }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: -1 }] },
      { ...base, songs: [{ id: 'a', sheet: 'C', savedAt: 1, updatedAt: 'later' }] },
    ]
    expect(bad.length).toBeGreaterThanOrEqual(50)

    for (const [i, file] of bad.entries()) {
      try {
        importLibrary(file)
      } catch (e) {
        expect(e, `file ${i} threw something other than ImportError`).toBeInstanceOf(ImportError)
      }
      // Whatever came in, everything now stored is the shape the app reads.
      for (const s of loadSongs()) {
        expect(typeof s.id, `file ${i}`).toBe('string')
        expect(typeof s.sheet, `file ${i}`).toBe('string')
        expect(typeof s.savedAt, `file ${i}`).toBe('number')
        if (s.updatedAt !== undefined) expect(typeof s.updatedAt, `file ${i}`).toBe('number')
      }
      for (const n of loadNotes()) {
        expect(typeof n.text, `file ${i}`).toBe('string')
        expect(['chord', 'section'], `file ${i}`).toContain(n.anchor.kind)
        expect(Array.isArray(n.anchor.before), `file ${i}`).toBe(true)
      }
      localStorage.setItem('harmony.songs.v1', JSON.stringify(loadSongs().filter((s) => s.id === 'keep')))
      localStorage.setItem('harmony.notes.v1', JSON.stringify(loadNotes().filter((n) => n.id === keptNoteId)))
    }
    // The songs and notes that were there before are untouched, byte for byte.
    expect(JSON.stringify([loadSongs(), loadNotes()])).toBe(before)
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined()
  })

  it('does not carry preferences across devices', () => {
    savePrefs({ ...loadPrefs(), orientation: 'horizontal', tuningId: 'drop-c' })
    const file = exportLibrary()
    localStorage.clear()
    importLibrary(file)
    // Layout and tuning belong to the device you are sitting at.
    expect(loadPrefs().orientation).toBe('vertical')
    expect(loadPrefs().tuningId).toBe('e-standard')
  })

  it('names the file by the day it was written', () => {
    expect(backupFilename()).toMatch(/^harmony-library-\d{4}-\d{2}-\d{2}\.json$/)
  })
})
