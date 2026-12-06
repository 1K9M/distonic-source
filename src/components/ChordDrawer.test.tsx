import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyseSong } from '../lib/analysis'
import { detectKeys } from '../lib/key'
import { flattenChords, parseSong } from '../lib/parser'
import { setLocale } from '../lib/i18n/useLocale'
import { ChordDrawer } from './ChordDrawer'

/*
  The drawer is the panel that used to be permanently open, made askable. Three
  claims are worth pinning: the tabs load nothing until chosen (so the shapes
  cannot cost anything on a page nobody asked about guitar on), the choice is
  remembered, and the keyboard cannot fall out of it.
*/

const SHEET = `[Verse]
C    Am   F    G`

function setup(at = 0, over: Partial<Parameters<typeof ChordDrawer>[0]> = {}) {
  const song = parseSong(SHEET)
  const occurrences = flattenChords(song)
  const keys = detectKeys(occurrences)
  const chords = analyseSong(occurrences, keys.home)
  const onClose = vi.fn()
  render(
    <>
      <button type="button" data-opener>
        the card
      </button>
      <ChordDrawer
        chord={chords[at]}
        centre={keys.home}
        home={keys.home}
        colourMode="function"
        level={2}
        tuningId="e-standard"
        onTuningChange={vi.fn()}
        onClose={onClose}
        {...over}
      />
    </>,
  )
  return { onClose, chords }
}

beforeEach(() => {
  setLocale('en')
  sessionStorage.clear()
})
afterEach(cleanup)

describe('the chord drawer', () => {
  it('leads with the chord, what it does and the notes in it', () => {
    setup(1)
    const drawer = screen.getByRole('dialog', { name: 'Chord detail' })
    expect(within(drawer).getByRole('heading', { name: 'Am' })).toBeTruthy()
    const header = drawer.querySelector('header')!
    expect(header.textContent).toMatch(/(tonic|subdominant|dominant|modal|chromatic) — [ivIV]/)
    expect(header.textContent).toMatch(/A · C · E/)
  })

  it('renders only the tab you are on', async () => {
    const user = userEvent.setup()
    setup()
    const drawer = screen.getByRole('dialog', { name: 'Chord detail' })
    expect(within(drawer).queryByLabelText(/^tuning$/i)).toBeNull()
    expect(within(drawer).queryByRole('img', { name: /fretboard/i })).toBeNull()

    await user.click(within(drawer).getByRole('tab', { name: /guitar/i }))
    expect(within(drawer).getByLabelText(/^tuning$/i)).toBeTruthy()
    expect(within(drawer).getByRole('img', { name: /fretboard/i })).toBeTruthy()
    // And the theory is gone in its turn: one question at a time.
    expect(within(drawer).queryByRole('tab', { name: /chord/i })!.getAttribute('aria-selected')).toBe('false')
  })

  it('remembers the tab for the session, so the next chord opens where you were', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByRole('tab', { name: /scale/i }))
    cleanup()
    setup(2)
    expect(screen.getByRole('tab', { name: /scale/i }).getAttribute('aria-selected')).toBe('true')
  })

  it('closes on ESC, the button and the key alike', async () => {
    const user = userEvent.setup()
    const { onClose } = setup()
    await user.click(screen.getByRole('button', { name: /^close$/i }))
    expect(onClose).toHaveBeenCalledTimes(1)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('traps Tab inside while open and gives focus back to what opened it', async () => {
    const user = userEvent.setup()
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const { unmount } = render(
      <ChordDrawer
        {...(() => {
          const song = parseSong(SHEET)
          const occurrences = flattenChords(song)
          const keys = detectKeys(occurrences)
          return {
            chord: analyseSong(occurrences, keys.home)[0],
            centre: keys.home,
            home: keys.home,
            colourMode: 'function' as const,
            level: 2 as const,
            tuningId: 'e-standard',
            onTuningChange: vi.fn(),
            onClose: vi.fn(),
          }
        })()}
      />,
    )
    const drawer = screen.getByRole('dialog', { name: 'Chord detail' })
    await user.tab()
    expect(drawer.contains(document.activeElement)).toBe(true)
    for (let i = 0; i < 12; i++) await user.tab()
    expect(drawer.contains(document.activeElement)).toBe(true)

    unmount()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })
})
