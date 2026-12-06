import { describe, expect, it } from 'vitest'
import type { Note } from '../../notes'
import type { StoredSong } from '../../storage'
import { type LibraryDoc, TOMBSTONE_DAYS, asLibrary, emptyLibrary, mergeLibraries } from '../merge'

const song = (id: string, updatedAt: number, sheet = '[V]\nAm  F'): StoredSong => ({
  id, title: id, sheet, savedAt: updatedAt, updatedAt,
})
const note = (id: string, updatedAt: number, text = 'lorem'): Note => ({
  id, songKey: 'k', songTitle: 't', anchor: { kind: 'chord', symbol: 'Am', section: '', before: [], after: [], ordinal: 0 }, text, createdAt: 1, updatedAt,
})
const doc = (p: Partial<LibraryDoc>): LibraryDoc => ({ ...emptyLibrary(), ...p })
const NOW = 1_000_000_000_000
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).sort()

describe('last write wins, per record', () => {
  it('takes the newer copy of a song from either side', () => {
    const r = mergeLibraries(
      doc({ songs: [song('a', 10, 'old'), song('b', 30, 'mine')] }),
      doc({ songs: [song('a', 20, 'theirs'), song('b', 25, 'stale')] }),
      NOW,
    )
    expect(r.merged.songs.find((s) => s.id === 'a')?.sheet).toBe('theirs')
    expect(r.merged.songs.find((s) => s.id === 'b')?.sheet).toBe('mine')
    expect(r.changedLocal).toBe(true)
    expect(r.changedRemote).toBe(true)
  })

  it('keeps what only one side has', () => {
    const r = mergeLibraries(doc({ songs: [song('a', 1)] }), doc({ songs: [song('b', 1)] }), NOW)
    expect(ids(r.merged.songs)).toEqual(['a', 'b'])
  })

  it('gives a tie to the local side', () => {
    const r = mergeLibraries(doc({ songs: [song('a', 5, 'local')] }), doc({ songs: [song('a', 5, 'remote')] }), NOW)
    expect(r.merged.songs[0].sheet).toBe('local')
    expect(r.changedLocal).toBe(false)
    expect(r.changedRemote).toBe(true)
  })

  it('reads updatedAt as savedAt for a song saved before sync existed', () => {
    const legacy = { id: 'a', title: 'a', sheet: 'x', savedAt: 50 } as StoredSong
    const r = mergeLibraries(doc({ songs: [legacy] }), doc({ songs: [song('a', 40, 'older')] }), NOW)
    expect(r.merged.songs[0].sheet).toBe('x')
  })

  it('merges notes the same way', () => {
    const r = mergeLibraries(doc({ notes: [note('n', 1, 'old')] }), doc({ notes: [note('n', 2, 'new')] }), NOW)
    expect(r.merged.notes[0].text).toBe('new')
  })
})

describe('tombstones', () => {
  // Real clock values: a tombstone older than ninety days is expired by
  // design, and a timestamp of "20" is fifty-six years old.
  const T = (secondsAgo: number) => NOW - secondsAgo * 1000

  it('a deletion beats an older copy from the other side', () => {
    const r = mergeLibraries(doc({ deleted: { a: T(10) } }), doc({ songs: [song('a', T(20))] }), NOW)
    expect(r.merged.songs).toEqual([])
    expect(r.merged.deleted).toEqual({ a: T(10) })
    expect(r.changedRemote).toBe(true)
  })

  it('a newer edit beats an older deletion', () => {
    const r = mergeLibraries(doc({ deleted: { a: T(20) } }), doc({ songs: [song('a', T(10))] }), NOW)
    expect(ids(r.merged.songs)).toEqual(['a'])
    expect(r.changedLocal).toBe(true)
  })

  it('keeps the later of two deletions of the same id', () => {
    const r = mergeLibraries(doc({ deleted: { a: T(30) } }), doc({ deleted: { a: T(10) } }), NOW)
    expect(r.merged.deleted).toEqual({ a: T(10) })
  })

  it('applies to notes as well as songs', () => {
    const r = mergeLibraries(doc({ deleted: { n: T(5) } }), doc({ notes: [note('n', T(6))] }), NOW)
    expect(r.merged.notes).toEqual([])
  })

  it('expires after ninety days', () => {
    const old = NOW - (TOMBSTONE_DAYS + 1) * 86_400_000
    const fresh = NOW - (TOMBSTONE_DAYS - 1) * 86_400_000
    const r = mergeLibraries(doc({ deleted: { stale: old, live: fresh } }), null, NOW)
    expect(r.merged.deleted).toEqual({ live: fresh })
  })
})

describe('what moved', () => {
  it('reports nothing to do when both sides already agree, in any order', () => {
    const l = doc({ songs: [song('a', 1), song('b', 2)] })
    const r = doc({ songs: [song('b', 2), song('a', 1)] })
    const m = mergeLibraries(l, r, NOW)
    expect(m.changedLocal).toBe(false)
    expect(m.changedRemote).toBe(false)
  })

  it('with no remote copy yet, pushes only if there is something to push', () => {
    expect(mergeLibraries(emptyLibrary(), null, NOW).changedRemote).toBe(false)
    expect(mergeLibraries(doc({ songs: [song('a', 1)] }), null, NOW).changedRemote).toBe(true)
  })

  it('never carries preferences', () => {
    const m = mergeLibraries(doc({ songs: [song('a', 1)] }), null, NOW)
    expect(Object.keys(m.merged).sort()).toEqual(['deleted', 'format', 'notes', 'songs', 'version'])
  })
})

describe('trusting what came out of an envelope', () => {
  it('accepts a well-formed library, through the same validators as import and storage (L05)', () => {
    const lib = asLibrary({
      format: 'harmony.library', version: 1,
      songs: [{ ...song('a', 1), extra: 'dropped' }],
      notes: [note('n', 1)],
      deleted: { z: 1 },
    })
    expect(lib && ids(lib.songs)).toEqual(['a'])
    expect(lib && Object.keys(lib.songs[0])).not.toContain('extra')
    expect(lib && ids(lib.notes)).toEqual(['n'])
    expect(lib?.deleted).toEqual({ z: 1 })
  })

  it('refuses the whole envelope when one record is malformed, rather than quietly dropping it (L05)', () => {
    const good = { format: 'harmony.library', version: 1, songs: [song('a', 1)], notes: [note('n', 1)], deleted: {} }
    expect(asLibrary(good)).not.toBeNull()
    expect(asLibrary({ ...good, songs: [song('a', 1), { id: 'b' }] })).toBeNull()
    expect(asLibrary({ ...good, songs: [song('a', 1), null] })).toBeNull()
    expect(asLibrary({ ...good, songs: [song('a', 1, '')] })).toBeNull()
    expect(asLibrary({ ...good, notes: [note('n', 1), { id: 'm' }] })).toBeNull()
    expect(asLibrary({ ...good, notes: [{ ...note('n', 1), anchor: { ordinal: 0 } }] })).toBeNull()
    expect(asLibrary({ ...good, deleted: { z: 'yesterday' } })).toBeNull()
    expect(asLibrary({ ...good, deleted: { z: 1, y: null } })).toBeNull()
  })

  it('refuses anything that is not a library', () => {
    expect(asLibrary(null)).toBeNull()
    expect(asLibrary({ format: 'harmony.library', version: 2, songs: [], notes: [] })).toBeNull()
    expect(asLibrary({ format: 'harmony.library', version: 1, songs: 'no', notes: [] })).toBeNull()
    expect(asLibrary({ format: 'harmony.library', version: 1, songs: [], notes: [], deleted: 3 })).toBeNull()
  })
})
