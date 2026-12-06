import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { setFlagsForTest } from '../lib/flags'
import { setApiForTest, type ApiTransport } from '../lib/api/transport'
import { loadSongs, rememberSong, rememberOpened } from '../lib/storage'
import { setLocale } from '../lib/i18n/useLocale'
import { atPhoneWidth } from './phone'
import SuggestInput from '../components/SuggestInput'
import { RequestsPage } from '../components/RequestsPage'
import { setSender, type Report } from '../lib/telemetry/report'

/*
  Phase 82 in the page: the toolbar (block 0), the save dialog (block 1),
  share (block 2), suggestions (block 3), thumbs (block 4), remix and
  requests (block 5) and the front page (block 6), each with its flag on.
  The network is a fake transport; the lifecycle against a real server is
  server/publishing.test.mjs.
*/

const SHEET = `[Verse]
F    Bb   C    F
Dm   A7   Dm   Bb`

function fakeApi(over: Partial<ApiTransport> = {}): ApiTransport & { calls: string[] } {
  const calls: string[] = []
  const t: ApiTransport = {
    publish: async (b) => (calls.push(`publish ${JSON.stringify(b)}`), { status: 201, body: { id: 'abcdefgh', url: '/g/abcdefgh', token: 'T'.repeat(43), revision: 1, version: 1 } }),
    update: async () => (calls.push('update'), { status: 200, body: { id: 'abcdefgh', revision: 2 } }),
    unpublish: async () => (calls.push('unpublish'), { status: 200, body: { id: 'abcdefgh' } }),
    artists: async (qs) => (calls.push(`artists ${qs}`), { status: 200, body: { results: [{ name: 'Radiohead' }, { name: 'Rage Against the Machine' }] } }),
    songs: async (qs) => (calls.push(`songs ${qs}`), { status: 200, body: { results: [{ title: 'Creep', artist: 'Radiohead' }] } }),
    vote: async (_id, value) => (calls.push(`vote ${value}`), { status: 200, body: { up: value === 1 ? 4 : 3, mine: value } }),
    votes: async () => ({ status: 200, body: { up: 3, mine: 0 } }),
    requests: async () => ({ status: 200, body: { requests: [{ id: 1, title: 'Wanted', artist: 'Band', votes: 2, fulfilled: null, mine: false }] } }),
    request: async () => (calls.push('request'), { status: 201, body: { votes: 1, fulfilled: null, created: true } }),
    home: async () => ({ status: 200, body: { songs: 42, week: 5, cards: [{ id: 'hjkmnpqr', title: 'Gallery Song', artist: 'Someone', key: null, up: 2 }] } }),
    feedback: async (id, text) => (calls.push(`feedback ${id} ${text}`), { status: 201, body: { id: 1 } }),
    ...over,
  }
  return Object.assign(t, { calls })
}

const ALL = ['ui.toolbar', 'ui.save-dialog', 'ui.share', 'inventory', 'votes', 'growth', 'home', 'feedback'] as const
let sent: Report[] = []
beforeEach(() => {
  localStorage.clear()
  setLocale('en')
  setFlagsForTest([...ALL])
  sent = []
  setSender((r) => sent.push(r))
})
afterEach(() => {
  cleanup()
  setFlagsForTest(null)
  setApiForTest(null)
  vi.useRealTimers()
})

async function analyse(sheet = SHEET) {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: /new song/i }))
  await user.click(screen.getByLabelText(/paste your chords/i))
  await user.paste(sheet)
  await user.click(screen.getByRole('button', { name: /^analyse$/i }))
  return user
}

