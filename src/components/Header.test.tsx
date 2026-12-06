import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chromeFor, fill } from '../lib/i18n/chrome'
import { LOCALES } from '../lib/i18n/locale'
import { setLocale } from '../lib/i18n/useLocale'
import { Header, type HeaderProps } from './Header'

/*
  The header, one row (song-view remodel). These tests pin the shape — that
  everything named in the spec is on it, that only "+ New song" is filled
  green, that no toolbar label is styled uppercase, that icon-only buttons
  are named — and that every new string changes with the language.

  The two-row version these replace put the application on top and the song
  underneath. What survived the fold is asserted here by name, so a control
  cannot quietly go missing in the rearrangement.
*/

const t = chromeFor('en')
beforeEach(() => setLocale('en'))
afterEach(cleanup)

function props(over: Partial<HeaderProps> = {}): HeaderProps {
  return {
    title: 'A Song',
    onRenameCurrent: vi.fn(),
    demo: false,
    hasSong: true,
    onNewSong: vi.fn(),
    onEditChords: vi.fn(),
    onKeepInLibrary: vi.fn(),
    onSaveVersion: vi.fn(),
    onDeleteCurrent: vi.fn(),
    onShare: vi.fn(async () => 'copied' as const),
    colourMode: 'function',
    onColourMode: vi.fn(),
    orientation: 'vertical',
    onOrientation: vi.fn(),
    canOrient: true,
    solfegeChords: false,
    onSolfegeChords: vi.fn(),
    showKeyDial: false,
    onShowKeyDial: vi.fn(),
    railOpen: false,
    onToggleRail: vi.fn(),
    momentCount: 0,
    sheetOn: false,
    onSheet: vi.fn(),
    onFullScreen: vi.fn(),
    noteCount: 0,
    notesOpen: false,
    onToggleNotes: vi.fn(),
    audioOn: true,
    onToggleAudio: vi.fn(),
    songs: [],
    currentId: null,
    onOpen: vi.fn(),
    onDelete: vi.fn(),
    onRename: vi.fn(),
    onImported: vi.fn(),
    onAbout: vi.fn(),
    persisted: { ok: true },
    menuOpen: false,
    setMenuOpen: vi.fn(),
    ...over,
  }
}

