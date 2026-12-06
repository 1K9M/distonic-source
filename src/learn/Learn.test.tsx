import { render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONCEPTS, CONCEPT_IDS } from '../lib/learn/concepts'
import { PROGRESS_KEY, recordScore } from '../lib/learn/progress'
import { analyseSheet } from '../lib/learn/analyse'
import { TrickBadge } from '../components/TrickBadge'
import { LearnShell } from './LearnShell'
import { isLearnPath } from '../lib/learn/route'

/*
  The concept page, the map and the badge (phase 75). No sound in jsdom:
  the audio engine makes no context until enabled and none of this
  enables it. The gallery is a fake transport that answers three songs.
*/

vi.mock('../lib/gallery/transport', () => {
  return {
    httpGalleryTransport: () => ({
      async publish() {
        return { status: 500, body: null }
      },
      async get() {
        return { status: 404, body: null }
      },
      async learn(concept: string) {
        if (concept === 'flat-seven') return { status: 0, body: null }
        return concept === 'borrowed-iv'
          ? { status: 200, body: { songs: [{ id: 'abcdefgh', title: 'Wonder Song', artist: 'The Band', key: null, ordinal: 2, section: 'chorus', symbol: 'Fm' }], total: 31, count: 4, section: 'chorus' } }
          : { status: 200, body: { songs: [], total: 31, count: 0, section: null } }
      },
    }),
  }
})

beforeEach(() => localStorage.removeItem(PROGRESS_KEY))
afterEach(() => localStorage.removeItem(PROGRESS_KEY))

describe('the map', () => {
  it('lists every concept under its tier, with a play button and a link, and a tick once aced', () => {
    recordScore('flat-seven', 3)
    render(<LearnShell pathname="/learn" />)
    for (const id of CONCEPT_IDS) {
      const tile = document.querySelector(`[data-concept-tile="${id}"]`)!
      expect(tile).toBeTruthy()
      expect(within(tile as HTMLElement).getByRole('link').getAttribute('href')).toBe(`/learn/${id}`)
      expect(within(tile as HTMLElement).getByRole('button', { pressed: false })).toBeTruthy()
    }
    expect(document.querySelectorAll('[data-tier]')).toHaveLength(4)
    expect(within(document.querySelector('[data-concept-tile="flat-seven"]') as HTMLElement).getByText('3/3 ✓')).toBeTruthy()
    expect(document.querySelector('[data-concept-tile="borrowed-iv"]')!.textContent).not.toContain('3/3')
  })

  it('routes: the map, a concept, and nothing else', () => {
    expect(isLearnPath('/learn')).toBe(true)
    expect(isLearnPath('/learn/borrowed-iv')).toBe(true)
    expect(isLearnPath('/learning')).toBe(false)
    expect(isLearnPath('/g')).toBe(false)
  })
})

