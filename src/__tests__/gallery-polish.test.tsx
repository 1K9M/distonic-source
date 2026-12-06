import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { setFlagsForTest, type Flag } from '../lib/flags'
import { setApiForTest, type ApiTransport } from '../lib/api/transport'
import { setLocale } from '../lib/i18n/useLocale'
import { CREEP } from '../lib/__tests__/fixtures/overview-songs'
import { atPhoneWidth } from './phone'

/* Gallery polish: the overview (1), the smaller stage (2), the gallery strip gone (3), New song's accent (4). */

const quiet: ApiTransport = {
  publish: async () => ({ status: 0, body: null }),
  update: async () => ({ status: 0, body: null }),
  unpublish: async () => ({ status: 0, body: null }),
  artists: async () => ({ status: 200, body: { results: [] } }),
  songs: async () => ({ status: 200, body: { results: [] } }),
  vote: async () => ({ status: 0, body: null }),
  votes: async () => ({ status: 200, body: { up: 0, mine: 0 } }),
  requests: async () => ({ status: 200, body: { requests: [] } }),
  request: async () => ({ status: 0, body: null }),
  home: async () => ({ status: 0, body: null }),
  feedback: async () => ({ status: 0, body: null }),
}

const ON: Flag[] = ['ui.toolbar', 'ui.save-dialog', 'ui.share', 'votes', 'growth', 'home', 'overview', 'stage.compact', 'ui.accent-new-song', 'feedback']

beforeEach(() => {
  localStorage.clear()
  setLocale('en')
  setFlagsForTest(ON)
  setApiForTest(quiet)
})
afterEach(() => {
  cleanup()
  setFlagsForTest(null)
  setApiForTest(null)
})

async function analyse(sheet: string) {
  const user = userEvent.setup()
  render(<App />)
  await user.click(document.querySelector('[data-new-song]') as HTMLElement)
  await user.click(screen.getByLabelText(/paste your chords/i))
  await user.paste(sheet)
  await user.click(screen.getByRole('button', { name: /^analyse$/i }))
  return user
}