describe('block 0 — the toolbar', () => {
  it('reads New song · Name this song — Add artist · Save · Share · Edit · Delete, words where it matters', async () => {
    setApiForTest(fakeApi())
    await analyse()
    const bar = document.querySelector('[data-song-bar]') as HTMLElement
    const b = within(bar)
    expect(b.getByRole('button', { name: /new song/i })).toHaveTextContent(/new song/i)
    expect(b.getByRole('button', { name: /^save$/i })).toHaveTextContent('Save')
    expect(b.getByRole('button', { name: /^share$/i })).toHaveTextContent('Share')
    expect(b.getByRole('button', { name: /edit chords/i })).toHaveAttribute('title', 'Edit chords')
    expect(b.getByRole('button', { name: /delete from this device/i })).toBeInTheDocument()
    expect(bar).toHaveTextContent('Name this song')
    expect(bar).toHaveTextContent('Add artist')
    expect(document.body.textContent).not.toMatch(/untitled/i)
    const order = [...bar.querySelectorAll('button')].map((x) => x.getAttribute('data-new-song') !== null ? 'new' : x.getAttribute('data-save') !== null ? 'save' : x.getAttribute('data-share') !== null ? 'share' : x.getAttribute('data-edit') !== null ? 'edit' : x.getAttribute('data-delete') !== null ? 'delete' : x.getAttribute('data-song-title') !== null ? 'title' : 'artist')
    expect(order).toEqual(['new', 'title', 'artist', 'save', 'share', 'edit', 'delete'])
  })

  it('keeps the labels on a phone', async () => {
    atPhoneWidth()
    setApiForTest(fakeApi())
    await analyse()
    const bar = within(document.querySelector('[data-song-bar]') as HTMLElement)
    for (const name of [/new song/i, /^save$/i, /^share$/i]) expect(bar.getByRole('button', { name })).toBeVisible()
  })

  it('names the visual, and no longer tells anyone to hover to hear', async () => {
    setApiForTest(fakeApi())
    await analyse()
    expect(screen.getByText('Chord map')).toBeInTheDocument()
    expect(document.querySelector('[data-strip-hint]')).toBeNull()
    expect(document.body.textContent).not.toMatch(/hover a chord to hear/i)
  })

  it('there is no Duplicate any more', async () => {
    setApiForTest(fakeApi())
    await analyse()
    expect(screen.queryByText(/^duplicate$/i)).toBeNull()
  })

  it('edits the title and the artist in place', async () => {
    setApiForTest(fakeApi())
    const user = await analyse()
    await user.click(document.querySelector('[data-song-title]') as HTMLElement)
    const title = await screen.findByRole('combobox', { name: 'Song title' })
    await user.type(title, 'Placeholder Song{Enter}')
    await user.click(document.querySelector('[data-song-artist]') as HTMLElement)
    const artist = await screen.findByRole('combobox', { name: 'Artist' })
    await user.type(artist, 'Lorem Band{Enter}')
    await waitFor(() => expect(document.querySelector('[data-song-bar]')).toHaveTextContent('Placeholder Song—Lorem Band'))
    expect(loadSongs()[0]).toMatchObject({ title: 'Placeholder Song', artist: 'Lorem Band' })
  })

  it('delete offers ten seconds of undo, and says the gallery page stays when there is one', async () => {
    setApiForTest(fakeApi())
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /delete from this device/i }))
    expect(loadSongs()).toHaveLength(0)
    const toast = document.querySelector('[data-undo-toast]') as HTMLElement
    expect(toast).toHaveTextContent('Removed from this device.')
    await user.click(within(toast).getByRole('button', { name: 'Undo' }))
    expect(loadSongs()).toHaveLength(1)
  })

  it('delete is not offered for a song that is not in the library', async () => {
    setApiForTest(fakeApi())
    render(<App />)
    // The worked example (home flag): shown, not kept.
    await waitFor(() => expect(document.querySelector('[data-song-bar]')).toHaveTextContent('You and Me'))
    expect(screen.queryByRole('button', { name: /delete from this device/i })).toBeNull()
  })

  it('opens the song last open, by its remembered id, not the newest saved', async () => {
    setFlagsForTest([...ALL, 'home.hero'])
    setApiForTest(fakeApi())
    rememberSong('[V]\nC  G  Am  F', 'Older Song', undefined, undefined, undefined, ['C', 'G', 'Am', 'F'])
    const older = loadSongs()[0].id
    rememberSong('[V]\nDm  G  C  C', 'Newer Song', undefined, undefined, undefined, ['Dm', 'G', 'C', 'C'])
    rememberOpened(older)
    render(<App />)
    await waitFor(() => expect(document.querySelector('[data-song-bar]')).toHaveTextContent('Older Song'))
  })
})

