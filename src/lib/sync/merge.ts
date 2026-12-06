/**
 * Two copies of a library become one. Last write wins, per song, per note.
 *
 * Not a CRDT and not a per-field merge: for every id, whichever side wrote it
 * most recently wins outright. That is enough for one person's library across
 * their own devices, which is the only case this serves.
 *
 * Tombstones are the one thing blob-level last-write-wins cannot do without.
 * With no record of a deletion, a song deleted on the phone is put back by the
 * laptop's next push, forever, and the reader learns that delete does not
 * mean delete. A tombstone is just a record whose timestamp competes; it wins
 * against an older copy and loses to a newer edit, like anything else.
 *
 * Ties go to the local side. A device never silently loses its own newest
 * edit to a copy with the same clock reading, and equal timestamps are rare
 * enough that which way they fall does not otherwise matter.
 */

import type { Note } from '../notes'
import type { StoredSong } from '../storage'
import { guarded, wellFormedNote, wellFormedSong } from '../schema'

export interface LibraryDoc {
  format: 'harmony.library'
  version: 1
  songs: StoredSong[]
  notes: Note[]
  /** id → when it was deleted, ms since epoch. */
  deleted: Record<string, number>
}

/** After this a tombstone has done its work on every device that syncs. */
export const TOMBSTONE_DAYS = 90

export interface MergeResult {
  merged: LibraryDoc
  /** The local copy is not what `merged` is: write it. */
  changedLocal: boolean
  /** The remote copy is not what `merged` is: push it. */
  changedRemote: boolean
}

const songStamp = (s: StoredSong) => s.updatedAt ?? s.savedAt
const noteStamp = (n: Note) => n.updatedAt

function pickRecords<T extends { id: string }>(
  local: T[],
  remote: T[],
  stamp: (t: T) => number,
  tombstones: Record<string, number>,
): T[] {
  const out = new Map<string, T>()
  const byId = (xs: T[]) => new Map(xs.map((x) => [x.id, x]))
  const L = byId(local)
  const R = byId(remote)
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(id)
    const r = R.get(id)
    // Local wins ties: `>=` on the local side, `>` on the remote.
    const winner = l && r ? (stamp(l) >= stamp(r) ? l : r) : (l ?? r)!
    const dead = tombstones[id]
    if (dead !== undefined && dead >= stamp(winner)) continue
    out.set(id, winner)
  }
  return [...out.values()]
}

function isEmptyDoc(d: LibraryDoc): boolean {
  return d.songs.length === 0 && d.notes.length === 0 && Object.keys(d.deleted).length === 0
}

export function emptyLibrary(): LibraryDoc {
  return { format: 'harmony.library', version: 1, songs: [], notes: [], deleted: {} }
}

/**
 * Merge, and say which sides moved.
 *
 * `now` is a parameter so tombstone expiry is testable without a clock.
 */
export function mergeLibraries(local: LibraryDoc, remote: LibraryDoc | null, now = Date.now()): MergeResult {
  const other = remote ?? emptyLibrary()

  // Tombstones: the later deletion of each id, minus the ones old enough to
  // have been applied everywhere.
  const deleted: Record<string, number> = {}
  const horizon = now - TOMBSTONE_DAYS * 86_400_000
  for (const src of [local.deleted, other.deleted])
    for (const [id, at] of Object.entries(src))
      if (typeof at === 'number' && at > horizon && (deleted[id] ?? 0) < at) deleted[id] = at

  const merged: LibraryDoc = {
    format: 'harmony.library',
    version: 1,
    songs: pickRecords(local.songs, other.songs, songStamp, deleted),
    notes: pickRecords(local.notes, other.notes, noteStamp, deleted),
    deleted,
  }

  return {
    merged,
    changedLocal: !sameDoc(merged, local),
    changedRemote: remote === null ? !isEmptyDoc(merged) : !sameDoc(merged, remote),
  }
}

/** Equality that does not care about array order. */
export function sameDoc(a: LibraryDoc, b: LibraryDoc): boolean {
  const key = (d: LibraryDoc) =>
    JSON.stringify({
      s: [...d.songs].sort((x, y) => x.id.localeCompare(y.id)),
      n: [...d.notes].sort((x, y) => x.id.localeCompare(y.id)),
      d: Object.entries(d.deleted).sort(([x], [y]) => x.localeCompare(y)),
    })
  return key(a) === key(b)
}

/**
 * What came out of an envelope, checked before it is trusted as a library.
 *
 * The same validators as import and storage (R09, L05): every record must
 * be well-formed, or the whole envelope is refused and the local library is
 * not touched. Dropping a bad record quietly would mean the next push
 * deletes it everywhere — a refusal is loud, and reversible.
 */
export function asLibrary(value: unknown): LibraryDoc | null {
  const v = value as Partial<LibraryDoc> | null
  if (!v || v.format !== 'harmony.library' || v.version !== 1) return null
  if (!Array.isArray(v.songs) || !Array.isArray(v.notes)) return null
  if (v.deleted !== undefined && (typeof v.deleted !== 'object' || v.deleted === null || Array.isArray(v.deleted))) return null
  const songs: StoredSong[] = []
  for (const s of v.songs) {
    const song = guarded(() => wellFormedSong(s))
    if (!song) return null
    songs.push(song)
  }
  const notes: Note[] = []
  for (const n of v.notes) {
    const note = guarded(() => wellFormedNote(n))
    if (!note) return null
    notes.push(note)
  }
  const deleted: Record<string, number> = {}
  for (const [id, at] of Object.entries(v.deleted ?? {})) {
    if (typeof at !== 'number' || !Number.isFinite(at)) return null
    deleted[id] = at
  }
  return { format: 'harmony.library', version: 1, songs, notes, deleted }
}
