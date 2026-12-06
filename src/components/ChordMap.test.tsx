import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyseSong } from '../lib/analysis'
import { detectKeys } from '../lib/key'
import { flattenChords, parseSong } from '../lib/parser'
import { setLocale } from '../lib/i18n/useLocale'
import { ChordMap } from './ChordMap'

/*
  The map replaces the key-aligned ribbon: playing order, left to right, one
  row per section. These tests pin the two claims that made the change worth
  making — that the order on screen is the order you play, and that a section's
  key is printed only where it is news.
*/

const SHEET = `[Verse]
C    Am   F    G
[Chorus]
F    G    C    C`

function setup(sheet = SHEET, over: Partial<Parameters<typeof ChordMap>[0]> = {}) {
  const song = parseSong(sheet)
  const occurrences = flattenChords(song)
  const keys = detectKeys(occurrences)
  const chords = analyseSong(occurrences, (o) => keys.sections.find((s) => s.sectionIndex === o.sectionIndex)!.centre)
  render(
    <ChordMap
      chords={chords}
      sectionNames={song.sections.map((s) => s.name)}
      keys={keys}
      home={keys.home}
      colourMode="function"
      selected={null}
      onSelect={() => {}}
      {...over}
    />,
  )
  return { chords, keys }
}

beforeEach(() => setLocale('en'))
afterEach(cleanup)

describe('the chord map', () => {
  it('draws one row per section, in playing order', () => {
    setup()
    const rows = [...document.querySelectorAll('[data-map-row]')]
    expect(rows).toHaveLength(2)
    expect(rows[0].querySelector('[data-section-gutter] button')!.textContent).toBe('Verse')
    expect(rows[1].querySelector('[data-section-gutter] button')!.textContent).toBe('Chorus')
    const cards = [...document.querySelectorAll('[data-chord-card]')].map((el) =>
      el.querySelector('span')!.textContent,
    )
    expect(cards).toEqual(['C', 'Am', 'F', 'G', 'F', 'G', 'C', 'C'])
  })

  it('names each card by what it is and what it does, as the ribbon did', () => {
    setup()
    expect(screen.getAllByTitle(/^Am — vi — /).length).toBe(1)
  })

  it('says nothing about a section that is in the song’s own key', () => {
    setup()
    expect(document.querySelector('[data-section-key]')).toBeNull()
  })

  it('prints the key of a section the reader has corrected, and marks it as theirs', () => {
    // App hands the map `shownKeys` — detection with the corrections applied —
    // and the override map alongside, which is what says whose answer it is.
    const { keys } = setup(SHEET)
    cleanup()
    const corrected = { tonic: 'A', mode: 'aeolian' as const }
    setup(SHEET, {
      keys: { ...keys, sections: keys.sections.map((s) => (s.sectionIndex === 1 ? { ...s, centre: corrected } : s)) },
      keyOverrides: new Map([[1, corrected]]),
    })
    const printed = [...document.querySelectorAll('[data-section-key]')]
    expect(printed).toHaveLength(1)
    expect(printed[0].textContent).toMatch(/in A Aeolian/)
    expect(printed[0].textContent).toMatch(/set by you/)
  })

  it('selects a chord on click and shows which one is selected', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    setup(SHEET, { onSelect, selected: 2 })
    await user.click(document.querySelector('[data-chord-card="5"]') as HTMLElement)
    expect(onSelect).toHaveBeenCalledWith(5)
    expect(document.querySelector('[data-chord-card="2"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('[data-chord-card="5"]')!.getAttribute('aria-pressed')).toBe('false')
  })

  it('offers the section key to be set by hand from the gutter', async () => {
    const onEditKey = vi.fn()
    const user = userEvent.setup()
    setup(SHEET, { onEditKey })
    await user.click(screen.getAllByTitle("Click to set this section's key by hand")[1])
    expect(onEditKey).toHaveBeenCalledWith(1)
  })
})