describe('block 1 — the save dialog', () => {
  it('opens from Save and from Cmd/Ctrl+S, ticked by default, and says what it will do', async () => {
    setApiForTest(fakeApi())
    const user = await analyse()
    fireEvent.keyDown(window, { key: 's', metaKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Save this song' })
    const box = within(dialog).getByRole('checkbox', { name: 'Add to the gallery' })
    expect(box).toBeChecked()
    expect(dialog).toHaveTextContent('Publishes the title, artist, chords and structure. Lyrics and personal notes are excluded.')
    expect(within(dialog).getByRole('button', { name: 'Save and publish' })).toBeInTheDocument()
    await user.click(box)
    expect(within(dialog).getByRole('button', { name: /^save$/i })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /cancel/i }))
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })
    expect(await screen.findByRole('dialog', { name: 'Save this song' })).toBeInTheDocument()
  })

  it('save with the box ticked saves first, then publishes, and shows the live panel with share links', async () => {
    const api = fakeApi()
    setApiForTest(api)
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^save$/i }))
    const dialog = screen.getByRole('dialog', { name: 'Save this song' })
    await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Lorem Song')
    await user.type(within(dialog).getByRole('combobox', { name: 'Artist' }), 'Ipsum Band')
    await user.click(within(dialog).getByRole('button', { name: 'Save and publish' }))
    await waitFor(() => expect(document.querySelector('[data-live-panel]')).not.toBeNull())
    expect(loadSongs()[0]).toMatchObject({ title: 'Lorem Song', artist: 'Ipsum Band', galleryEntryId: 'abcdefgh', publishState: 'published' })
    for (const k of ['x', 'reddit', 'whatsapp', 'facebook']) expect(document.querySelector(`[data-share-intent="${k}"]`)).not.toBeNull()
    // Only the link and Undo (owner, 2026-09-28): no heading, no "live" line, no OK.
    const dialog2 = screen.getByRole('dialog')
    expect(dialog2).not.toHaveTextContent('Save this song')
    expect(dialog2).not.toHaveTextContent('Your song is live')
    expect(within(dialog2).queryByRole('button', { name: 'OK' })).toBeNull()
    expect(within(dialog2).getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(sent.filter((r) => r.kind === 'event').map((r) => (r as { name: string }).name)).toEqual(['save', 'publish'])
    expect(api.calls.find((c) => c.startsWith('publish'))).not.toMatch(/lorem ipsum/i)
  })

  it('unticked: saved here, nothing sent, and the choice is remembered for this browser', async () => {
    const api = fakeApi()
    setApiForTest(api)
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^save$/i }))
    let dialog = screen.getByRole('dialog', { name: 'Save this song' })
    await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Private Song')
    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(within(dialog).getByRole('button', { name: /^save$/i }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Save this song' })).toBeNull())
    expect(api.calls.filter((c) => c.startsWith('publish'))).toEqual([])
    await user.click(screen.getByRole('button', { name: /^save$/i }))
    dialog = screen.getByRole('dialog', { name: 'Save this song' })
    expect(within(dialog).getByRole('checkbox')).not.toBeChecked()
  })

  it('a failed publish says saved on this device, not published, and Retry publishes', async () => {
    let fail = true
    const api = fakeApi({ publish: async () => (fail ? { status: 0, body: null } : { status: 201, body: { id: 'abcdefgh', token: 'T'.repeat(43), revision: 1 } }) })
    setApiForTest(api)
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^save$/i }))
    const dialog = screen.getByRole('dialog', { name: 'Save this song' })
    await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Flaky Song')
    await user.click(within(dialog).getByRole('button', { name: 'Save and publish' }))
    await screen.findByText('Saved on this device; not published.')
    expect(loadSongs()[0].title).toBe('Flaky Song')
    fail = false
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(document.querySelector('[data-live-panel]')).not.toBeNull())
  })

  it('a 409 offers to open the one there or publish mine as another version', async () => {
    setApiForTest(fakeApi({ publish: async (b) => ((b as { mode?: string }).mode === 'version' ? { status: 201, body: { id: 'zzzzzzzz', token: 'T'.repeat(43), revision: 1, version: 2 } } : { status: 409, body: { reason: 'group', id: 'hjkmnpqr' } }) }))
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^save$/i }))
    const dialog = screen.getByRole('dialog', { name: 'Save this song' })
    await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Known Song')
    await user.type(within(dialog).getByRole('combobox', { name: 'Artist' }), 'Known Band')
    await user.click(within(dialog).getByRole('button', { name: 'Save and publish' }))
    await screen.findByText('This song is already in the gallery, as another chart.')
    expect(screen.getByRole('link', { name: 'Open it' })).toHaveAttribute('href', '/g/hjkmnpqr')
    await user.click(screen.getByRole('button', { name: 'Publish mine as another version' }))
    await waitFor(() => expect(document.querySelector('[data-live-panel]')).not.toBeNull())
  })
})

