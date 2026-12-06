import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLocale } from '../lib/i18n/useLocale'
import { libraryEntries, loadSongs, renameSong, rememberSong, saveSong, type StoredSong } from '../lib/storage'
import { SongLibrary } from './SongLibrary'

/*
  "We shouldn't be able to have two songs with the same name in the library."
  The library keeps every version — a re-paste, a corrected chord, a second
  transcription — and used to show each as its own row. One row per song now,
  and anything that would create a twin joins the song instead.
*/

const song = (id: string, title: string, savedAt: number, sheet = '[V]\nAm  F  C  G'): StoredSong => ({
  id, title, sheet, savedAt, updatedAt: savedAt,
})

beforeEach(() => {
  localStorage.clear()
  document.cookie = 'distonic_sync_on=; Max-Age=0'
  setLocale('en')
})
afterEach(cleanup)

describe('one row per song', () => {
  it('folds versions with the same name into one entry, newest first', () => {
    const entries = libraryEntries([
      song('a1', 'Wonderwall', 100, '[V]\nEm7  G'),
      song('a2', 'wonderwall', 300, '[V]\nEm7  G  D  A7sus4'),
      song('b', 'Something Else', 200),
    ])
    expect(entries.map((e) => e.song.id)).toEqual(['a2', 'b'])
    expect(entries[0].versions.map((v) => v.id)).toEqual(['a2', 'a1'])
  })

  it('renders one row with a version count, and deletes every version behind it', async () => {
    const onDelete = vi.fn()
    const songs = [song('a1', 'Wonderwall', 100), song('a2', 'Wonderwall', 300), song('b', 'Other', 200)]
    const user = userEvent.setup()
    render(
      <SongLibrary songs={songs} currentId={null} onOpen={() => {}} onDelete={onDelete} onRename={() => {}} onImported={() => {}} />,
    )
    await user.click(screen.getByRole('button', { name: /library/i }))
    const rows = screen.getAllByText('Wonderwall')
    expect(rows).toHaveLength(1)
    expect(rows[0].parentElement?.textContent).toMatch(/2 versions/)
    await user.click(screen.getByRole('button', { name: 'Delete Wonderwall' }))
    expect(onDelete.mock.calls.map((c) => c[0]).sort()).toEqual(['a1', 'a2'])
  })

  it('renames every version of a song, not just the one on top', async () => {
    const onRename = vi.fn()
    const songs = [song('a1', 'Wonderwall', 100), song('a2', 'Wonderwall', 300)]
    const user = userEvent.setup()
    render(
      <SongLibrary songs={songs} currentId={null} onOpen={() => {}} onDelete={() => {}} onRename={onRename} onImported={() => {}} />,
    )
    await user.click(screen.getByRole('button', { name: /library/i }))
    await user.click(screen.getByRole('button', { name: 'Rename Wonderwall' }))
    const input = screen.getByRole('textbox', { name: 'Rename Wonderwall' }) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Wonderwall (live)' } })
    fireEvent.blur(input)
    expect(onRename.mock.calls.map((c) => c[0]).sort()).toEqual(['a1', 'a2'])
    expect(onRename.mock.calls.every((c) => c[1] === 'Wonderwall (live)')).toBe(true)
  })
})

describe('nothing creates a twin', () => {
  it('renaming onto a name the library has joins that song', () => {
    saveSong(song('x', 'Blackbird', 100, '[V]\nG  Am7  G/B'))
    saveSong(song('y', 'Untitled sheet', 200, '[V]\nC  Dm  Em'))
    renameSong('y', 'blackbird')
    const entries = libraryEntries(loadSongs())
    expect(entries).toHaveLength(1)
    expect(entries[0].versions.map((v) => v.id).sort()).toEqual(['x', 'y'])
  })

  it('a new analysis that is titled like an existing song becomes a version of it', () => {
    rememberSong('[V]\nG  Am7  G/B', 'Blackbird', undefined, undefined, undefined, ['G', 'Am7', 'G/B'])
    rememberSong('[V]\nC  Dm  Em  F', 'Blackbird', undefined, undefined, undefined, ['C', 'Dm', 'Em', 'F'])
    expect(loadSongs()).toHaveLength(2)
    expect(libraryEntries(loadSongs())).toHaveLength(1)
  })

  it('leaves genuinely different songs apart, even on the same four chords', () => {
    saveSong(song('x', 'Blackbird', 100))
    saveSong(song('y', 'Yesterday', 200))
    expect(libraryEntries(loadSongs())).toHaveLength(2)
  })
})

describe('the tools', () => {
  it('shows sync and the library file as two labelled sections with real buttons', async () => {
    const user = userEvent.setup()
    render(
      <SongLibrary songs={[song('a', 'A', 1)]} currentId={null} onOpen={() => {}} onDelete={() => {}} onRename={() => {}} onImported={() => {}} />,
    )
    await user.click(screen.getByRole('button', { name: /library/i }))
    expect(screen.getByText('Sync')).toBeTruthy()
    expect(screen.getByText('Library file')).toBeTruthy()
    // Sales are not open (no cookie from the server): sync is greyed, unclickable.
    expect(screen.getByText(/under development/i)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /turn on sync/i })).toBeNull()
    for (const name of [/export/i, /import/i, /delete every/i]) expect(screen.getByRole('button', { name })).toBeTruthy()
  })

  it('offers to turn sync on once the server says sales are open', async () => {
    document.cookie = 'distonic_sync_open=1'
    try {
      const user = userEvent.setup()
      render(
        <SongLibrary songs={[song('a', 'A', 1)]} currentId={null} onOpen={() => {}} onDelete={() => {}} onRename={() => {}} onImported={() => {}} />,
      )
      await user.click(screen.getByRole('button', { name: /library/i }))
      expect(screen.getByRole('link', { name: /turn on sync/i }).getAttribute('href')).toBe('/sync/enable')
    } finally {
      document.cookie = 'distonic_sync_open=; Max-Age=0'
    }
  })
})
