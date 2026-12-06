/**
 * The whole library as one file.
 *
 * Everything Distonic keeps lives in this browser and nowhere else, which is
 * the point — but it also means a cleared cache takes the lot, and a song
 * pasted on a laptop is not on a phone. Until sync exists (and as the fallback
 * for when it is down), a file the user holds is the answer.
 *
 * Plain JSON on purpose. It is greppable, diffable, and readable without this
 * app ever running again — the same reasoning as the notes export.
 */

import { loadNotes, type Note } from './notes'
import { asArray, guarded, wellFormedNote, wellFormedSong } from './schema'
import { MAX_SONGS, loadPrefs, loadSongs, notifyLibraryChanged, replaceSongs, type Prefs, type StoredSong } from './storage'

const FORMAT = 'harmony.library'
const VERSION = 1

export interface Backup {
  format: typeof FORMAT
  version: number
  exported: string
  songs: StoredSong[]
  notes: Note[]
  prefs: Prefs
}

export function exportLibrary(): Backup {
  return {
    format: FORMAT,
    version: VERSION,
    exported: new Date().toISOString(),
    songs: loadSongs(),
    notes: loadNotes(),
    prefs: loadPrefs(),
  }
}

export interface ImportResult {
  songsAdded: number
  songsSkipped: number
  notesAdded: number
  notesSkipped: number
}

export class ImportError extends Error {}

/**
 * Merge a backup into what is already here. Never replace.
 *
 * Importing on a device that already has songs is the ordinary case, not the
 * exception — that is what "I set this up on my laptop too" looks like — and a
 * restore that silently wiped the library it was merged into would be the
 * worst bug this file could have. Anything already present by id is left
 * exactly as it is; the file loses ties rather than winning them.
 */
export function importLibrary(raw: unknown): ImportResult {
  const backup = raw as Partial<Backup>
  if (!backup || typeof backup !== 'object' || backup.format !== FORMAT)
    throw new ImportError('That is not a Distonic library file.')
  if (typeof backup.version !== 'number' || backup.version > VERSION)
    throw new ImportError(
      `That file was written by a newer version of Distonic (v${String(backup.version)}).`,
    )

  const result: ImportResult = { songsAdded: 0, songsSkipped: 0, notesAdded: 0, notesSkipped: 0 }

  /*
    Everything is decided in memory first and written as one document per
    store (R08): songs once, notes once, and a notes failure puts the songs
    back. A count is claimed only for what is on disk when this returns.
  */
  const before = loadSongs()
  const existingSongs = new Set(before.map((s) => s.id))
  const incoming: StoredSong[] = []
  for (const candidate of asArray(backup.songs)) {
    const song = guarded(() => wellFormedSong(candidate))
    if (!song) continue
    if (existingSongs.has(song.id)) {
      result.songsSkipped += 1
      continue
    }
    incoming.push({ ...song, updatedAt: Date.now() })
    existingSongs.add(song.id)
  }
  if (before.length + incoming.length > MAX_SONGS)
    throw new ImportError(`That would be more than ${MAX_SONGS} songs. Nothing was imported.`)

  // Notes are merged through their own store rather than by rewriting the key,
  // so a malformed file cannot take the existing ones with it.
  const current = loadNotes()
  const seen = new Set(current.map((n) => n.id))
  const merged = [...current]
  for (const candidate of asArray(backup.notes)) {
    const note = guarded(() => wellFormedNote(candidate))
    if (!note) continue
    if (seen.has(note.id)) {
      result.notesSkipped += 1
      continue
    }
    merged.push(note)
    seen.add(note.id)
    result.notesAdded += 1
  }
  const refused = () => new ImportError('Nothing was imported: this browser refused to store it (storage full or blocked). Export what you have, free some space, and try again.')
  // Sync hears about the import once, when the whole of it is in (L04).
  if (incoming.length > 0) {
    if (!replaceSongs([...incoming, ...before], { notify: false }).ok) throw refused()
  }
  if (result.notesAdded > 0 && !writeNotes(merged)) {
    // The songs went in a moment ago; take them back out so the file is all or nothing.
    if (incoming.length > 0) replaceSongs(before, { notify: false })
    throw refused()
  }
  result.songsAdded = incoming.length
  if (incoming.length > 0 || result.notesAdded > 0) notifyLibraryChanged()

  // Preferences are deliberately not restored. Orientation, tuning and theory
  // level are properties of where you are sitting, not of the library — and
  // importing on a phone should not hand it a layout chosen for a desktop.
  return result
}

/** notes.ts owns its key; this is the one write it does not expose. True if it happened. */
function writeNotes(notes: Note[]): boolean {
  try {
    localStorage.setItem('harmony.notes.v1', JSON.stringify(notes))
    return true
  } catch {
    return false
  }
}

/** Hand the library to the browser as a download — the way out when storage is failing (R08). */
export function downloadLibrary(): void {
  const blob = new Blob([JSON.stringify(exportLibrary(), null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = backupFilename()
  a.click()
  URL.revokeObjectURL(a.href)
}

export function backupFilename(): string {
  return `harmony-library-${new Date().toISOString().slice(0, 10)}.json`
}
