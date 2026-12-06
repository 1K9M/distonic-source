import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { importLibrary } from '../backup'
import { LIBRARY_CHANGED, forgetEverything, loadSongs, saveSong } from '../storage'
import { loadTombstones, localStore } from '../sync/store'

/*
  L04: every committed write tells sync, through one path, and a bulk
  operation tells it once when it is done — not per row, and not at all when
  nothing was written.
*/

const NOTE = { id: 'n1', songKey: 'k', songTitle: 'A song', anchor: { kind: 'chord', symbol: 'Am', section: 'Verse', before: [], after: [], ordinal: 0 }, text: 'x', createdAt: 1, updatedAt: 1 }
const SONG = { id: 's1', title: 'x', sheet: '[Verse]\nAm  F', savedAt: 5, updatedAt: 5 }

let events = 0
const count = () => events++
beforeEach(() => {
  localStorage.clear()
  events = 0
  window.addEventListener(LIBRARY_CHANGED, count)
})
afterEach(() => window.removeEventListener(LIBRARY_CHANGED, count))

describe('bulk writes notify sync once (L04)', () => {
  it('forgetting everything: one event, tombstones for every song and note', () => {
    saveSong(SONG)
    saveSong({ ...SONG, id: 's2', title: 'y' })
    localStorage.setItem('harmony.notes.v1', JSON.stringify([NOTE]))
    events = 0
    expect(forgetEverything()).toEqual({ songs: 2, notes: 1 })
    expect(events).toBe(1)
    expect(Object.keys(loadTombstones()).sort()).toEqual(['n1', 's1', 's2'])
    expect(loadSongs()).toEqual([])
  })

  it('forgetting an empty library says nothing', () => {
    expect(forgetEverything()).toEqual({ songs: 0, notes: 0 })
    expect(events).toBe(0)
  })

  it('importing notes only: one event', () => {
    importLibrary({ format: 'harmony.library', version: 1, songs: [], notes: [NOTE] })
    expect(events).toBe(1)
  })

  it('importing songs and notes: one event, after both are in', () => {
    importLibrary({ format: 'harmony.library', version: 1, songs: [SONG], notes: [NOTE] })
    expect(events).toBe(1)
  })

  it('a refused import says nothing', () => {
    const real = localStorage.setItem.bind(localStorage)
    Object.defineProperty(localStorage, 'setItem', {
      configurable: true,
      value: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    })
    try {
      expect(() => importLibrary({ format: 'harmony.library', version: 1, songs: [SONG], notes: [NOTE] })).toThrow()
    } finally {
      Object.defineProperty(localStorage, 'setItem', { configurable: true, value: real })
    }
    expect(events).toBe(0)
  })
})

describe('the sync store commits the library atomically (L05)', () => {
  it('a failure on the second write leaves every key as it was', () => {
    saveSong(SONG)
    localStorage.setItem('harmony.notes.v1', JSON.stringify([NOTE]))
    localStorage.setItem('harmony.sync.deleted.v1', JSON.stringify({ old: 1 }))
    const before = { s: localStorage.getItem('harmony.songs.v1'), n: localStorage.getItem('harmony.notes.v1'), d: localStorage.getItem('harmony.sync.deleted.v1') }
    const real = localStorage.setItem.bind(localStorage)
    let writes = 0
    Object.defineProperty(localStorage, 'setItem', {
      configurable: true,
      value: (k: string, v: string) => {
        if (++writes === 2) throw new DOMException('full', 'QuotaExceededError')
        real(k, v)
      },
    })
    let ok: boolean
    try {
      ok = localStore().write({ format: 'harmony.library', version: 1, songs: [{ ...SONG, id: 's9' }], notes: [], deleted: { gone: 2 } })
    } finally {
      Object.defineProperty(localStorage, 'setItem', { configurable: true, value: real })
    }
    expect(ok).toBe(false)
    expect(localStorage.getItem('harmony.songs.v1')).toBe(before.s)
    expect(localStorage.getItem('harmony.notes.v1')).toBe(before.n)
    expect(localStorage.getItem('harmony.sync.deleted.v1')).toBe(before.d)
  })
})