describe('the header', () => {
  it('renders one row carrying every control the remodel names', () => {
    render(<Header {...props()} />)
    const row = document.querySelector('[data-header]') as HTMLElement
    expect(document.querySelectorAll('[data-header]').length).toBe(1)
    expect(within(row).getByText('Distonic.')).toBeTruthy()
    expect(within(row).getByRole('button', { name: /^song actions for /i })).toBeTruthy()
    expect(within(row).getByRole('button', { name: /^library/i })).toBeTruthy()
    expect((within(row).getByRole('link', { name: t.browse }) as HTMLAnchorElement).getAttribute('href')).toBe('/g')
    expect((within(row).getByRole('link', { name: t.learn }) as HTMLAnchorElement).getAttribute('href')).toBe('/learn')
    expect(within(row).getByRole('radio', { name: /^map$/i })).toBeTruthy()
    expect(within(row).getByRole('radio', { name: /^sheet$/i })).toBeTruthy()
    expect(within(row).getAllByRole('button', { name: /^display$/i }).length).toBeGreaterThan(0)
    expect(within(row).getAllByRole('button', { name: /^full screen$/i }).length).toBeGreaterThan(0)
    expect(within(row).getByRole('button', { name: /new song/i })).toBeTruthy()
    expect(within(row).getByRole('button', { name: /^menu$/i })).toBeTruthy()
  })

  it('drops the beta pill and moves Share off the toolbar into the title menu', async () => {
    const user = userEvent.setup()
    render(<Header {...props()} />)
    expect(screen.queryByText(/^beta$/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /^share$/i })).toBeNull()
    await user.click(screen.getByRole('button', { name: /^song actions for /i }))
    expect(screen.getByRole('menuitem', { name: t.share })).toBeTruthy()
  })

  it('has exactly one filled green button, and no uppercase-styled label', () => {
    render(<Header {...props()} />)
    const filled = Array.from(document.querySelectorAll('header button, header a')).filter((el) => el.className.includes('bg-[#7ad898]'))
    expect(filled.map((el) => el.textContent?.trim())).toEqual([`+${t.newSong}`])
    const upper = Array.from(document.querySelectorAll('header *')).filter((el) => el.className && typeof el.className === 'string' && /\buppercase\b/.test(el.className))
    expect(upper.map((el) => el.textContent)).toEqual([])
  })

  it('icon-only buttons carry an aria-label and a tooltip; everything else has a visible label', () => {
    render(<Header {...props()} />)
    for (const btn of Array.from(document.querySelectorAll('header button'))) {
      const visible = (btn.textContent ?? '').replace(/[▾≡⋯+♪⁄⛶●]/g, '').trim()
      if (!visible) {
        expect(btn.getAttribute('aria-label'), btn.outerHTML).toBeTruthy()
        if (/♪|⛶/.test(btn.textContent ?? '')) expect(btn.getAttribute('title'), btn.outerHTML).toBeTruthy()
      }
    }
  })

  it('the title menu leads with Rename, Share, Duplicate, Delete; the Display menu holds what View had; ≡ holds language and About', async () => {
    const user = userEvent.setup()
    render(<Header {...props()} />)
    await user.click(screen.getByRole('button', { name: /^song actions for /i }))
    const items = screen.getAllByRole('menuitem').map((el) => el.textContent?.trim())
    expect(items.slice(0, 4)).toEqual([t.rename, t.share, t.duplicate, t.deleteSong])
    // Editing the chords and keeping a shown-not-kept song have nowhere else
    // to live, so they follow the four the remodel names, under a separator.
    expect(items.slice(4)).toEqual([t.editChords, t.keepInLibrary, t.songNotes])
    await user.keyboard('{Escape}')
    await user.click(screen.getAllByRole('button', { name: /^display$/i })[0])
    const display = screen.getByRole('dialog', { name: t.display })
    for (const label of [t.layout, t.colour, t.show]) expect(within(display).getByText(label)).toBeTruthy() // chord names appear only for a solfège locale
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: /^menu$/i }))
    expect(screen.getByRole('menuitem', { name: t.about })).toBeTruthy()
    expect(screen.getAllByRole('menuitemradio').length).toBe(LOCALES.length)
  })

  it('the song menu is named for its song; Map/Sheet is a radio group with a checked state (B3)', () => {
    render(<Header {...props({ sheetOn: true })} />)
    expect(screen.getByRole('button', { name: 'Song actions for A Song' })).toBeTruthy()
    const group = screen.getByRole('radiogroup', { name: t.display })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true'])
    expect(within(group).queryAllByRole('checkbox')).toEqual([])
  })

  it('under 900px the library, Browse and Learn fold into the ≡ menu (B2)', async () => {
    const user = userEvent.setup()
    render(<Header {...props()} />)
    await user.click(screen.getByRole('button', { name: /^menu$/i }))
    const compact = document.querySelector('[data-compact-library]') as HTMLElement
    expect(within(compact).getByRole('menuitem', { name: t.browse })).toBeTruthy()
    expect(within(compact).getByRole('menuitem', { name: t.learn })).toBeTruthy()
    await user.click(within(compact).getByRole('button', { name: new RegExp(`^${t.mySongs}`) }))
    expect(within(compact).getByRole('dialog', { name: t.libraryHeading })).toBeTruthy()
  })

  it('the compact menu reads fullscreen, sound, display — and sound stays reachable wide', async () => {
    const user = userEvent.setup()
    const onToggleAudio = vi.fn()
    render(<Header {...props({ onToggleAudio })} />)
    await user.click(screen.getByRole('button', { name: /^menu$/i }))
    const compact = document.querySelector('[data-compact-library]') as HTMLElement
    // Display is a menu whose name is its label, not an aria-label; the ▾ is decoration.
    const nameOf = (b: Element) => b.getAttribute('aria-label') ?? (b.textContent ?? '').replace('▾', '').trim()
    const order = within(compact)
      .getAllByRole('button')
      .map(nameOf)
      .filter((l) => l === t.fullScreen || l === t.sound || l === t.display)
    expect(order).toEqual([t.fullScreen, t.sound, t.display])
    // The same button, still wired, and still there on a wide screen — where
    // fullscreen and display live in the header row and sound does not.
    await user.click(within(compact).getByRole('button', { name: t.sound }))
    expect(onToggleAudio).toHaveBeenCalled()
    expect(document.querySelector('[data-wide-sound]')).not.toBeNull()
  })

  it('says Saved in this browser only when the last write succeeded (R08)', () => {
    const { unmount } = render(<Header {...props({ persisted: { ok: true } })} />)
    expect(document.querySelector('[data-save-status]')?.textContent).toBe(t.savedHere)
    unmount()
    render(<Header {...props({ persisted: { ok: false, reason: 'quota' } })} />)
    expect(document.querySelector('[data-save-status]')?.textContent).toBe(t.notSaved)
  })

  it('says nothing about saving on the worked example', () => {
    render(<Header {...props({ demo: true })} />)
    expect(document.querySelector('[data-save-status]')).toBeNull()
  })

  it('relabels every new string in every language', async () => {
    const user = userEvent.setup()
    for (const locale of LOCALES) {
      cleanup()
      setLocale(locale)
      const tl = chromeFor(locale)
      render(<Header {...props()} />)
      expect(screen.getByRole('button', { name: new RegExp(`^\\+?${tl.newSong}$`) })).toBeTruthy()
      expect(screen.getByRole('button', { name: tl.menu })).toBeTruthy()
      expect(screen.getByRole('button', { name: fill(tl.songActionsFor, { title: 'A Song' }) })).toBeTruthy()
      expect(document.querySelector('[data-save-status]')?.textContent).toBe(tl.savedHere)
      await user.click(screen.getByRole('button', { name: fill(tl.songActionsFor, { title: 'A Song' }) }))
      for (const label of [tl.rename, tl.share, tl.duplicate, tl.deleteSong, tl.editChords, tl.keepInLibrary, tl.songNotes]) expect(screen.getByRole('menuitem', { name: label })).toBeTruthy()
      await user.keyboard('{Escape}')
      expect(screen.getByRole('link', { name: tl.browse })).toBeTruthy()
      await user.keyboard('{Escape}')
    }
  })
})

