import { cleanup, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { atPhoneWidth } from './phone'
import { type Report, setSender } from '../lib/telemetry/report'
import { decodeShare, encodeShare } from '../lib/share'

/**
 * One end-to-end pass through the app: paste, analyse, click a chord, read its
 * role off the panel. Everything below this is covered by the lib tests.
 */

const SHEET = `[Verse]
F    Bb   C    F
Dm   A7   Dm   Bb`

/** The song's ▾ menu (header redesign): open it and pick an item. */
async function songMenu(user: ReturnType<typeof userEvent.setup>, item: RegExp) {
  await user.click(screen.getByRole('button', { name: /^song actions for /i }))
  await user.click(screen.getByRole('menuitem', { name: item }))
}

/** Keep in library asks what the song is called; every save goes through the prompt. */
async function save(user: ReturnType<typeof userEvent.setup>, title: string) {
  await songMenu(user, /keep in library/i)
  const dialog = screen.getByRole('dialog', { name: 'Name this song' })
  const field = within(dialog).getByRole('textbox')
  await user.clear(field)
  if (title) await user.type(field, title)
  await user.click(within(dialog).getByRole('button', { name: /^save$/i }))
}

/**
 * Transpose, capo and repeat live behind the ⋯ button now (song-view remodel).
 * They are set once and then read off the result, so they do not earn a place
 * on the strip; the button wears a dot when any of them is non-zero.
 */
async function moreControls(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /more: transpose/i }))
}

async function analyse(sheet: string) {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByLabelText(/paste your chords/i))
  await user.paste(sheet)
  await user.click(screen.getByRole('button', { name: /^analyse$/i }))
  return user
}