describe('block 1 — the overview', () => {
  it('is on screen without a click, above the chord map, and the ⓘ popover is gone', async () => {
    await analyse(CREEP)
    const block = document.querySelector('[data-overview]') as HTMLElement
    expect(block).not.toBeNull()
    // The owner, 2026-10-02: no heading line on a desk.
    expect(within(block).queryByRole('heading', { name: 'Overview' })).toBeNull()
    expect(block.querySelector('[data-overview-key]')).toHaveTextContent('G Ionian — its sections come to rest on G.')
    expect(within(block).getByRole('link', { name: 'The bittersweet chord' }).getAttribute('href') ?? '').toMatch(/^\/learn\/borrowed-iv$/)
    expect(block.querySelector('[data-overview-outside]')).toHaveTextContent('Cm (iv)')
    // Practise next gives way to one /learn link the song fits (the owner, 2026-10-03: even if linked above).
    expect(block.querySelector('[data-overview-practise]')).toBeNull()
    expect(block.querySelector('[data-overview-learn] a')!.getAttribute('href')).toBe('/learn/borrowed-iv')
    expect(block.querySelectorAll('p').length).toBeLessThanOrEqual(4)
    expect(screen.queryByRole('button', { name: /about this key/i })).toBeNull()
    // Above the map: the block comes before the first chord card in the document.
    const card = document.querySelector('[data-chord-card]') as HTMLElement
    expect(block.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('in French, the fixed words are French', async () => {
    await analyse(CREEP)
    await act(async () => setLocale('fr'))
    const block = document.querySelector('[data-overview]') as HTMLElement
    expect(block).toHaveTextContent('Hors de la tonalité')
    expect(block).toHaveTextContent('Sol ionien')
  })

  it('with the flag off, the ⓘ popover is back and no overview is drawn', async () => {
    setFlagsForTest(ON.filter((f) => f !== 'overview'))
    await analyse(CREEP)
    expect(document.querySelector('[data-overview]')).toBeNull()
    await waitFor(() => expect(screen.getByRole('button', { name: /about this key/i })).toBeInTheDocument())
  })
})

describe('block 2 — a smaller stage', () => {
  it('the piano is 140px on a desk, the map dense and held to the reading column; a key still sounds', async () => {
    await analyse(CREEP)
    const svg = document.querySelector('[data-stage-piano] svg') as SVGElement
    expect(svg.getAttribute('height')).toBe('140')
    const map = document.querySelector('[data-chord-map]') as HTMLElement
    expect(map.dataset.dense).toBe('1')
    expect(map.className).toContain('max-w-[760px]')
    const card = document.querySelector('[data-chord-card]') as HTMLElement
    expect(card.style.width).toBe('140px')
    expect(card.style.height).toBe('50px')
    expect(document.querySelector('[data-white-key]')).not.toBeNull()
  })

  it('110px on a phone', async () => {
    atPhoneWidth()
    await analyse(CREEP)
    expect((document.querySelector('[data-stage-piano] svg') as SVGElement).getAttribute('height')).toBe('110')
  })
})

describe('block 4 — New song in the accent', () => {
  it('is filled in Save\'s green, with a focus ring, as tall as its neighbours', async () => {
    await analyse(CREEP)
    const btn = document.querySelector('[data-new-song]') as HTMLElement
    const save = document.querySelector('[data-save]') as HTMLElement
    expect(btn.dataset.accent).toBe('1')
    for (const c of ['bg-[#7ad898]', 'hover:bg-[#8be0a4]', 'focus-visible:ring-2']) expect(btn.className).toContain(c)
    for (const c of ['min-h-[44px]', 'sm:min-h-[32px]']) {
      expect(btn.className).toContain(c)
      expect(save.className).toContain(c)
    }
    btn.focus()
    expect(document.activeElement).toBe(btn)
  })
})

describe('thumbs, small and under the overview (2026-09-28)', () => {
  it('sit right after the overview, before the piano and the map, on a published song', async () => {
    const { rememberSong, updateSong, loadSongs } = await import('../lib/storage')
    const { rememberOpened } = await import('../lib/storage')
    rememberSong(CREEP, 'Creep', undefined, undefined, undefined, ['G', 'B', 'C', 'Cm'])
    const id = loadSongs()[0].id
    updateSong(id, { galleryEntryId: 'abcdefgh', publishState: 'published', artist: 'Radiohead' })
    rememberOpened(id)
    render(<App />)
    const thumbs = await waitFor(() => {
      const t = document.querySelector('[data-thumbs]') as HTMLElement | null
      expect(t).not.toBeNull()
      expect(document.querySelector('[data-overview]')).not.toBeNull()
      return t as HTMLElement
    })
    const overview = document.querySelector('[data-overview]') as HTMLElement
    const piano = thumbs.closest('[data-stage]')!.querySelector('[data-stage-piano]') as HTMLElement
    expect([overview.compareDocumentPosition(thumbs), thumbs.compareDocumentPosition(piano), document.querySelectorAll('[data-thumbs]').length]).toEqual([4, 4, 1])
    expect(within(thumbs).getByRole('button', { name: 'I like this song' }).className).toContain('h-8')
  })
})

describe('polish 2 — A: outside the key, in the key row', () => {
  it('lists the song\'s outside chords beside the key\'s own, with numerals; a click selects where it plays; the overview line is gone', async () => {
    setFlagsForTest([...ON, 'strip.outside'])
    const user = await analyse(CREEP)
    const pills = document.querySelector('[data-outside-pills]') as HTMLElement
    expect(pills).not.toBeNull()
    expect(pills).toHaveTextContent(/Outside the key/i)
    const cm = pills.querySelector('[data-outside-chord="Cm"]') as HTMLElement
    expect(cm).toHaveTextContent('Cmiv')
    expect(document.querySelector('[data-mode-pills]')!.compareDocumentPosition(pills) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(document.querySelector('[data-overview-outside]')).toBeNull()
    await user.click(cm)
    const card = document.querySelector('[data-chord-card][aria-pressed="true"]') as HTMLElement
    expect(card.dataset.symbol).toBe('Cm')
  })
})

describe('polish 2 — B: thumbs on the overview\'s title line', () => {
  it('sit in the heading row, not as a section of their own', async () => {
    setFlagsForTest([...ON, 'thumbs.inline'])
    const { rememberSong, updateSong, loadSongs, rememberOpened } = await import('../lib/storage')
    rememberSong(CREEP, 'Creep', undefined, undefined, undefined, ['G', 'B', 'C', 'Cm'])
    const id = loadSongs()[0].id
    updateSong(id, { galleryEntryId: 'abcdefgh', publishState: 'published' })
    rememberOpened(id)
    render(<App />)
    const thumbs = await waitFor(() => {
      const t = document.querySelector('[data-thumbs]') as HTMLElement | null
      expect(t).not.toBeNull()
      return t as HTMLElement
    })
    expect(thumbs.dataset.inline).toBe('1')
    // No heading line now: the thumbs share the key line's row.
    const keyRow = (document.querySelector('[data-overview] [data-overview-key]') as HTMLElement).parentElement!.parentElement!
    expect(keyRow.contains(thumbs)).toBe(true)
    expect(document.querySelectorAll('[data-thumbs]').length).toBe(1)
  })
})

describe('polish 2 — C: liner notes in the overview and the drawer', () => {
  it('the overview shows every section\'s paragraph in order with the engine\'s links, and the inside clause', async () => {
    const { Overview } = await import('../components/Overview')
    const { overviewFor } = await import('../lib/overview')
    const { analyseSheet } = await import('../lib/learn/analyse')
    const { detectKeys } = await import('../lib/key')
    const { flattenChords, parseSong } = await import('../lib/parser')
    const a = analyseSheet(CREEP, null)
    const data = overviewFor(a.chords, detectKeys(flattenChords(parseSong(CREEP))), a.detections)!
    const liner = {
      sections: [
        { section: 'verse', text: 'Verse text with Cm.', concepts: [] },
        { section: 'chorus', text: 'Chorus text with Cm.', concepts: ['borrowed-iv'] },
      ],
      inside: [{ section: 'intro', clause: 'the intro stays inside G major' }],
      chords: [],
    }
    render(<Overview data={data} liner={liner} hideOutside />)
    const paras = [...document.querySelectorAll('[data-liner-section]')].map((p) => (p as HTMLElement).dataset.linerSection)
    expect(paras).toEqual(['verse', 'chorus'])
    expect(document.querySelector('[data-liner-section="chorus"] a')!.getAttribute('href')).toBe('/learn/borrowed-iv')
    expect(document.querySelector('[data-liner-inside]')).toHaveTextContent('The intro stays inside G major.')
    expect(document.querySelector('[data-overview-move]')).toBeNull()
  })

  it('the drawer says what this chord does here instead of the template points, with its link; without notes, the template', async () => {
    const { ChordDrawer } = await import('../components/ChordDrawer')
    const { analyseSheet } = await import('../lib/learn/analyse')
    const a = analyseSheet(CREEP, null)
    const cm = a.chords.find((c) => c.symbol === 'Cm')!
    const props = { chord: cm, centre: a.home, home: a.home, colourMode: 'function' as const, level: 2 as const, tuningId: 'e-standard', onTuningChange: () => {}, onClose: () => {}, onPlay: () => {}, inline: true as const }
    const { rerender } = render(<ChordDrawer {...props} linerNote={{ text: 'Cm here borrows the minor iv and falls back to G.', concept: 'borrowed-iv' }} />)
    expect(document.querySelector('[data-liner-chord]')).toHaveTextContent('Cm here borrows the minor iv and falls back to G.')
    expect(screen.getByRole('link', { name: /The bittersweet chord/ })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/suddenly/i)
    rerender(<ChordDrawer {...props} linerNote={null} />)
    expect(document.querySelector('[data-liner-chord]')).toBeNull()
  })
})
