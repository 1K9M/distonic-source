import { beforeEach, describe, expect, it } from 'vitest'
import {
  deleteSong,
  songKeyFor,
  loadPrefs,
  loadSongs,
  newId,
  rememberSong,
  savePrefs,
  saveSong,
} from '../storage'

const song = (id: string, savedAt: number) => ({
  id,
  title: `Sheet ${id}`,
  sheet: 'Am F C G',
  savedAt,
})

describe('song storage', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips a saved sheet', () => {
    saveSong(song('a', 1000))
    const [loaded] = loadSongs()
    expect(loaded.title).toBe('Sheet a')
    expect(loaded.sheet).toBe('Am F C G')
  })

  it('lists newest first', () => {
    saveSong(song('a', 1000))
    saveSong(song('b', 3000))
    saveSong(song('c', 2000))
    expect(loadSongs().map((s) => s.id)).toEqual(['b', 'c', 'a'])
  })

  it('overwrites rather than duplicating on re-save', () => {
    saveSong(song('a', 1000))
    saveSong({ ...song('a', 2000), title: 'Renamed' })
    const songs = loadSongs()
    expect(songs).toHaveLength(1)
    expect(songs[0].title).toBe('Renamed')
  })

  it('keeps a manual centre override with the sheet', () => {
    saveSong({ ...song('a', 1000), centre: { tonic: 'E', mode: 'phrygian' } })
    expect(loadSongs()[0].centre).toEqual({ tonic: 'E', mode: 'phrygian' })
  })

  it('deletes', () => {
    saveSong(song('a', 1000))
    saveSong(song('b', 2000))
    expect(deleteSong('a').map((s) => s.id)).toEqual(['b'])
  })

  it('survives corrupt storage instead of throwing', () => {
    localStorage.setItem('harmony.songs.v1', '{not json')
    expect(loadSongs()).toEqual([])
  })

  it('mints unique ids', () => {
    expect(new Set(Array.from({ length: 200 }, newId)).size).toBe(200)
  })
})

describe('preferences', () => {
  beforeEach(() => localStorage.clear())

  it('falls back to E standard and function colouring', () => {
    expect(loadPrefs()).toEqual({
      tuningId: 'e-standard',
      colourMode: 'function',
      explainLevel: 2,
      orientation: 'vertical',
      showKeyDial: false,
      sheet: false,
      stack: false,
      flight: false,
      flightFormat: 'portrait',
      solfegeChords: null,
    })
  })

  it('persists a tuning choice', () => {
    savePrefs({
      tuningId: 'drop-c',
      colourMode: 'pitch-class',
      explainLevel: 1,
      orientation: 'horizontal',
      showKeyDial: true,
      sheet: false,
      stack: false,
      flight: false,
      flightFormat: 'portrait',
      solfegeChords: null,
    })
    expect(loadPrefs().tuningId).toBe('drop-c')
  })

  it('keeps the chord flight display and frame, and drops values it does not know', () => {
    localStorage.setItem('harmony.prefs.v1', JSON.stringify({ flight: true, flightFormat: 'square' }))
    expect(loadPrefs()).toMatchObject({ flight: true, flightFormat: 'square' })
    localStorage.setItem('harmony.prefs.v1', JSON.stringify({ flight: 'yes', flightFormat: 'landscape' }))
    expect(loadPrefs()).toMatchObject({ flight: false, flightFormat: 'portrait' })
  })

  it('fills in anything a stored blob is missing', () => {
    localStorage.setItem('harmony.prefs.v1', JSON.stringify({ tuningId: 'drop-d' }))
    expect(loadPrefs()).toEqual({
      tuningId: 'drop-d',
      colourMode: 'function',
      explainLevel: 2,
      orientation: 'vertical',
      showKeyDial: false,
      sheet: false,
      stack: false,
      flight: false,
      flightFormat: 'portrait',
      solfegeChords: null,
    })
  })
})

