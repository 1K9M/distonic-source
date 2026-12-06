/**
 * Everything the browser is keeping for you.
 *
 * The saved songs, which one is open, and the notes written across all of
 * them. These were three unrelated `useState` calls plus a bare effect that
 * loaded songs on mount, with `setSongs(deleteSong(id))` spelled out at four
 * call sites — a pattern that works only because every storage function
 * happens to return the new list, which nothing said out loud.
 *
 * What is deliberately *not* here is saving. `explicitSave` needs the sheet,
 * the key override and the chord symbols, and pulling those in would make this
 * hook depend on the whole song. The collection is the concept; deciding what
 * belongs in it is the caller's business. `adopt` is the seam: hand it the
 * list a save returned and it becomes the library, with the newest entry open.
 */

import { useCallback, useEffect, useState } from 'react'
import { deleteNote, loadNotes, putNote, type Note } from '../lib/notes'
import { deleteSong, loadSongs, renameSong, type StoredSong } from '../lib/storage'

export interface Library {
  songs: StoredSong[]
  /** Which saved song the editor is showing, if any. */
  currentId: string | null
  notes: Note[]

  /** Take the list a save returned, and open its newest entry. */
  adopt: (songs: StoredSong[]) => void
  open: (id: string | null) => void
  rename: (id: string, title: string) => void
  remove: (id: string) => void
  /** Re-read both from storage — after an import, which rewrites them. */
  reload: () => void

  writeNote: (...args: Parameters<typeof putNote>) => void
  removeNote: (id: string) => void
}

export function useLibrary(): Library {
  const [songs, setSongs] = useState<StoredSong[]>([])
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Note[]>(loadNotes)

  useEffect(() => setSongs(loadSongs()), [])

  const adopt = useCallback((next: StoredSong[]) => {
    setSongs(next)
    // The entry just written is the one at the front — pointing at it is what
    // makes "kept automatically" visible rather than merely true.
    setCurrentId(next[0]?.id ?? null)
  }, [])

  const reload = useCallback(() => {
    setSongs(loadSongs())
    setNotes(loadNotes())
  }, [])

  return {
    songs,
    currentId,
    notes,
    adopt,
    open: useCallback((id: string | null) => setCurrentId(id), []),
    rename: useCallback((id, title) => setSongs(renameSong(id, title)), []),
    remove: useCallback((id: string) => setSongs(deleteSong(id)), []),
    reload,
    writeNote: useCallback((...args) => setNotes(putNote(...args)), []),
    removeNote: useCallback((id: string) => setNotes(deleteNote(id)), []),
  }
}