describe('the donation link in the ≡ menu (D398)', () => {
  afterEach(() => vi.unstubAllEnvs())
  const LINK = 'https://buy.stripe.com/test_00aaBB11ccDD'

  async function openMenu(label = t.menu) {
    const user = userEvent.setup()
    render(<Header {...props()} />)
    await user.click(screen.getByRole('button', { name: label }))
  }

  it('is absent when no link is set: the menu is what it was', async () => {
    vi.stubEnv('VITE_DONATE_URL', '')
    await openMenu()
    expect(screen.getAllByRole('menuitem').at(-1)?.textContent).toBe(t.about)
    expect(document.querySelector('[data-donate]')).toBeNull()
    expect(document.body.innerHTML).not.toMatch(/stripe/i)
  })

  it('is absent when the link is not a Stripe Payment Link', async () => {
    vi.stubEnv('VITE_DONATE_URL', 'https://example.com/donate')
    await openMenu()
    expect(document.querySelector('[data-donate]')).toBeNull()
    expect(document.body.innerHTML).not.toMatch(/example\.com/)
  })

  it('when set, follows About as a plain outbound link in a new tab', async () => {
    vi.stubEnv('VITE_DONATE_URL', LINK)
    await openMenu()
    const items = screen.getAllByRole('menuitem')
    expect(items.at(-2)?.textContent).toBe(t.about)
    const a = items.at(-1) as HTMLAnchorElement
    expect(a.tagName).toBe('A')
    expect(a.querySelector('[data-donate]')?.textContent).toBe(t.donate)
    expect(a.getAttribute('href')).toBe(LINK)
    expect(a.getAttribute('target')).toBe('_blank')
    expect(a.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('speaks every language', async () => {
    vi.stubEnv('VITE_DONATE_URL', LINK)
    for (const locale of LOCALES) {
      cleanup()
      setLocale(locale)
      await openMenu(chromeFor(locale).menu)
      expect(document.querySelector('[data-donate]')?.textContent, locale).toBe(chromeFor(locale).donate)
    }
  })
})