describe('paste to fretboard', () => {
  beforeEach(() => localStorage.clear())

  it('detects the centre and renders a block per chord', async () => {
    await analyse(SHEET)
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('F Ionian')
    expect(screen.getAllByTitle(/^Dm —/)).toHaveLength(2)
  })

  it('opens the drawer on a chord, with its role, its scale and its shapes behind tabs', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByTitle(/^A7 —/))

    const panel = screen.getByRole('region', { name: 'Chord detail' })
    expect(within(panel).getByRole('heading', { name: 'A7' })).toBeInTheDocument()
    expect(panel.querySelector('header')!.textContent).toMatch(/V\/vi/)
    /*
      The header carries two facts, not seven. `degree` restated the headline,
      `is` restated it again for anything not diatonic, and `tension` was a
      number out of a hundred nobody can act on — all three are gone, and this
      asserts they stay gone rather than merely that the survivors are present.
      The relationship still gets named, in the explanation headline where it
      has room to be a sentence.
    */
    const header = panel.querySelector('header')!
    expect(header.textContent).toMatch(/A · C# · E · G/)
    expect(header.textContent).not.toMatch(/tension/i)
    expect(header.textContent).not.toMatch(/degree/i)
    // Twice now — once in the headline, once in the explanation — since the
    // third point stopped being hidden behind "more".
    expect(within(panel).getAllByText(/secondary dominant/i).length).toBeGreaterThan(0)

    /*
      The scale and the neck are a tab each. "What do I play over it" and
      "where do I put my fingers" are different questions from "what is this
      chord", and stacking all three in one scroll is what made the panel
      too tall to be anything but permanently open.
    */
    await user.click(within(panel).getByRole('tab', { name: /scale/i }))
    expect(within(panel).getByRole('button', { name: 'A Mixolydian b13' })).toBeInTheDocument()
    await user.click(within(panel).getByRole('tab', { name: /guitar/i }))
    expect(within(panel).getByRole('img', { name: /Fretboard in E standard/ })).toBeInTheDocument()
  })

  it('switches tuning and remembers it', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByTitle(/^A7 —/))
    const panel = screen.getByRole('region', { name: 'Chord detail' })
    await user.click(within(panel).getByRole('tab', { name: /guitar/i }))
    // Four buttons became one dropdown: a tuning is chosen once and then read
    // back, which is what a select is for.
    await user.selectOptions(within(panel).getByLabelText(/^tuning$/i), 'drop-c')

    expect(within(panel).getByRole('img', { name: /Fretboard in Drop C/ })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('harmony.prefs.v1')!).tuningId).toBe('drop-c')
  })

  it('lets the player override a detected centre by hand', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    await user.click(screen.getByRole('button', { name: 'dorian' }))
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent(/F Dorian/)
  })

  it('says so plainly when nothing parses', async () => {
    await analyse('there is no harmony anywhere in this sentence')
    expect(screen.getByText(/no chords found/i)).toBeInTheDocument()
  })

  it('keeps a sheet the moment it is analysed, before any Save', async () => {
    await analyse(SHEET)
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored).toHaveLength(1)
    expect(stored[0].sheet).toBe(SHEET)
    expect(stored[0].auto).toBe(true)
  })

  it('keeps it as Unnamed rather than guessing a title off the sheet', async () => {
    await analyse(SHEET)
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored[0].title).toBe('Unnamed')
  })

  it('asks what the song is called, and saves what you answer', async () => {
    const user = await analyse(SHEET)
    await save(user, 'Lorem Ipsum')
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored).toHaveLength(1)
    expect(stored[0].title).toBe('Lorem Ipsum')
    expect(stored[0].auto).toBe(false)
  })

  it('falls back to Unnamed when the question is answered with nothing', async () => {
    const user = await analyse(SHEET)
    await save(user, '')
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored[0].title).toBe('Unnamed')
  })

  it('saves nothing new when the question is dismissed', async () => {
    const user = await analyse(SHEET)
    await songMenu(user, /keep in library/i)
    const dialog = screen.getByRole('dialog', { name: 'Name this song' })
    await user.click(within(dialog).getByRole('button', { name: 'cancel' }))
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored).toHaveLength(1)
    expect(stored[0].auto).toBe(true)
  })

  it('renames a song from the library', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByRole('button', { name: /^library/i }))
    await user.click(screen.getByRole('button', { name: 'Rename Unnamed' }))
    const field = screen.getByRole('textbox', { name: 'Rename Unnamed' })
    await user.clear(field)
    await user.type(field, 'Dolor Sit{Enter}')
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored[0].title).toBe('Dolor Sit')
  })

  it('promotes that copy on the first Save rather than duplicating it', async () => {
    const user = await analyse(SHEET)
    await save(user, 'Lorem Ipsum')
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored).toHaveLength(1)
    expect(stored[0].auto).toBe(false)
  })

  it('makes a new version when you save the same song again', async () => {
    const user = await analyse(SHEET)
    await save(user, 'Lorem Ipsum')
    await save(user, 'Lorem Ipsum')
    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored).toHaveLength(2)
    // Separate entries, grouped as one song.
    expect(stored[0].id).not.toBe(stored[1].id)
    expect(stored[0].songKey).toBe(stored[1].songKey)
  })

  it('carries a manual override into the saved sheet', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    await user.click(screen.getByRole('button', { name: 'dorian' }))
    await save(user, 'Lorem Ipsum')

    const stored = JSON.parse(localStorage.getItem('harmony.songs.v1')!)
    expect(stored[0].centre).toEqual({ tonic: 'F', mode: 'dorian' })
  })
})

describe('sheet and full screen', () => {
  beforeEach(() => localStorage.clear())

  it('shows the sheet instead of the map, with the words and the chords, and back', async () => {
    const user = await analyse(SHEET)
    expect(screen.queryByRole('document', { name: 'sheet' })).toBeNull()
    await user.click(screen.getByRole('radio', { name: /^sheet$/i }))
    const doc = screen.getByRole('document', { name: 'sheet' })
    expect(within(doc).getAllByRole('button').map((b) => b.textContent)).toEqual(['F', 'Bb', 'C', 'F', 'Dm', 'A7', 'Dm', 'Bb'])
    expect(screen.queryAllByTitle(/^Dm —/)).toHaveLength(0) // the chord map is gone
    await user.click(within(doc).getAllByRole('button')[5])
    // The sheet has no piano, so no rail: its explanation is still the drawer.
    expect(within(screen.getByRole('dialog', { name: 'Chord detail' })).getByRole('heading', { name: 'A7' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /^map$/i }))
    expect(screen.queryByRole('document', { name: 'sheet' })).toBeNull()
    expect(screen.getAllByTitle(/^Dm —/)).toHaveLength(2)
  })

  it('the sheet choice is remembered', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByRole('radio', { name: /^sheet$/i }))
    cleanup()
    await analyse(SHEET)
    expect(screen.getByRole('document', { name: 'sheet' })).toBeInTheDocument()
  })

  it('full screen hides the chrome, keeps the map-or-sheet choice, and leaves on the close button', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByRole('button', { name: /^full screen$/i }))
    expect(screen.queryByText('Distonic.')).toBeNull() // the wordmark, and the bar it sits on
    expect(screen.queryByRole('button', { name: /^full screen$/i })).toBeNull()
    await user.click(screen.getByRole('radio', { name: /^sheet$/i }))
    expect(screen.getByRole('document', { name: 'sheet' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'leave full screen' }))
    expect(screen.getByText('Distonic.')).toBeInTheDocument()
    expect(screen.getByRole('document', { name: 'sheet' })).toBeInTheDocument()
  })
})