describe('a concept page', () => {
  it('follows the template: tech line, key box, A/B chips with cards, what changes, boards, why, songs, practise, neighbours', async () => {
    const user = userEvent.setup()
    render(<LearnShell pathname="/learn/borrowed-iv" />)
    const page = document.querySelector('[data-concept="borrowed-iv"]') as HTMLElement
    expect(within(page).getByRole('heading', { level: 1 }).textContent).toBe('The bittersweet chord')
    expect(page.querySelector('[data-hook]')!.textContent).toContain('One note drops a single fret')
    expect(page.querySelector('[data-tech]')!.textContent).toBe('minor iv · borrowed from the parallel minor · modal mixture')
    // Key box: seven natural chords, I and IV lit, Fm beyond the divider with its note.
    const box = page.querySelector('[data-key-box]') as HTMLElement
    expect([...box.querySelectorAll('[data-key-row] [data-chip-key]')].map((e) => e.getAttribute('data-chip-key'))).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°'])
    expect(box.querySelector('[data-outside]')!.textContent).toContain('Fm')
    expect(box.querySelector('[data-outside]')!.textContent).toContain('is not one of C major')
    // A first, four chips each, with numeral and quality; the borrowed chip carries its role.
    const chips = () => [...page.querySelectorAll('[data-ab-chips] [data-chip]')].map((e) => e.getAttribute('data-chip'))
    expect(page.querySelector('[data-ab]')!.getAttribute('data-ab')).toBe('plain')
    expect(chips()).toEqual(['C', 'F', 'F', 'C'])
    await user.click(within(page).getByRole('radio', { name: 'B · With the move' }))
    expect(chips()).toEqual(['C', 'F', 'Fm', 'C'])
    const fm = page.querySelector('[data-ab-chips] [data-chip="Fm"]') as HTMLElement
    expect(fm.textContent).toContain('iv')
    expect(fm.textContent).toContain('minor')
    expect(fm.textContent).toContain('borrowed')
    // Hover opens the chord card with notes and intervals in frets.
    await user.hover(fm)
    const card = page.querySelector('[data-chord-card="Fm"]') as HTMLElement
    expect(card.textContent).toContain('A♭')
    expect(card.textContent).toContain('minor 3rd')
    expect(card.textContent).toContain('3 fr')
    // What changes: F vs Fm, the moving note down one fret, and both into C.
    const changes = page.querySelector('[data-changes]') as HTMLElement
    expect(changes.textContent).toContain('A → A♭ down 1 fret')
    expect(changes.textContent).toContain('A♭ → G down 1 fret')
    expect(changes.textContent).toContain('C stays')
    // Boards follow B: F → Fm then Fm → C, arrows from the same data.
    const boards = [...page.querySelectorAll('[data-boards]')].map((e) => e.getAttribute('data-boards'))
    expect(boards).toEqual(['F→Fm', 'Fm→C'])
    expect(page.querySelector('[data-arrows]')!.textContent).toContain('A → A♭ · down 1 fret')
    await user.click(within(page).getByRole('radio', { name: 'A · Plain' }))
    expect([...page.querySelectorAll('[data-boards]')].map((e) => e.getAttribute('data-boards'))).toEqual(['F→C'])
    // Whole-neck toggle.
    await user.click(page.querySelector('[data-neck="whole"]') as HTMLElement)
    expect(page.querySelector('[data-neck="whole"]')!.getAttribute('aria-checked')).toBe('true')
    // Key-aware: in G the outside chord is Cm and the moving note is E → E♭.
    await user.click(within(page).getByRole('radio', { name: 'G' }))
    expect(box.querySelector('[data-outside]')!.textContent).toContain('Cm')
    expect(page.querySelector('[data-changes]')!.textContent).toContain('E → E♭ down 1 fret')
    await user.click(within(page).getByRole('radio', { name: 'C' }))
    expect(page.querySelector('[data-why]')!.textContent).toContain('modal mixture')
    expect(page.querySelector('[data-further]')!.textContent).toContain('parallel minor vs relative minor')
    const songs = await within(page).findByText('Wonder Song')
    expect(songs.closest('a')!.getAttribute('href')).toBe('/g/abcdefgh/wonder-song-the-band#at=2')
    expect(within(page).getByText(/In G, play C → Cm → G/)).toBeTruthy()
    const next = page.querySelector('[data-next]') as HTMLElement
    expect(within(next).getByRole('link', { name: /The rock chord/ }).getAttribute('href')).toBe('/learn/flat-seven')
    await within(page).findByText(/Appears in 13% of gallery songs, mostly in the chorus/)
    expect(page.textContent).not.toContain('lorem')
  })

  it('key-lift shows two key rows, the shared chords, the second half a step up, and the join', () => {
    render(<LearnShell pathname="/learn/key-lift" />)
    const page = document.querySelector('[data-concept="key-lift"]') as HTMLElement
    const rows = page.querySelectorAll('[data-key-row]')
    expect(rows).toHaveLength(2)
    expect([...rows[1].querySelectorAll('[data-chip-key]')].map((e) => e.getAttribute('data-chip-key'))).toEqual(['D', 'Em', 'F#m', 'G', 'A', 'Bm', 'C#°'])
    expect(page.querySelector('[data-lifted-row]')!.textContent).toContain('Em, G')
    const changes = page.querySelector('[data-changes]') as HTMLElement
    expect(changes.textContent).toContain('up 2 frets')
    expect(changes.textContent).toContain('F → F♯ up 1 fret')
    expect(page.querySelector('[data-lift-shift]')!.textContent).toContain('+2 frets')
  })

  it('secondary-dominant marks D7 as V/V outside the key with the raised note named', () => {
    render(<LearnShell pathname="/learn/secondary-dominant" />)
    const page = document.querySelector('[data-concept="secondary-dominant"]') as HTMLElement
    const outside = page.querySelector('[data-outside]') as HTMLElement
    expect(outside.textContent).toContain('D7')
    expect(outside.textContent).toContain('V/V')
    expect(outside.textContent).toContain('it contains F♯')
    expect(outside.textContent).toContain('dominant of G')
  })

  it('every concept has a song list and a "try it" link — all ten are detectable now', async () => {
    for (const id of CONCEPT_IDS) expect(CONCEPTS[id].engineTags.length, id).toBeGreaterThan(0)
    render(<LearnShell pathname="/learn/two-five-one" />)
    const page = document.querySelector('[data-concept="two-five-one"]') as HTMLElement
    expect(page.querySelector('#songs')).toBeTruthy()
    expect(within(page).getByRole('heading', { level: 1 }).textContent).toBe('The smooth way home')
    // No songs: no stats line either (block 4).
    await within(page).findByText(/More songs appear here/)
    expect(page.querySelector('[data-stats]')).toBeNull()
    // A phrase-ending page: three slots, and the word is "phrase".
    expect(page.querySelector('[data-sandbox]')!.textContent).toContain('3 slots')
    expect(page.querySelector('[data-sandbox]')!.textContent).toContain('phrase')
    // ii–V–I: Dm7 and G7 are natural chords of the key, so nothing sits outside; the 7ths show as added notes.
    expect(page.querySelector('[data-outside]')).toBeNull()
    expect(page.querySelector('[data-changes]')!.textContent).toContain('D added')
  })

  it('the quiz asks three questions, hides chord names until answered, and records the score in this browser only', async () => {
    const user = userEvent.setup()
    render(<LearnShell pathname="/learn/borrowed-iv" />)
    const page = document.querySelector('[data-concept="borrowed-iv"]') as HTMLElement
    await user.click(within(page).getByRole('button', { name: 'Start' }))
    for (let i = 0; i < 3; i++) {
      const q = page.querySelector('[data-quiz]') as HTMLElement
      const type = q.getAttribute('data-quiz')
      // Before the answer, no slot shows a chord name.
      for (const slot of q.querySelectorAll('[data-slot]')) expect(slot.textContent).toMatch(/^\d+$/)
      if (type === 'which') await user.click(within(q).getAllByRole('button', { name: /^(A|B)$/ })[0])
      else if (type === 'spot') await user.click(q.querySelector('button[data-slot]') as HTMLElement)
      else await user.click([...q.querySelectorAll('button')].find((b) => b.textContent === 'The bittersweet chord')!)
      expect(q.querySelector('[data-answered]')).toBeTruthy()
      // Answered: the names are revealed.
      expect([...q.querySelectorAll('[data-slot]')].some((slot) => /^[A-G]/.test(slot.textContent ?? ''))).toBe(true)
      await user.click(within(q).getByRole('button', { name: '→' }))
    }
    const done = page.querySelector('[data-quiz="done"]') as HTMLElement
    expect(done).toBeTruthy()
    const score = Number(done.getAttribute('data-score'))
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!)['borrowed-iv']).toBe(score)
    expect(done.textContent).toContain(`${score} out of 3`.replace('3 out of 3', '3 out of 3'))
  })
})