describe('block 2 — share is publish', () => {
  it('asks for the artist, accepts Unknown artist, and publishes', async () => {
    setApiForTest(fakeApi())
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^share$/i }))
    const dialog = screen.getByRole('dialog', { name: 'Publish to the gallery' })
    await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Shared Song')
    await user.click(within(dialog).getByRole('button', { name: /^publish$/i }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Add the artist, or choose Unknown artist.')
    const artist = within(dialog).getByRole('combobox', { name: 'Artist' })
    await user.click(artist)
    await user.click(await within(dialog).findByRole('option', { name: 'Unknown artist' }))
    await user.click(within(dialog).getByRole('button', { name: /^publish$/i }))
    await waitFor(() => expect(document.querySelector('[data-live-panel]')).not.toBeNull())
    expect(loadSongs()[0].artist).toBe('')
  })

  it('Undo right after publishing takes the page down and keeps the song saved', async () => {
    const api = fakeApi()
    setApiForTest(api)
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^save$/i }))
    const dialog = screen.getByRole('dialog', { name: 'Save this song' })
    await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Undo Song')
    await user.type(within(dialog).getByRole('combobox', { name: 'Artist' }), 'Undo Band')
    await user.click(within(dialog).getByRole('button', { name: 'Save and publish' }))
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.calls).toContain('unpublish')
    expect(loadSongs()[0]).toMatchObject({ title: 'Undo Song', publishState: 'none' })
    expect(loadSongs()[0].galleryEntryId).toBeUndefined()
  })

  it('Share on a song already published shows only the share options; a named one publishes without asking', async () => {
    const api = fakeApi()
    setApiForTest(api)
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^save$/i }))
    const dialog = screen.getByRole('dialog', { name: 'Save this song' })
    await user.type(within(dialog).getByRole('combobox', { name: 'Title' }), 'Shown Song')
    await user.type(within(dialog).getByRole('combobox', { name: 'Artist' }), 'Shown Band')
    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(within(dialog).getByRole('button', { name: /^save$/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // Saved, named, not published: Share publishes at once — no title or artist asked again.
    await user.click(screen.getByRole('button', { name: /^share$/i }))
    await waitFor(() => expect(document.querySelector('[data-live-panel]')).not.toBeNull())
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(api.calls.filter((c) => c.startsWith('publish'))).toHaveLength(1)
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // Published: Share is the link and the buttons, nothing to fill in, nothing sent.
    await user.click(screen.getByRole('button', { name: /^share$/i }))
    const only = document.querySelector('[data-share-only]') as HTMLElement
    expect(only).not.toBeNull()
    expect(within(only).getByRole('textbox', { name: 'URL' })).toHaveValue('https://distonic.app/g/abcdefgh')
    expect(within(only).queryByRole('combobox')).toBeNull()
    expect(within(only).queryByRole('button', { name: /publish/i })).toBeNull()
    expect(api.calls.filter((c) => c.startsWith('publish'))).toHaveLength(1)
  })
})