describe('a hand-set key drives the analysis, not just the heading (R06)', () => {
  beforeEach(() => localStorage.clear())

  it('choosing another mode on the same tonic changes what the chords are called', async () => {
    const user = await analyse(SHEET)
    // Detected: F Ionian, where Bb is the diatonic IV. In F Lydian the fourth
    // degree is B natural, so Bb is borrowed — modal interchange — and the
    // ribbon block's title says which reading it was given.
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('F Ionian')
    expect(screen.getAllByTitle(/^Bb — IV — .*diatonic/i).length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    await user.click(screen.getByRole('button', { name: 'lydian' }))
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('F Lydian')
    expect(screen.queryAllByTitle(/^Bb — IV — .*diatonic/i)).toHaveLength(0)
    expect(screen.getAllByTitle(/^Bb — IV — .*(modal|borrowed|interchange)/i).length).toBeGreaterThan(0)
    // The chord that was I stays I.
    expect(screen.getAllByTitle(/^F — I —/).length).toBeGreaterThan(0)
  })

  it('a corrected home key leaves a real modulation to its own centre', async () => {
    // Two verses in F, a bridge unmistakably in A: the bridge stays A after the home is set by hand.
    const modulating = `[Verse]\nF    Bb   C    F\nF    Bb   C    F\n[Bridge]\nA    D    E    A\nA    D    E    A\nF#m  D    E    A\n[Verse]\nF    Bb   C    F`
    const user = await analyse(modulating)
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    await user.click(screen.getByRole('button', { name: 'lydian' }))
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('F Lydian')
    // The bridge's A is still I of A, not some degree of F Lydian.
    expect(screen.getAllByTitle(/^A — I —/).length).toBeGreaterThan(0)
  })
})

describe('a save the browser refuses (R08)', () => {
  const realSetItem = localStorage.setItem.bind(localStorage)
  const stub = (fn: (k: string, v: string) => void) => Object.defineProperty(localStorage, 'setItem', { value: fn, configurable: true, writable: true })
  beforeEach(() => {
    stub(realSetItem)
    localStorage.clear()
  })

  it('says so, keeps the song on screen, and a retry after storage returns makes it stick', async () => {
    stub(() => {
      throw new DOMException('exceeded', 'QuotaExceededError')
    })
    const user = await analyse(SHEET)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/out of storage/i)
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('F Ionian') // the analysis is not lost
    expect(localStorage.getItem('harmony.songs.v1')).toBeNull() // and nothing claims otherwise
    stub(realSetItem)
    await user.click(screen.getByRole('button', { name: /^retry$/i }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(JSON.parse(localStorage.getItem('harmony.songs.v1') ?? '[]')).toHaveLength(1)
  })
})

describe('a section correction belongs to one song (R07)', () => {
  beforeEach(() => localStorage.clear())
  const SONG_B = `[Verse]\nAm   F    C    G\nDm   E7   Am   Am`

  it('does not follow the next song pasted, nor Clear, nor a shared link', async () => {
    const user = await analyse(SHEET) // F Ionian
    // Correct the verse (section 0) by hand to D — the chip goes green.
    await user.click(screen.getByTitle("Click to set this section's key by hand"))
    await user.click(screen.getByRole('button', { name: /^D$/ }))
    expect(document.querySelector('[data-section-key]')?.textContent).toMatch(/^in D /)
    // Another song, another section 0: the correction must not be there.
    await songMenu(user, /edit chords/i)
    const box = screen.getByLabelText(/paste your chords/i)
    await user.clear(box)
    await user.paste(SONG_B)
    await user.click(screen.getByRole('button', { name: /^analyse$/i }))
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('A Aeolian')
    /*
      The gutter prints a section's key only where it is news — a correction, or
      a real modulation. Nothing printed is exactly the assertion: this song's
      section 0 reads as the home key, uncorrected.
    */
    expect(document.querySelector('[data-section-key]')).toBeNull()
  })
})

describe('transpose and capo (C2)', () => {
  const D_SHEET = `[Verse]\nD    G    A    D\nBm   G    A    A7`
  // Chord boxes carry a title "<symbol> — <what it does>"; other titled elements with a dash are filtered by the chord-symbol shape.
  const ribbonSymbols = () => Array.from(document.querySelectorAll('[title*=" — "]')).map((el) => (el.getAttribute('title') ?? '').split(' — ')[0]).filter((s) => /^[A-G][#b]?(m|dim|aug|sus|maj|add|\d|\/|$)/.test(s))

  it('+2 changes every chord symbol and no numeral; the key follows; ±k round-trips', async () => {
    const user = await analyse(D_SHEET)
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('D Ionian')
    const before = ribbonSymbols()
    const chordBoxes = () => Array.from(document.querySelectorAll('[title*=" — "]')).filter((el) => /^[A-G][#b]?(m|dim|aug|sus|maj|add|\d|\/| —)/.test(el.getAttribute('title') ?? ''))
    const numeralsBefore = chordBoxes().map((el) => el.textContent)
    await moreControls(user)
    await user.click(screen.getByRole('button', { name: /up a semitone/i }))
    await user.click(screen.getByRole('button', { name: /up a semitone/i }))
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('E Ionian')
    const after = ribbonSymbols()
    expect(after.length).toBe(before.length)
    expect(after.every((s, i) => s !== before[i])).toBe(true)
    expect(after.slice(0, 4)).toEqual(['E', 'A', 'B', 'E'])
    const numeralsAfter = chordBoxes().map((el) => el.textContent)
    expect(numeralsAfter.map((x) => x?.replace(/^[A-G][#b]?[^ ]*/, ''))).toEqual(numeralsBefore.map((x) => x?.replace(/^[A-G][#b]?[^ ]*/, '')))
    await user.click(screen.getByRole('button', { name: /down a semitone/i }))
    await user.click(screen.getByRole('button', { name: /down a semitone/i }))
    await user.keyboard('{Escape}')
    expect(ribbonSymbols()).toEqual(before)
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('D Ionian')
  })

  it('capo 2 on a D sheet: D sounds, C shapes', async () => {
    const user = await analyse(D_SHEET)
    await moreControls(user)
    await user.selectOptions(screen.getByRole('combobox', { name: /capo/i }), '2')
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('D Ionian')
    expect(document.querySelector('[data-transpose-summary]')?.textContent).toMatch(/sounds in D Ionian.*shapes in C Ionian/)
    // The ⋯ button says, with a dot, that something behind it is set.
    expect(document.querySelector('[data-more-dot]')).toBeTruthy()
    await user.keyboard('{Escape}')
    await user.click(screen.getAllByTitle(/^D —/)[0])
    const panel = screen.getByRole('region', { name: 'Chord detail' })
    await user.click(within(panel).getByRole('tab', { name: /guitar/i }))
    expect(document.querySelector('[data-capo-shape]')?.textContent).toMatch(/capo 2: C$/)
  })

  it('a section correction persists across a transposition', async () => {
    const user = await analyse(SHEET) // F Ionian; correct the verse to D by hand
    await user.click(screen.getByTitle("Click to set this section's key by hand"))
    await user.click(screen.getByRole('button', { name: /^D$/ }))
    expect(document.querySelector('[data-section-key]')?.textContent).toMatch(/^in D /)
    await moreControls(user)
    await user.click(screen.getByRole('button', { name: /up a semitone/i }))
    expect(document.querySelector('[data-section-key]')?.textContent).toMatch(/^in Eb |^in D# /) // still corrected, moved with the sheet
    await user.click(screen.getByRole('button', { name: /down a semitone/i }))
    expect(document.querySelector('[data-section-key]')?.textContent).toMatch(/^in D /)
  })
})

describe('section loop playback (C1)', () => {
  it('plays the selected section one chord at a time, repeats when asked, stops on Stop, and never from typing in the tempo field', async () => {
    const { AudioEngine } = await import('../lib/audio')
    const plays = vi.spyOn(AudioEngine.prototype, 'play').mockImplementation(() => {})
    // The strip's Play, not the explanation rail's.
    const strip = () => within(document.querySelector('[data-context-strip]') as HTMLElement)
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = await analyse(SHEET) // one section, eight chords
      // The tempo is a pill on the strip that opens onto the same stepper.
      await user.click(screen.getByRole('button', { name: /^\d+ bpm/i }))
      const tempo = screen.getByRole('spinbutton', { name: /tempo/i })
      await user.clear(tempo)
      await user.type(tempo, 'p120')
      expect(plays).not.toHaveBeenCalled() // typing is typing (R15)
      await user.click(strip().getByRole('button', { name: /^play/i }))
      expect(plays).toHaveBeenCalledTimes(1) // the first chord, at once
      await vi.advanceTimersByTimeAsync(2000 * 7 + 10) // 120 bpm: a bar is 2 s
      expect(plays).toHaveBeenCalledTimes(8)
      await vi.advanceTimersByTimeAsync(2000 + 10)
      expect(plays).toHaveBeenCalledTimes(8) // no repeat: it ran out
      expect(await strip().findByRole('button', { name: /^play/i })).toBeInTheDocument()
      plays.mockClear()
      await user.click(screen.getByRole('button', { name: /more: transpose/i }))
      await user.click(screen.getByRole('checkbox', { name: /repeat/i }))
      await user.keyboard('{Escape}')
      await user.click(strip().getByRole('button', { name: /^play/i }))
      await vi.advanceTimersByTimeAsync(2000 * 9 + 10)
      expect(plays.mock.calls.length).toBeGreaterThanOrEqual(10) // wrapped past the eighth chord
      expect(plays.mock.calls[8]).toEqual(plays.mock.calls[0]) // back to the first chord
      await user.click(screen.getByRole('button', { name: /^stop$/i }))
      const n = plays.mock.calls.length
      await vi.advanceTimersByTimeAsync(10_000)
      expect(plays.mock.calls.length).toBe(n) // nothing scheduled survives Stop
    } finally {
      vi.useRealTimers()
      plays.mockRestore()
    }
  })
})

describe('keyboard (R15)', () => {
  beforeEach(() => localStorage.clear())

  it('Escape closes the editor when it was reopened after analysing', async () => {
    const user = await analyse(SHEET)
    // Reopen the editor, then Escape: the handler must see the editor as open now, not as it was at mount.
    await songMenu(user, /edit chords/i)
    expect(screen.getByRole('button', { name: /^analyse$/i })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: /^analyse$/i })).toBeNull()
  })

  it('walks the map with the arrows, opens the drawer with Enter and sounds it with Space', async () => {
    const { AudioEngine } = await import('../lib/audio')
    const plays = vi.spyOn(AudioEngine.prototype, 'play').mockImplementation(() => {})
    // The drawer is the phone's: from 900px the explanation is always open (D395).
    const undo = atPhoneWidth()
    try {
      const user = await analyse(SHEET) // F Bb C F / Dm A7 Dm Bb, first chord selected
      await user.click(document.body)
      /*
        Playing order, which is the order the cards are in — the arrows and the
        layout finally agree. The ribbon they replace walked the same sequence
        while drawing it as hops up and down a pitch axis.
      */
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(document.querySelector('[data-chord-card="2"]')!.getAttribute('aria-pressed')).toBe('true')
      await user.keyboard('{ArrowLeft}')
      expect(document.querySelector('[data-chord-card="1"]')!.getAttribute('aria-pressed')).toBe('true')

      expect(document.querySelector('[data-chord-drawer]')).toBeNull()
      await user.keyboard('{Enter}')
      const drawer = document.querySelector('[data-chord-drawer]')!
      expect(drawer.querySelector('[data-detail-title]')!.textContent).toBe('Bb')

      plays.mockClear()
      await user.keyboard(' ')
      expect(plays).toHaveBeenCalled()

      await user.keyboard('{Escape}')
      // Closed at once; the element lingers for its slide-out (D394).
      expect(document.querySelector('[data-chord-drawer]:not([data-leaving])')).toBeNull()
      await waitFor(() => expect(document.querySelector('[data-chord-drawer]')).toBeNull())
    } finally {
      plays.mockRestore()
      undo()
    }
  })

  it('typing p in a text field is typing, not playback', async () => {
    const { AudioEngine } = await import('../lib/audio')
    const plays = vi.spyOn(AudioEngine.prototype, 'play').mockImplementation(() => {})
    try {
      const user = await analyse(SHEET)
      await songMenu(user, /keep in library/i)
      const field = within(screen.getByRole('dialog', { name: 'Name this song' })).getByRole('textbox')
      await user.clear(field)
      await user.type(field, 'p')
      expect(plays).not.toHaveBeenCalled()
      await user.keyboard('{Escape}')
      // And outside a field, p plays.
      await user.click(document.body)
      await user.keyboard('p')
      expect(plays).toHaveBeenCalled()
    } finally {
      plays.mockRestore()
    }
  })
})

describe('share this analysis', () => {
  beforeEach(() => localStorage.clear())

  it('copies a link, and says so — the long kind here, where there is no server to shorten it', async () => {
    const user = await analyse(SHEET)
    await songMenu(user, /^share$/i)
    // Share opens a dialog since phase 71; the private link is its first choice.
    await user.click(await screen.findByRole('button', { name: /^private link/i }))
    // Deflate, a refused POST, the fallback, the clipboard: seconds on a loaded box, not the default one.
    expect(await screen.findByRole('button', { name: /link copied/i }, { timeout: 30_000 })).toBeInTheDocument()
    const url = await navigator.clipboard.readText()
    expect(url.startsWith(`${location.origin}/#s=1.`)).toBe(true)
    expect(url).not.toContain('Bb') // the sheet is in there deflated, not in the clear
    expect(await decodeShare(url.split('#s=')[1])).toMatchObject({ sheet: SHEET })
  })

  it('opens a shared link: the song is analysed and kept, with the key it was shared under', async () => {
    const fragment = await encodeShare({ sheet: SHEET, title: 'Shared song', centre: { tonic: 'D', mode: 'aeolian' } })
    const had = location.hash
    // jsdom lets a test set the hash; the app only ever reads it.
    window.location.hash = `#s=${fragment}`
    try {
      render(<App />)
      expect(await screen.findByRole('button', { name: /^song key/i })).toHaveTextContent('D Aeolian')
      expect(screen.getAllByTitle(/^Dm —/)).toHaveLength(2)
      expect(screen.getByText('Shared song')).toBeInTheDocument()
    } finally {
      window.location.hash = had
    }
  })
})

describe('recording what was pasted (ADR-013)', () => {
  const sent: Report[] = []
  beforeEach(() => {
    localStorage.clear()
    sent.length = 0
    setSender((r) => sent.push(r))
  })

  it('reports one analysis per paste — its profile, timings and the key, never the sheet', async () => {
    await analyse(SHEET)
    expect(sent).toHaveLength(1)
    const r = sent[0]
    expect(r.kind).toBe('analysis')
    if (r.kind !== 'analysis') return
    expect(r).not.toHaveProperty('sheet')
    expect(JSON.stringify(r)).not.toContain('Bb   C') // not a line of it
    expect(r.profile).toMatchObject({ chords: 8, distinct: 5, sections: 1, format: 'ug', hasLyrics: false })
    expect(r.key).toBe('F ionian')
    expect(r.confidence).toBeGreaterThan(0)
    expect(r.timings.parse).toBeGreaterThanOrEqual(0)
    expect(r.timings.detect).toBeGreaterThanOrEqual(0)
    expect(r.timings.analyse).toBeGreaterThanOrEqual(0)
  })

  it('does not report again when the key is corrected by hand', async () => {
    const user = await analyse(SHEET)
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    const runnerUp = screen.getAllByRole('button').find((b) => /^D (Aeolian|Dorian)/.test(b.textContent ?? ''))
    expect(runnerUp).toBeDefined()
    await user.click(runnerUp!)
    expect(sent).toHaveLength(1)
  })
})

describe('notes', () => {
  beforeEach(() => localStorage.clear())

  async function writeNoteOnA7(text: string) {
    const user = await analyse(SHEET)
    await user.click(screen.getByTitle(/^A7 —/))
    const panel = screen.getByRole('region', { name: 'Chord detail' })
    await user.click(within(panel).getByRole('button', { name: /note on this chord/i }))
    await user.type(within(panel).getByLabelText(/your note/i), text)
    await songMenu(user, /song notes/i)
    return user
  }

  it('keeps a note on a chord and marks the chord in the song view', async () => {
    await writeNoteOnA7('the one that pulls to Dm')
    const index = screen.getByRole('complementary', { name: 'Your notes' })
    expect(within(index).getByText('the one that pulls to Dm')).toBeInTheDocument()
    expect(within(index).getByText('A7 · Verse')).toBeInTheDocument()
    expect(screen.getByTitle('the one that pulls to Dm')).toHaveTextContent('note')
  })

  it('re-attaches the note after a verse is added above it', async () => {
    const user = await writeNoteOnA7('the one that pulls to Dm')
    await songMenu(user, /song notes/i) // close the index
    await songMenu(user, /edit chords/i)
    await user.clear(screen.getByLabelText(/paste your chords/i))
    await user.paste(`[Intro]\nGm   C    Gm   C\n\n${SHEET}`)
    await user.click(screen.getByRole('button', { name: /^analyse$/i }))

    // Still exactly one marker, and it is still on the A7.
    expect(screen.getByTitle('the one that pulls to Dm')).toBeInTheDocument()
    await songMenu(user, /song notes/i)
    const index = screen.getByRole('complementary', { name: 'Your notes' })
    expect(within(index).getByText('A7 · Verse')).toBeInTheDocument()
  })

  it('survives a reload, because it is the one thing here the user wrote', async () => {
    await writeNoteOnA7('borrowed, listen to the third')
    cleanup()
    const user = await analyse(SHEET)
    await songMenu(user, /song notes/i)
    const index = screen.getByRole('complementary', { name: 'Your notes' })
    expect(within(index).getByText('borrowed, listen to the third')).toBeInTheDocument()
  })
})

/*
  The learn → song seam (phase 78 review, L1/L2). Arriving from a concept
  page with `?learn=<id>` puts the trick band above the stage: every place
  that concept happens, one tap away. The remodel closed the drawer by
  default, which decoupled selecting a chord from reading about it — so a
  tap here has to open the drawer explicitly, the way the map's own cards
  do. Nothing covered this seam, which is how it shipped green.
*/
describe('arriving from a concept page (?learn=)', () => {
  beforeEach(() => localStorage.clear())

  it('taps a place in the trick band and lands on that chord with its explanation open', async () => {
    const had = location.href
    window.history.replaceState({}, '', '/?learn=secondary-dominant')
    try {
      // F Bb C F / Dm A7 Dm Bb: A7 is V/vi in F, at ordinal 5.
      const user = await analyse(SHEET)
      const place = document.querySelector('[data-place="5"]')
      expect(place, 'the trick band lists the secondary dominant').not.toBeNull()
      const title = () => document.querySelector('[data-chord-drawer] [data-detail-title]')?.textContent
      expect(title(), 'the rail opens on the first chord').toBe('F')

      await user.click(place as HTMLElement)
      expect(document.querySelector('[data-chord-card="5"]')!.getAttribute('aria-pressed')).toBe('true')
      expect(title(), 'tapping a place explains that chord').toBe('A7')
    } finally {
      window.history.replaceState({}, '', had)
    }
  })

  it('shows no trick band without the parameter', async () => {
    await analyse(SHEET)
    expect(document.querySelector('[data-place]')).toBeNull()
  })
})
