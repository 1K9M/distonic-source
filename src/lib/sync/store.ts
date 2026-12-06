/**
 * The library on this device, as one document the merge can take and give
 * back — and the tombstones, which are the only new thing stored.
 *
 * Reading goes through `storage.ts` and `notes.ts` like everything else.
 * Writing sets the two existing keys whole, the way `backup.ts` already does
 * for notes, because a merged library replaces the local one entirely and a
 * song-by-song write could be interrupted halfway.
 *
 * Tombstones live under their own key. `storage.ts` and `notes.ts` record one
 * on every delete whether or not sync is on: a deletion made before sync was
 * enabled still has to win against the copy on the other device, and the
 * cost of recording it is one small object nobody reads until then.
 */

import { loadNotes, type Note } from '../notes'
import { loadSongs, type StoredSong } from '../storage'
import type { LibraryStore } from './client'
import type { LibraryDoc } from './merge'

const SONGS_KEY = 'harmony.songs.v1'
const NOTES_KEY = 'harmony.notes.v1'
const DELETED_KEY = 'harmony.sync.deleted.v1'

export function loadTombstones(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DELETED_KEY)
    const v = raw ? (JSON.parse(raw) as unknown) : {}
    return v && typeof v === 'object' ? (v as Record<string, number>) : {}
  } catch {
    return {}
  }
}

function writeTombstones(t: Record<string, number>): void {
  try {
    localStorage.setItem(DELETED_KEY, JSON.stringify(t))
  } catch {
    /* quota, private mode */
  }
}

/** Called by the delete paths in storage.ts and notes.ts. */
export function recordDeletion(id: string, at = Date.now()): void {
  recordDeletions([id], at)
}

/** Many at once, one write. */
export function recordDeletions(ids: string[], at = Date.now()): void {
  const t = loadTombstones()
  for (const id of ids) t[id] = at
  writeTombstones(t)
}

export function localStore(): LibraryStore {
  return {
    read(): LibraryDoc {
      return {
        format: 'harmony.library',
        version: 1,
        songs: loadSongs(),
        notes: loadNotes(),
        deleted: loadTombstones(),
      }
    },
    write(doc: LibraryDoc): boolean {
      // All three keys or none (L05): a refusal part-way is undone, and the
      // caller hears about it instead of a library that is half the merge.
      const keys = [SONGS_KEY, NOTES_KEY, DELETED_KEY]
      const values = [JSON.stringify(doc.songs satisfies StoredSong[]), JSON.stringify(doc.notes satisfies Note[]), JSON.stringify(doc.deleted)]
      const before = keys.map((k) => {
        try {
          return localStorage.getItem(k)
        } catch {
          return null
        }
      })
      try {
        keys.forEach((k, i) => localStorage.setItem(k, values[i]))
        return true
      } catch {
        try {
          keys.forEach((k, i) => (before[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, before[i])))
        } catch {
          /* the browser refused the undo too; the next read validates whatever is there (R09) */
        }
        return false
      }
    },
  }
}