describe('block 3 — suggestions as a combobox', () => {
  it('asks after 150 ms at two characters, arrows and Enter choose, Escape closes, typed text is kept until then', async () => {
    const api = fakeApi()
    setApiForTest(api)
    const onChange = vi.fn()
    const onPick = vi.fn()
    function Harness() {
      const [v, setV] = [value.current, (x: string) => ((value.current = x), onChange(x), rerender())]
      return <SuggestInput kind="artist" label="Artist" value={v} onChange={setV} onPick={onPick} />
    }
    const value = { current: '' }
    const { rerender: re } = render(<Harness />)
    const rerender = () => re(<Harness />)
    const box = screen.getByRole('combobox', { name: 'Artist' })
    expect(box).toHaveAttribute('aria-autocomplete', 'list')
    fireEvent.change(box, { target: { value: 'r' } })
    await new Promise((r) => setTimeout(r, 200))
    expect(api.calls).toEqual([]) // one character asks nothing
    fireEvent.change(box, { target: { value: 'ra' } })
    fireEvent.change(box, { target: { value: 'rad' } })
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2))
    expect(api.calls).toEqual(['artists q=rad']) // debounced: one question for the last value
    expect(box).toHaveAttribute('aria-expanded', 'true')
    expect(value.current).toBe('rad') // nothing replaced what was typed
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    expect(box.getAttribute('aria-activedescendant')).toBeTruthy()
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(value.current).toBe('Radiohead')
    expect(onPick).toHaveBeenCalledWith({ artist: 'Radiohead' })
    fireEvent.change(box, { target: { value: 'rag' } })
    await waitFor(() => expect(box).toHaveAttribute('aria-expanded', 'true'))
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(box).toHaveAttribute('aria-expanded', 'false')
  })

  it('ignores a stale answer, and waits while an input method is composing', async () => {
    let release: (() => void) | null = null
    const api = fakeApi({
      artists: async (qs) => {
        if (qs === 'q=%E5%A4%9C%E3%81%AB') await new Promise<void>((r) => (release = r))
        return { status: 200, body: { results: [{ name: qs === 'q=%E5%A4%9C%E3%81%AB' ? 'Stale Answer' : 'YOASOBI' }] } }
      },
    })
    setApiForTest(api)
    let v = ''
    const { rerender } = render(<SuggestInput kind="artist" label="Artist" value={v} onChange={(x) => (v = x)} />)
    const box = screen.getByRole('combobox', { name: 'Artist' })
    fireEvent.compositionStart(box)
    fireEvent.change(box, { target: { value: 'よ' } })
    await new Promise((r) => setTimeout(r, 200))
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    fireEvent.compositionEnd(box, { target: { value: '夜に' } })
    rerender(<SuggestInput kind="artist" label="Artist" value="夜に" onChange={(x) => (v = x)} />)
    await new Promise((r) => setTimeout(r, 200))
    fireEvent.change(box, { target: { value: '夜に駆' } })
    await waitFor(() => expect(screen.queryByRole('option', { name: 'YOASOBI' })).not.toBeNull())
    await act(async () => release?.())
    expect(screen.queryByRole('option', { name: 'Stale Answer' })).toBeNull()
    expect(v).toBe('夜に駆')
  })
})

