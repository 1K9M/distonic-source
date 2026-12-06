import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { chromeFor } from '../lib/i18n/chrome'
import { loadSongs } from '../lib/storage'

/*
  A gallery page (phase 71): the app opens the entry's chords the way it
  opens the landing song — analysed, shown, not kept — and says so. And the
  share dialog publishes what the parser's chords say, never the words.
*/

const t = chromeFor('en')
const SENT: unknown[] = []

vi.mock('../lib/share/transport', () => ({
  httpShareTransport: () => ({ async put() { return null }, async get() { return null } }),
}))
vi.mock('../lib/gallery/transport', () => ({
  httpGalleryTransport: () => ({
    async publish(body: unknown) {
      SENT.push(body)
      return { status: 201, body: { id: 'abcdefgh', url: '/g/abcdefgh' } }
    },
    async learn() {
      return { status: 200, body: { songs: [], total: 0, count: 0, section: null } }
    },
    async get(id: string) {
      return id === 'abcdefgh'
        ? { status: 200, body: { id, title: 'Gallery Song', artist: 'The Band', chords: '[Verse]\nAm F C G\nAm F C G\n[Chorus]\nF G Am Am', key: null, versions: [{ id: 'zzzzzzz2', title: 'Gallery Song (live)', artist: 'The Band', key: 'A aeolian', opened: 4 }] } }
        : { status: 404, body: null }
    },
  }),
}))

beforeEach(() => {
  localStorage.clear()
  SENT.length = 0
  window.history.replaceState(null, '', '/')
})
afterEach(cleanup)

describe('a gallery page', () => {
  it('opens the entry analysed and not kept; no strip above it, the Report link in its footer (gallery polish, block 3)', async () => {
    window.history.replaceState(null, '', '/g/abcdefgh/gallery-song-the-band')
    render(<App />)
    expect(await screen.findByText('Gallery Song')).toBeTruthy()
    expect(screen.getByRole('button', { name: /^song key/i })).toBeTruthy()
    expect(loadSongs()).toEqual([])
    // The strip is gone, words and all: the banner, songs like this, Remix, "paste your own chords".
    const text = document.body.textContent ?? ''
    for (const gone of ['Chords only. Have the full sheet?', 'Songs that use the same ideas', 'paste your own chords', 'Other versions']) expect(text).not.toContain(gone)
    expect(screen.queryByRole('button', { name: /^remix$/i })).toBeNull()
    // The footer: the small print, then Report, mailing the owner about this page.
    const footer = document.querySelector('[data-gallery-footer]') as HTMLElement
    expect(footer).toHaveTextContent('Distonic — chords only; the words stay in your browser. Report')
    const report = footer.querySelector('[data-report]') as HTMLAnchorElement
    expect(report.textContent).toBe('Report')
    expect(report.getAttribute('href')).toBe(`mailto:contact@example.invalid?subject=${encodeURIComponent('Distonic gallery: report abcdefgh')}`)
  })
})

describe('publishing from the share dialog', () => {
  it('sends the chords and never a word of the sheet', async () => {
    const user = userEvent.setup()
    render(<App />)
    const box = screen.getByLabelText(/paste your chords/i)
    await user.click(box)
    await user.paste('Wonder Song - The Band\n[Verse]\nAm    F     C     G\nlorem ipsum dolor sit\nAm F C G\n[Chorus]\nF G Am Am\nconsectetur adipiscing')
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t.analyse}$`, 'i') }))
    // Share is a thing you do to this song, so it lives in the title menu now.
    await user.click(screen.getByRole('button', { name: /^song actions for /i }))
    await user.click(screen.getByRole('menuitem', { name: new RegExp(`^${t.share}$`, 'i') }))
    const dialog = await screen.findByRole('dialog', { name: t.shareDialogTitle })
    expect(dialog).toBeTruthy()
    await user.click(screen.getByRole('button', { name: new RegExp(t.sharePublish, 'i') }))
    expect((screen.getByLabelText(t.shareTitleLabel) as HTMLInputElement).value).toBe('Wonder Song')
    expect((screen.getByLabelText(t.shareArtistLabel) as HTMLInputElement).value).toBe('The Band')
    await user.click(screen.getByRole('checkbox', { name: t.sharePublishConfirm }))
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t.sharePublishButton}$`, 'i') }))
    expect(await screen.findByText(/distonic\.app\/g\/abcdefgh/)).toBeTruthy()
    expect(SENT).toHaveLength(1)
    const body = JSON.stringify(SENT[0])
    expect(body).toContain('Am    F     C     G')
    expect(body).not.toMatch(/lorem|ipsum|dolor|consectetur/)
    expect(SENT[0]).toMatchObject({ title: 'Wonder Song', artist: 'The Band' })
  })
})
