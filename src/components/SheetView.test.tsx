import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { analyseSong } from '../lib/analysis'
import { FUNCTION_COLOURS } from '../lib/colour'
import { setLocale } from '../lib/i18n/useLocale'
import { flattenChords, parseSong } from '../lib/parser'
import { SheetView } from './SheetView'

/*
  The sheet is the pasted text with two things done to it: chords coloured
  by function and named in the chosen language. Everything else — the words,
  the columns, the section names — must come through untouched.
*/

const SHEET = `[Verse]
C        G        Am       F
lorem ipsum dolor sit amet cons
[Chorus]
F   G   C
dolor sit`

function setup(sheet = SHEET, opts: { solfege?: boolean; selected?: number | null; onSelect?: (i: number) => void } = {}) {
  const song = parseSong(sheet)
  const chords = analyseSong(flattenChords(song), { tonic: 'C', mode: 'ionian' })
  const picks: number[] = []
  render(
    <SheetView
      song={song}
      chords={chords}
      selected={opts.selected ?? null}
      onSelect={opts.onSelect ?? ((i) => picks.push(i))}
      colourMode="function"
      solfegeChords={opts.solfege ?? false}
    />,
  )
  return { song, chords, picks }
}

beforeEach(() => setLocale('en'))
afterEach(cleanup)

describe('the sheet', () => {
  it('keeps the words, the sections and the chords, in order', () => {
    setup()
    const doc = screen.getByRole('document', { name: 'sheet' })
    expect(within(doc).getByText('lorem ipsum dolor sit amet cons')).toBeTruthy()
    expect(within(doc).getByText('dolor sit')).toBeTruthy()
    const heads = within(doc).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(heads).toEqual(['Verse', 'Chorus'])
    const names = within(doc).getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['C', 'G', 'Am', 'F', 'F', 'G', 'C'])
  })

  it('colours each chord by what it does in the key', () => {
    setup()
    const [c, g, am, f] = screen.getAllByRole('button')
    const hex = (el: HTMLElement) => el.style.color
    const rgb = (h: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
      return `rgb(${r}, ${g}, ${b})`
    }
    expect(hex(c)).toBe(rgb(FUNCTION_COLOURS.tonic.hex))
    expect(hex(g)).toBe(rgb(FUNCTION_COLOURS.dominant.hex))
    expect(hex(am)).toBe(rgb(FUNCTION_COLOURS.tonic.hex))
    expect(hex(f)).toBe(rgb(FUNCTION_COLOURS.subdominant.hex))
  })

  it('keeps each chord over the syllable it was typed over', () => {
    setup()
    const row = screen.getAllByLabelText('chords')[0]
    // The row's text, spaces included, is the chord line as pasted.
    expect(row.textContent).toBe('C        G        Am       F')
  })

  it('names chords the way the language does, and nudges a longer name rather than overlapping', () => {
    setLocale('fr')
    setup('[V]\nC  G  Am F\nlorem ipsum', { solfege: true })
    const names = screen.getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['Do', 'Sol', 'Lam', 'Fa'])
    const row = screen.getAllByLabelText('chords')[0]
    // Do at 0, Sol wants 3 → 3, Lam wants 6 but Sol ends at 6 → 7, Fa wants 9 but Lam ends at 10 → 11.
    expect(row.textContent).toBe('Do Sol Lam Fa')
    expect(screen.getByText('lorem ipsum')).toBeTruthy()
  })

  it('selects a chord on click and shows which one is selected', () => {
    const { picks } = setup(SHEET, { selected: 2 })
    const buttons = screen.getAllByRole('button')
    fireEvent.click(buttons[5])
    expect(picks).toEqual([5])
    expect(buttons[2].style.boxShadow).not.toBe('')
    expect(buttons[3].style.boxShadow).toBe('')
  })

  it('shows a chord-only line with no lyric row under it', () => {
    setup('[Intro]\nC G\n\n[Verse]\nAm\nlorem')
    const doc = screen.getByRole('document', { name: 'sheet' })
    expect(within(doc).queryByText('', { selector: 'div:empty' })).toBeNull()
    expect(within(doc).getByText('lorem')).toBeTruthy()
  })
})