describe('blocks 4 and 5 — thumbs, remix, requests', () => {
  it('thumbs show the up count only and toggle', async () => {
    const api = fakeApi()
    setApiForTest(api)
    const { Thumbs } = await import('../components/Thumbs')
    const user = userEvent.setup()
    render(<Thumbs entryId="abcdefgh" />)
    await waitFor(() => expect(document.querySelector('[data-thumbs-up]')).toHaveTextContent('3'))
    await user.click(screen.getByRole('button', { name: 'I like this song' }))
    expect(document.querySelector('[data-thumbs-up]')).toHaveTextContent('4')
    expect(screen.getByRole('button', { name: 'I like this song' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelector('[data-feedback]')).toBeNull() // a thumbs up asks nothing
    await user.click(screen.getByRole('button', { name: 'Not for me' }))
    expect(api.calls).toEqual(['vote 1', 'vote -1'])
    // A thumbs down opens one box and Send; the comment goes with the page's id.
    const box = await screen.findByRole('textbox', { name: /what is wrong with it/i })
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.type(box, 'The bridge chords are off')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(api.calls).toContain('feedback abcdefgh The bridge chords are off')
    expect(await screen.findByText('Thank you — we read every one.')).toBeInTheDocument()
    expect(document.querySelector('[data-feedback]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Not for me' }).textContent).toBe('👎')
  })

  it('the requests page lists, asks and says so', async () => {
    const api = fakeApi()
    setApiForTest(api)
    const user = userEvent.setup()
    render(<RequestsPage />)
    await screen.findByText('Wanted')
    expect(document.querySelector('[data-home]')).toHaveAttribute('href', '/')
    expect(screen.getByText('2 want this')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Me too' }))
    await screen.findByText(/Asked\./)
    expect(api.calls).toContain('request')
  })
})

describe('block 6 — the front page', () => {
  it('the new homepage opens a focused editor and analyses a complete sheet', async () => {
    setFlagsForTest([...ALL, 'home.hero'])
    setApiForTest(fakeApi())
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByRole('heading', { name: /you know the chords.*now understand the song/i })).toBeVisible()
    expect(document.querySelector('.home-sheet')).toHaveTextContent('Your first line goes here')
    await user.click(screen.getByRole('button', { name: 'Paste your chord sheet' }))
    const editor = screen.getByLabelText(/paste your chords/i)
    await waitFor(() => expect(editor).toHaveFocus())
    await user.paste('[Verse]\nG  B  C  Cm\nLorem ipsum dolor sit amet\nG  B  C  Cm')
    await user.click(screen.getByRole('button', { name: /^analyse$/i }))
    await waitFor(() => expect(document.querySelector('[data-song-bar]')).toHaveTextContent('Save'))
    expect(document.querySelector('[data-homepage]')).toBeNull()
    expect(loadSongs()).toHaveLength(1)
  })

  it('the new homepage explores the bundled example without saving it', async () => {
    setFlagsForTest([...ALL, 'home.hero'])
    setApiForTest(fakeApi())
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /explore this example/i }))
    await waitFor(() => expect(document.querySelector('[data-song-bar]')).toHaveTextContent('Creep—Radiohead'))
    expect(document.querySelector('[data-homepage]')).toBeNull()
    expect(loadSongs()).toHaveLength(0)
  })

  it('Paste first, three example cards with no request, the gallery strip', async () => {
    setApiForTest(fakeApi())
    const user = userEvent.setup()
    render(<App />)
    const band = await waitFor(() => document.querySelector('[data-home-band]') as HTMLElement)
    expect(within(band).getByRole('button', { name: 'Paste a chord sheet' })).toBeInTheDocument()
    for (const id of ['hotel-california', 'creep', 'yesterday']) expect(band.querySelector(`[data-example="${id}"]`)).not.toBeNull()
    await waitFor(() => expect(band.querySelector('[data-strip-count]')).toHaveTextContent('42 songs analysed · 5 this week'))
    await user.click(band.querySelector('[data-example="creep"]') as HTMLElement)
    await waitFor(() => expect(document.querySelector('[data-song-bar]')).toHaveTextContent('Creep—Radiohead'))
    expect(loadSongs()).toHaveLength(0) // shown, not kept
  })
})

describe('block 7 — another way to hear it, in the page', () => {
  const R3 = ['[Verse]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am', '[Chorus]', 'Am  Dm  E7  Am', 'Am  Dm  E7  Am', '[Outro]', 'C   F   G   C', 'C   F   G   C', 'C   F   G   C', 'C   F   G   C'].join('\n')

  it('one line under the key in the ⓘ popover, the stretch outlined, and reading_shown only once it is on screen', async () => {
    setFlagsForTest([...ALL, 'readings', 'readings.r3'])
    setApiForTest(fakeApi())
    const user = await analyse(R3)
    expect(document.querySelectorAll('[data-reading-span]').length).toBeGreaterThan(0)
    expect(sent.some((r) => r.kind === 'event' && (r as { name: string }).name === 'reading_shown')).toBe(false)
    await user.hover(screen.getByRole('button', { name: /about this key/i }))
    const line = document.querySelector('[data-reading="r3"]') as HTMLElement
    expect(line).not.toBeNull()
    expect(line.textContent).toMatch(/C/)
    expect(sent.filter((r) => r.kind === 'event' && (r as { name: string }).name === 'reading_shown')).toEqual([{ kind: 'event', name: 'reading_shown', detail: 'r3' }])
  })

  it('says nothing with the flag off, and nothing when the rule is off', async () => {
    setFlagsForTest([...ALL, 'readings'])
    setApiForTest(fakeApi())
    const user = await analyse(R3)
    await user.hover(screen.getByRole('button', { name: /about this key/i }))
    expect(document.querySelector('[data-reading]')).toBeNull()
    expect(document.querySelectorAll('[data-reading-span]').length).toBe(0)
  })
})