describe('songs are kept without being asked', () => {
  beforeEach(() => localStorage.clear())

  it('keeps a sheet the moment it is analysed', () => {
    rememberSong('Am F C G', 'First')
    expect(loadSongs()).toHaveLength(1)
    expect(loadSongs()[0].title).toBe('First')
    expect(loadSongs()[0].auto).toBe(true)
  })

  it('updates rather than duplicating when the same sheet comes back', () => {
    rememberSong('Am F C G', 'First')
    rememberSong('Am   F   C   G', 'First')
    rememberSong('am f c g', 'First')
    // Whitespace and case are not a different song.
    expect(loadSongs()).toHaveLength(1)
  })

  it('does not demote a song you explicitly saved', () => {
    rememberSong('Am F C G', 'Mine')
    const kept = loadSongs()[0]
    saveSong({ ...kept, auto: false, title: 'Named by hand' })
    rememberSong('Am F C G', 'Mine')
    expect(loadSongs()[0].auto).toBe(false)
    expect(loadSongs()[0].title).toBe('Named by hand')
  })

  it('keeps far more than the old hundred', () => {
    for (let i = 0; i < 250; i++) rememberSong(`C F G ${i}`, `Song ${i}`)
    expect(loadSongs().length).toBe(250)
  })

  it('shows the most recent first', () => {
    rememberSong('C F G A', 'Older')
    rememberSong('D G A B', 'Newer')
    expect(loadSongs()[0].title).toBe('Newer')
  })

  it('ignores an empty paste', () => {
    rememberSong('   \n  ', 'Nothing')
    expect(loadSongs()).toEqual([])
  })
})

describe('song identity across edits', () => {
  beforeEach(() => localStorage.clear())

  const stored = (chords: string[], key: string) => ({
    id: key,
    title: key,
    songKey: key,
    sheet: chords.join(' '),
    savedAt: 1,
    chords,
  })

  const VERSE = ['F', 'Bb', 'C', 'F', 'Dm', 'A7', 'Dm', 'Bb']

  it('recognises the same song after a section is appended', () => {
    const songs = [stored(VERSE, 'k')]
    expect(songKeyFor([...VERSE, 'Gm', 'C', 'Gm', 'C'], songs, 'new')).toBe('k')
  })

  it('recognises the same song after a section is inserted above', () => {
    const songs = [stored(VERSE, 'k')]
    expect(songKeyFor(['Gm', 'C', 'Gm', 'C', ...VERSE], songs, 'new')).toBe('k')
  })

  it('recognises the same song after a chord is corrected', () => {
    const songs = [stored(VERSE, 'k')]
    const fixed = [...VERSE]
    fixed[5] = 'A'
    expect(songKeyFor(fixed, songs, 'new')).toBe('k')
  })

  it('does not merge a genuinely different song', () => {
    const songs = [stored(VERSE, 'k')]
    const other = ['E', 'A', 'B', 'E', 'C#m', 'G#m', 'A', 'B']
    expect(songKeyFor(other, songs, 'new')).toBe('new')
  })

  it('does not merge on a couple of shared changes alone', () => {
    const songs = [stored(VERSE, 'k')]
    // Shares F-Bb and Dm-Bb, nothing else. Two grams is not a song.
    expect(songKeyFor(['F', 'Bb', 'Eb', 'Ab', 'Dm', 'Bb'], songs, 'new')).toBe('new')
  })

  it('falls back cleanly when nothing stored has a chord signature', () => {
    expect(songKeyFor(VERSE, [song('a', 1) as never], 'new')).toBe('new')
  })
})

describe('the theory levels collapsed to one', () => {
  beforeEach(() => localStorage.clear())

  it('brings anyone carrying an old choice to the single voice', () => {
    // There is no level control any more: terms explain themselves where they
    // appear instead. A stored preference for a level that can no longer be
    // chosen should not quietly keep someone on it.
    for (const stale of [1, 3, 4, 99, 'nonsense']) {
      localStorage.setItem('harmony.prefs.v1', JSON.stringify({ explainLevel: stale }))
      expect(loadPrefs().explainLevel, String(stale)).toBe(2)
    }
  })

  it('defaults to Intermediate, not Advanced', () => {
    expect(loadPrefs().explainLevel).toBe(2)
  })
})