describe('a failed song load (phase 76, block 4)', () => {
  it('shows a retry, not "no songs", and no stats line', async () => {
    render(<LearnShell pathname="/learn/flat-seven" />)
    const page = document.querySelector('[data-concept="flat-seven"]') as HTMLElement
    await within(page).findByRole('button', { name: /try again/ }, { timeout: 10_000 })
    expect(page.querySelector('[data-songs-none]')).toBeNull()
    expect(page.querySelector('[data-stats]')).toBeNull()
  })
})

describe('the badge on an analysis', () => {
  const sheet = '[Verse]\nC  F  G  C\n[Chorus]\nC  F  Fm  C'
  it('names the most interesting concept, links to its page, and lists the places', async () => {
    const user = userEvent.setup()
    const { chords, sectionNames } = analyseSheet(sheet, 'C ionian')
    const onSelect = vi.fn()
    render(<TrickBadge chords={chords} sectionNames={sectionNames} onSelect={onSelect} />)
    const badge = document.querySelector('[data-trick]') as HTMLElement
    expect(badge.getAttribute('data-trick')).toBe('borrowed-iv')
    expect(within(badge).getByRole('link').getAttribute('href')).toBe('/learn/borrowed-iv')
    await user.click(within(badge).getByRole('button', { name: 'Fm' }))
    expect(onSelect).toHaveBeenCalledWith(6)
  })
  it('is absent when nothing in the registry was found, and becomes a filter with ?learn=', () => {
    const plain = analyseSheet('[Verse]\nC  Am  C  Am', 'C ionian')
    const { container } = render(<TrickBadge chords={plain.chords} sectionNames={plain.sectionNames} onSelect={() => {}} />)
    expect(container.querySelector('[data-trick]')).toBeNull()
    const { chords, sectionNames } = analyseSheet(sheet, 'C ionian')
    render(<TrickBadge chords={chords} sectionNames={sectionNames} onSelect={() => {}} filter="three-chords" />)
    const badge = document.querySelector('[data-trick="three-chords"]') as HTMLElement
    expect(badge.getAttribute('data-places')).toBe('1')
    expect(CONCEPTS['three-chords'].interestRank).toBe(11)
  })
})
