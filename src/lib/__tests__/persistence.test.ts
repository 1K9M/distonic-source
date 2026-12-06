import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ImportError, importLibrary } from '../backup'
import { loadNotes } from '../notes'
import { MAX_SONGS, PERSIST_FAILED, lastWrite, loadSongs, retryLastWrite, saveSong, type StoredSong } from '../storage'

/*
  R08: a save that did not happen must not say it did. Storage is made to
  refuse — quota, or disabled outright — and every path is checked for
  what it claims, what it kept in memory, and what is still on disk.
*/
const song = (id: string, sheet = 'Am F C G'): StoredSong => ({ id, title: id, sheet, savedAt: 1, updatedAt: 1 })
const realSetItem = localStorage.setItem.bind(localStorage)

/** jsdom's localStorage is an object with own methods; stub the instance, not the prototype. */
function stubSetItem(fn: (k: string, v: string) => void) {
  Object.defineProperty(localStorage, 'setItem', { value: fn, configurable: true, writable: true })
}
function refuseWrites(kind: 'quota' | 'disabled') {
  stubSetItem(() => {
    throw new DOMException(kind === 'quota' ? 'exceeded' : 'denied', kind === 'quota' ? 'QuotaExceededError' : 'SecurityError')
  })
}
function allowWrites() {
  stubSetItem(realSetItem)
}

beforeEach(() => {
  allowWrites()
  localStorage.clear()
})
afterEach(allowWrites)

describe('a save that storage refuses', () => {
  for (const kind of ['quota', 'disabled'] as const) {
    it(`${kind}: reports failure, keeps the edit in memory, leaves what was stored untouched, fires no change event`, () => {
      saveSong(song('kept'))
      const before = localStorage.getItem('harmony.songs.v1')
      let changed = 0
      let failed = 0
      window.addEventListener('harmony:library-changed', () => changed++)
      window.addEventListener(PERSIST_FAILED, () => failed++)
      refuseWrites(kind)
      const next = saveSong(song('new'))
      expect(next.map((s) => s.id)).toEqual(['new', 'kept']) // the edit lives on in memory
      expect(lastWrite().ok).toBe(false)
      expect(localStorage.getItem('harmony.songs.v1')).toBe(before) // and not on disk
      expect(loadSongs().map((s) => s.id)).toEqual(['kept'])
      expect(changed).toBe(0)
      expect(failed).toBe(1)
    })
  }

  it('retry after storage comes back persists what was held, and it survives a reload', () => {
    refuseWrites('quota')
    saveSong(song('held'))
    expect(lastWrite().ok).toBe(false)
    allowWrites()
    expect(retryLastWrite().ok).toBe(true)
    expect(loadSongs().map((s) => s.id)).toEqual(['held'])
  })

  it('refuses a new song at capacity rather than silently dropping one', () => {
    localStorage.setItem('harmony.songs.v1', JSON.stringify(Array.from({ length: MAX_SONGS }, (_, i) => song(`s${i}`))))
    const next = saveSong(song('one-too-many'))
    expect(lastWrite()).toEqual({ ok: false, reason: 'full' })
    expect(next).toHaveLength(MAX_SONGS)
    expect(loadSongs().some((s) => s.id === 'one-too-many')).toBe(false)
    expect(loadSongs().some((s) => s.id === 's0')).toBe(true) // nothing evicted
    // An existing song may still be updated at capacity.
    saveSong({ ...song('s0'), sheet: 'Dm G C' })
    expect(lastWrite().ok).toBe(true)
  })
})

describe('an import that storage refuses', () => {
  const file = (songs: StoredSong[], notes: unknown[] = []) => ({ format: 'harmony.library', version: 1, songs, notes })

  it('claims nothing and imports nothing', () => {
    saveSong(song('kept'))
    refuseWrites('quota')
    expect(() => importLibrary(file([song('a'), song('b')]))).toThrow(ImportError)
    allowWrites()
    expect(loadSongs().map((s) => s.id)).toEqual(['kept'])
  })

  it('counts only what was committed, and rolls songs back when the notes write fails', () => {
    saveSong(song('kept'))
    let writes = 0
    stubSetItem((k, v) => {
      writes++
      if (k === 'harmony.notes.v1') throw new DOMException('exceeded', 'QuotaExceededError')
      realSetItem(k, v)
    })
    const note = { id: 'n1', songKey: 'k', songTitle: 't', anchor: { kind: 'chord', symbol: 'Am', section: 'V', before: [], after: [], ordinal: 0 }, text: 'x', createdAt: 1, updatedAt: 1 }
    expect(() => importLibrary(file([song('a')], [note]))).toThrow(ImportError)
    allowWrites()
    expect(loadSongs().map((s) => s.id)).toEqual(['kept'])
    expect(loadNotes()).toEqual([])
    expect(writes).toBeGreaterThanOrEqual(2)
  })
})
