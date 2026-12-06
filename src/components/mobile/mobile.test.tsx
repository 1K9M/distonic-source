/**
 * Phase 91 (ui.mobile): the bottom sheet opens, closes and swaps; the scale
 * strip folds and remembers; the phone's stack folds to one octave; the
 * phone map never scrolls sideways.
 */
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyseSong } from '../../lib/analysis'
import { setLocale } from '../../lib/i18n/useLocale'
import { flattenChords, parseSong } from '../../lib/parser'
import { stackSections } from '../../lib/stackRows'
import type { TonalCentre } from '../../lib/types'
import { useScaleStrip } from '../../lib/useScaleStrip'
import { FOLD, PIANO, PhoneMap, StackRows } from '../MapViews'
import { ChordSheet, OctavePiano } from './ChordSheet'
import { ScaleStrip } from './ScaleStrip'

const B_MINOR: TonalCentre = { tonic: 'B', mode: 'aeolian' }
const SHEET = '[Intro]\nBm  F#  A  E\nG  D  Em  F#\n[Verse]\nBm  F#  A  E\nG  D  Em  F#'
const song = () => {
  const parsed = parseSong(SHEET)
  const chords = analyseSong(flattenChords(parsed), B_MINOR)
  return { chords, names: parsed.sections.map((s) => s.name) }
}

beforeEach(() => setLocale('en'))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  try {
    localStorage.clear()
  } catch {
    // no storage in this run
  }
})

/** The page as the phone draws it: the map, and the sheet over it for the chord last tapped. */
function Page({ onClose }: { onClose?: () => void }) {
  const { chords, names } = song()
  const [sel, setSel] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <PhoneMap chords={chords} sectionNames={names} selected={sel} colourMode="function" onSelect={(i) => { setSel(i); setOpen(true) }} />
      <ChordSheet open={open && sel !== null} onClose={() => { setOpen(false); onClose?.() }} label="Chord detail" swapKey={sel}>
        <p data-shown>{sel !== null ? chords[sel].symbol : ''}</p>
        <button type="button">inside</button>
      </ChordSheet>
    </>
  )
}

describe('the chord sheet (block 5)', () => {
  it('opens on a tap, as a dialog, at half height', () => {
    render(<Page />)
    expect(document.querySelector('[data-chord-sheet]')).toBeNull()
    fireEvent.click(document.querySelector('[data-chord-card="1"]')!)
    const sheet = screen.getByRole('dialog', { name: 'Chord detail' })
    expect(sheet.getAttribute('data-chord-sheet')).toBe('half')
    expect(screen.getByText('F#', { selector: '[data-shown]' })).toBeTruthy()
  })

  it('closes on Esc, on the dimmed page and on its handle dragged down', () => {
    const closed = vi.fn()
    render(<Page onClose={closed} />)
    fireEvent.click(document.querySelector('[data-chord-card="0"]')!)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(document.querySelector('[data-chord-sheet]')).toBeNull()

    fireEvent.click(document.querySelector('[data-chord-card="0"]')!)
    document.elementsFromPoint = () => [document.querySelector('[data-sheet-backdrop]')!]
    fireEvent.click(document.querySelector('[data-sheet-backdrop]')!, { clientX: 5, clientY: 5 })
    expect(document.querySelector('[data-chord-sheet]')).toBeNull()

    fireEvent.click(document.querySelector('[data-chord-card="0"]')!)
    const handle = document.querySelector('[data-sheet-handle]')!
    fireEvent.pointerDown(handle, { clientY: 400, pointerId: 1 })
    fireEvent.pointerMove(handle, { clientY: 520, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientY: 520, pointerId: 1 })
    expect(document.querySelector('[data-chord-sheet]')).toBeNull()
    expect(closed).toHaveBeenCalledTimes(3)
  })

  it('goes to full height when dragged up', () => {
    render(<Page />)
    fireEvent.click(document.querySelector('[data-chord-card="0"]')!)
    const handle = document.querySelector('[data-sheet-handle]')!
    fireEvent.pointerDown(handle, { clientY: 400, pointerId: 1 })
    fireEvent.pointerMove(handle, { clientY: 300, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientY: 300, pointerId: 1 })
    expect(document.querySelector('[data-chord-sheet]')!.getAttribute('data-chord-sheet')).toBe('full')
  })

  it('swaps its chord, staying open, when another chip is tapped through the dimmed page', () => {
    render(<Page />)
    fireEvent.click(document.querySelector('[data-chord-card="0"]')!)
    expect(screen.getByText('Bm', { selector: '[data-shown]' })).toBeTruthy()
    const other = document.querySelector<HTMLElement>('[data-chord-card="2"]')!
    document.elementsFromPoint = () => [document.querySelector('[data-sheet-backdrop]')!, other]
    fireEvent.click(document.querySelector('[data-sheet-backdrop]')!, { clientX: 50, clientY: 50 })
    expect(document.querySelector('[data-chord-sheet]')).not.toBeNull()
    expect(screen.getByText('A', { selector: '[data-shown]' })).toBeTruthy()
  })

  it('keeps Tab inside while open', () => {
    render(<Page />)
    fireEvent.click(document.querySelector('[data-chord-card="0"]')!)
    const inside = screen.getByRole('button', { name: 'inside' })
    inside.focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(document.querySelector('[data-chord-sheet]')!.contains(document.activeElement)).toBe(true)
  })

  it('closes when the page scrolls, after the tap that opened it', () => {
    const scroller = document.createElement('div')
    document.body.appendChild(scroller)
    const onClose = vi.fn()
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
    render(<ChordSheet open onClose={onClose} label="x" scroller={scroller}><p>x</p></ChordSheet>)
    fireEvent.scroll(scroller)
    expect(onClose, 'a scroll inside the grace is the opening tap').not.toHaveBeenCalled()
    now.mockReturnValue(2000)
    fireEvent.scroll(scroller)
    expect(onClose).toHaveBeenCalledTimes(1)
    scroller.remove()
  })

  it('has one piano: twelve equal keys from the root, the chord lit', () => {
    const onKey = vi.fn()
    render(<OctavePiano root={11} notes={[11, 2, 6]} onKey={onKey} />)
    const keys = [...document.querySelectorAll<HTMLElement>('[data-octave-piano] [data-key]')]
    expect(keys).toHaveLength(12)
    expect(keys.every((k) => k.style.width === '28px' && k.style.height === '90px')).toBe(true)
    expect(keys[0].getAttribute('aria-label')).toBe('B')
    expect(keys.filter((k) => k.hasAttribute('data-lit')).map((k) => k.getAttribute('aria-label'))).toEqual(['B', 'D', 'F#'])
    fireEvent.click(keys[3])
    expect(onKey).toHaveBeenCalledWith('D5')
  })
})

