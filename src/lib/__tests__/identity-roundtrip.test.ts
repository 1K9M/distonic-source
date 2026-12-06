import { beforeEach, describe, expect, it } from 'vitest'
import { exportLibrary, importLibrary } from '../backup'
import { anchorForChord, loadNotes, putNote, resolveNotes } from '../notes'
import { flattenChords, parseSong } from '../parser'
import { wellFormedSong } from '../schema'
import { fingerprint, loadSongs, rememberSong, replaceSongs, songKeyFor } from '../storage'

/*
  Phase 82, P2. The review's reproduction: the chord cache that lets an
  edited sheet stay the same song was dropped by the schema on every read,
  so after a reload an edit made a new song and its notes vanished.
*/

const SHEET = '[Verse]\nAm  F  C  G\nAm  F  C  G\n\n[Chorus]\nF  G  Am  Am\nF  G  C  C'
const EDITED = '[Verse]\nAm  F  C  G\nAm  F  C  E\n\n[Chorus]\nF  G  Am  Am\nF  G  C  C'
const symbols = (s: string) => flattenChords(parseSong(s)).map((o) => o.symbol)

beforeEach(() => localStorage.clear())

describe('save → reload → edit keeps the song and its notes (P2)', () => {
  it('the chord cache survives a reload', () => {
    rememberSong(SHEET, 'Placeholder', undefined, undefined, undefined, symbols(SHEET))
    const [song] = loadSongs()
    expect(song.chords).toEqual(symbols(SHEET))
  })

  it('an edited sheet, after a reload, is still the same song, and its note resolves', () => {
    const kept = rememberSong(SHEET, 'Placeholder', undefined, undefined, undefined, symbols(SHEET))
    const key = kept[0].songKey!
    const occ = flattenChords(parseSong(SHEET))
    putNote(key, 'Placeholder', anchorForChord(occ, 2), 'lorem ipsum')

    // "Reload": everything comes back through the schema from storage.
    const reloaded = loadSongs()
    const editedKey = songKeyFor(symbols(EDITED), reloaded, fingerprint(EDITED))
    expect(editedKey).toBe(key)
    const notes = loadNotes().filter((n) => n.songKey === editedKey)
    expect(notes).toHaveLength(1)
    const [r] = resolveNotes(notes, flattenChords(parseSong(EDITED)))
    expect(r.index).toBe(2)
  })

  it('an existing note key is never recomputed from the new normalisation', () => {
    const legacy = { id: 's1', title: 'Wonderwall (Live)', sheet: SHEET, savedAt: 1, songKey: 'id:wonderwall', chords: symbols(SHEET) }
    replaceSongs([legacy])
    expect(loadSongs()[0].songKey).toBe('id:wonderwall')
  })

  it('keeps the new publishing fields, and drops a malformed one alone', () => {
    const token = 'A'.repeat(43)
    const s = wellFormedSong({
      id: 's1', title: 'T', sheet: SHEET, savedAt: 1, chords: ['Am', 'F'], artist: 'Band',
      galleryEntryId: 'abcdefgh', publishState: 'stale', publishRevision: 3, editToken: token, remixOf: 'hjkmnpqr',
    })
    expect(s).toMatchObject({ artist: 'Band', galleryEntryId: 'abcdefgh', publishState: 'stale', publishRevision: 3, editToken: token, remixOf: 'hjkmnpqr', chords: ['Am', 'F'] })
    const bad = wellFormedSong({ id: 's1', title: 'T', sheet: SHEET, savedAt: 1, chords: 'Am F', publishState: 'live', editToken: 'short', galleryEntryId: '../../x' })
    expect(bad).not.toBeNull()
    expect(bad).not.toHaveProperty('chords')
    expect(bad).not.toHaveProperty('publishState')
    expect(bad).not.toHaveProperty('editToken')
    expect(bad).not.toHaveProperty('galleryEntryId')
  })

  it('backup and import carry the chord cache and the publishing fields', () => {
    const token = 'b'.repeat(43)
    replaceSongs([{ id: 's1', title: 'T', artist: 'Band', sheet: SHEET, savedAt: 1, chords: symbols(SHEET), galleryEntryId: 'abcdefgh', publishState: 'published', publishRevision: 1, editToken: token }])
    const file = JSON.parse(JSON.stringify(exportLibrary()))
    localStorage.clear()
    importLibrary(file)
    expect(loadSongs()[0]).toMatchObject({ artist: 'Band', chords: symbols(SHEET), galleryEntryId: 'abcdefgh', publishState: 'published', editToken: token })
  })
})
