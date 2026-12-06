import { beforeEach, describe, expect, it } from 'vitest'
import { flattenChords, parseSong } from '../parser'
import {
  anchorForChord,
  anchorForSection,
  deleteNote,
  exportNotesMarkdown,
  loadNotes,
  notesForSong,
  putNote,
  resolveAnchor,
  resolveNotes,
} from '../notes'

const SHEET = `[Verse]
C      Am     F      G
C      Am     Fm     C

[Chorus]
F      G      Em     Am
F      G      C      C`

const occ = (s: string) => flattenChords(parseSong(s))

describe('anchoring', () => {
  it('resolves to exactly where it was written in an unchanged sheet', () => {
    const o = occ(SHEET)
    for (let i = 0; i < o.length; i++) {
      expect(resolveAnchor(anchorForChord(o, i), o)).toBe(i)
    }
  })

  it('survives a full reparse of the same song', () => {
    const first = occ(SHEET)
    const a = anchorForChord(first, 6) // the borrowed Fm
    expect(first[6].symbol).toBe('Fm')
    // Parsed again from scratch, as happens on every load.
    const second = occ(SHEET)
    const found = resolveAnchor(a, second)
    expect(found).not.toBeNull()
    expect(second[found!].symbol).toBe('Fm')
  })

  it('survives reformatting that changes column spacing but not chords', () => {
    const o = occ(SHEET)
    const a = anchorForChord(o, 6)
    const reflowed = occ(SHEET.replace(/ +/g, ' '))
    const found = resolveAnchor(a, reflowed)
    expect(reflowed[found!].symbol).toBe('Fm')
    expect(reflowed[found!].sectionName).toBe('Verse')
  })

  it('does not move notes when a verse is appended', () => {
    const before = occ(SHEET)
    const anchors = before.map((_, i) => anchorForChord(before, i))
    const after = occ(`${SHEET}

[Verse 2]
C      Am     F      G
Ab     Bb     C      C`)
    anchors.forEach((a, i) => {
      expect(resolveAnchor(a, after)).toBe(i)
    })
  })

  it('follows notes when a verse is inserted above them', () => {
    const before = occ(SHEET)
    const a = anchorForChord(before, 6)
    const after = occ(`[Intro]
Dm     G      Dm     G

${SHEET}`)
    const found = resolveAnchor(a, after)
    expect(found).toBe(10) // shifted by the four new chords
    expect(after[found!].symbol).toBe('Fm')
  })

  it('picks the right one of two identical chords by their surroundings', () => {
    const o = occ(SHEET)
    // G appears three times. The one at index 3 is followed by C Am Fm.
    const a = anchorForChord(o, 3)
    expect(o[3].symbol).toBe('G')
    expect(resolveAnchor(a, o)).toBe(3)
    const b = anchorForChord(o, 9)
    expect(o[9].symbol).toBe('G')
    expect(resolveAnchor(b, o)).toBe(9)
  })

  it('never lands a note on a different chord than it was written on', () => {
    const o = occ(SHEET)
    const a = anchorForChord(o, 6) // Fm
    const withoutFm = occ(SHEET.replace('Fm', 'F '))
    // Fm is gone entirely: orphaned, not silently reattached to the nearest F.
    expect(resolveAnchor(a, withoutFm)).toBeNull()
  })

  it('tells two sections of the same name apart by what they play', () => {
    const sheet = `[Chorus]
F   G   C   C

[Verse]
Am  Dm  E   Am

[Chorus]
Ab  Bb  Eb  Eb`
    const o = occ(sheet)
    const first = anchorForSection(o, 0)
    const second = anchorForSection(o, 2)
    expect(resolveAnchor(first, o)).toBe(0)
    expect(resolveAnchor(second, o)).toBe(2)
  })
})

describe('resolveNotes', () => {
  beforeEach(() => localStorage.clear())

  it('reports whether each note stayed, moved, or orphaned', () => {
    const o = occ(SHEET)
    putNote('song', 'A song', anchorForChord(o, 6), 'the borrowed one')
    putNote('song', 'A song', anchorForChord(o, 0), 'home')

    const shifted = occ(`[Intro]\nDm  G\n\n${SHEET}`)
    const resolved = resolveNotes(notesForSong('song'), shifted)
    expect(resolved.every((r) => r.match === 'moved')).toBe(true)
    expect(resolved.every((r) => r.index !== null)).toBe(true)

    const gone = resolveNotes(notesForSong('song'), occ('[Verse]\nBb Eb Bb Eb'))
    expect(gone.every((r) => r.match === 'orphan')).toBe(true)
  })

  it('keeps an orphaned note rather than dropping it', () => {
    const o = occ(SHEET)
    putNote('song', 'A song', anchorForChord(o, 6), 'the borrowed one')
    const gone = resolveNotes(notesForSong('song'), occ('[Verse]\nBb Eb Bb Eb'))
    expect(gone).toHaveLength(1)
    expect(gone[0].text).toBe('the borrowed one')
    expect(gone[0].where).toMatch(/no longer/)
  })
})

describe('note storage', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips, edits in place, and lists newest first', () => {
    const o = occ(SHEET)
    putNote('song', 'A song', anchorForChord(o, 0), 'first')
    putNote('song', 'A song', anchorForChord(o, 6), 'second')
    expect(loadNotes()).toHaveLength(2)
    expect(loadNotes()[0].text).toBe('second')

    putNote('song', 'A song', anchorForChord(o, 0), 'first, revised')
    const all = loadNotes()
    expect(all).toHaveLength(2)
    expect(all[0].text).toBe('first, revised')
  })

  it('clearing the text removes the note', () => {
    const o = occ(SHEET)
    putNote('song', 'A song', anchorForChord(o, 0), 'first')
    putNote('song', 'A song', anchorForChord(o, 0), '   ')
    expect(loadNotes()).toHaveLength(0)
  })

  it('keeps songs separate', () => {
    const o = occ(SHEET)
    putNote('a', 'A', anchorForChord(o, 0), 'one')
    putNote('b', 'B', anchorForChord(o, 0), 'two')
    expect(notesForSong('a')).toHaveLength(1)
    expect(notesForSong('b')[0].text).toBe('two')
  })

  it('deletes by id', () => {
    const o = occ(SHEET)
    putNote('a', 'A', anchorForChord(o, 0), 'one')
    deleteNote(loadNotes()[0].id)
    expect(loadNotes()).toHaveLength(0)
  })

  it('exports plain Markdown that reads without the app', () => {
    const o = occ(SHEET)
    putNote('a', 'Song One', anchorForChord(o, 6), 'borrowed iv')
    putNote('a', 'Song One', anchorForSection(o, 1), 'lift here')
    const md = exportNotesMarkdown(loadNotes())
    expect(md).toContain('## Song One')
    expect(md).toContain('**Fm in Verse** — borrowed iv')
    expect(md).toContain('**Chorus** — lift here')
  })
})