describe('the scale strip (block 2)', () => {
  it('is folded by default, opens and closes, and is remembered', () => {
    const { result, unmount } = renderHook(() => useScaleStrip())
    expect(result.current[0]).toBe(false)
    act(() => result.current[1]())
    expect(result.current[0]).toBe(true)
    unmount()
    const again = renderHook(() => useScaleStrip())
    expect(again.result.current[0], 'opened in this browser before').toBe(true)
    act(() => again.result.current[1]())
    expect(again.result.current[0]).toBe(false)
  })

  it('draws the key, a divider, the outside chords dashed; a tap picks', () => {
    const pick = vi.fn()
    const out = vi.fn()
    render(
      <ScaleStrip
        palette={[{ degree: 1, symbol: 'Bm', numeral: 'i', notes: ['B', 'D', 'F#'], function: 'tonic', used: true }] as never}
        colourMode="function"
        activeRoot={null}
        onPickChord={pick}
        outside={[{ symbol: 'F#', numeral: 'V', active: false, onPick: out }]}
      />,
    )
    const pill = document.querySelector<HTMLElement>('[data-palette-chord="Bm"]')!
    expect(pill.className).toMatch(/h-\[44px\]/)
    fireEvent.click(pill)
    expect(pick).toHaveBeenCalled()
    const o = document.querySelector<HTMLElement>('[data-outside-chord="F#"]')!
    expect(o.style.borderStyle).toBe('dashed')
    fireEvent.click(o)
    expect(out).toHaveBeenCalled()
    expect(screen.queryByText(/outside the key/i)).toBeNull()
  })
})

describe('the stack, folded to one octave (block 7)', () => {
  it('puts every note on twelve keys and marks the ones from another octave', () => {
    const { chords, names } = song()
    const sections = stackSections(chords, names, () => B_MINOR, PIANO)
    render(<StackRows sections={sections} chords={chords} sectionNames={names} keyW={28} selected={null} colourMode="function" onRow={() => {}} onNote={() => {}} fold={{ keyW: 24, gutter: 64 }} />)
    const stack = document.querySelector<HTMLElement>('[data-mv-stack]')!
    expect(stack.style.width).toBe(`${64 + 12 * 24}px`)
    expect(document.querySelectorAll('[data-fold-axis] span')).toHaveLength(12)
    const notes = [...document.querySelectorAll<HTMLElement>('[data-note]')]
    expect(notes.length).toBeGreaterThan(0)
    for (const n of notes) {
      const midi = Number(n.getAttribute('data-note'))
      const left = parseFloat(n.style.left)
      expect(left, `note ${midi} inside the octave`).toBeGreaterThanOrEqual(64)
      expect(left + parseFloat(n.style.width)).toBeLessThanOrEqual(64 + 12 * 24)
      const want = midi < FOLD.lo ? '8vb' : midi > FOLD.hi ? '8va' : null
      expect(n.getAttribute('data-octave')).toBe(want)
    }
    expect(notes.some((n) => n.getAttribute('data-octave'))).toBe(true)
  })
})

describe('the phone map (block 4)', () => {
  it('four chips a row, 44px, section names above, no line numbers or hint', () => {
    const { chords, names } = song()
    render(<PhoneMap chords={chords} sectionNames={names} selected={2} colourMode="function" onSelect={() => {}} />)
    const grids = document.querySelectorAll('[data-phone-map] .grid-cols-4')
    expect(grids.length).toBe(4)
    expect([...document.querySelectorAll('[data-mv-section]')].map((x) => x.textContent)).toEqual(['Intro', 'Verse'])
    expect(document.querySelector('[data-glow]')!.getAttribute('data-chord-card')).toBe('2')
    expect(document.querySelectorAll('[data-lit]').length).toBe(2)
    expect(document.body.textContent).not.toMatch(/click a chord/)
  })
})
