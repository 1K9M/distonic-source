import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyseSong } from '../lib/analysis'
import { setFlagsForTest } from '../lib/flags'
import { setLocale } from '../lib/i18n/useLocale'
import { flattenChords, parseSong } from '../lib/parser'
import { stackSections } from '../lib/stackRows'
import type { TonalCentre } from '../lib/types'
import { ViewToggle } from './Header'
import { CompactMap, PIANO, Piano, StackRows } from './MapViews'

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
  setFlagsForTest(null)
})

describe('the one piano', () => {
  it('24 keys, one per semitone; lit keys and in-key dots; a key sounds', async () => {
    const onKey = vi.fn()
    render(<Piano keyW={36} lit={[59, 62, 66]} inKey={[11, 1, 2, 4, 6, 7, 9]} onKey={onKey} gutter="gutter" />)
    const keys = document.querySelectorAll('[data-key]')
    expect(keys).toHaveLength(24)
    expect(Number(keys[0].getAttribute('data-key'))).toBe(PIANO.lo)
    expect([...document.querySelectorAll('[data-lit]')].map((k) => k.getAttribute('data-key'))).toEqual(['59', '62', '66'])
    await userEvent.click(keys[0] as HTMLElement)
    expect(onKey).toHaveBeenCalledWith('C3')
    // the piano is exactly gutter + keys wide
    expect((document.querySelector('[data-mv-piano]') as HTMLElement).style.width).toBe(`${160 + 24 * 36}px`)
  })
})

describe('the compact map', () => {
  it('chips per chart line, numbered, the section named once; every Bm lit, the clicked one glowing', async () => {
    const { chords, names } = song()
    const onSelect = vi.fn()
    render(<CompactMap chords={chords} sectionNames={names} selected={8} colourMode="function" onSelect={onSelect} />)
    expect(document.querySelectorAll('[data-chord-card]')).toHaveLength(16)
    expect([...document.querySelectorAll('[data-mv-section]')].map((s) => s.textContent).filter(Boolean)).toEqual(['Intro', 'Verse'])
    expect([...document.querySelectorAll('[data-mv-line]')].map((l) => l.getAttribute('data-mv-line'))).toEqual(['1', '2', '1', '2'])
    expect([...document.querySelectorAll('[data-lit]')].map((c) => c.getAttribute('data-chord-card'))).toEqual(['0', '8'])
    expect(document.querySelector('[data-glow]')!.getAttribute('data-chord-card')).toBe('8')
    const chip = document.querySelector('[data-chord-card="1"]') as HTMLElement
    expect(chip.style.width).toBe('128px')
    expect(chip.style.height).toBe('40px')
    await userEvent.click(chip)
    expect(onSelect).toHaveBeenCalledWith(1)
    // The owner, 2026-10-02: no "click a chord to hear it…" line under the map.
    expect(document.body.textContent).not.toMatch(/click a chord/)
  })
})

describe('the stack rows', () => {
  it('a row per chord on the piano\'s axis: root / third / fifth, F# (F#m) with its raised 7th outlined, no keyboard of its own', async () => {
    const { chords, names } = song()
    const sections = stackSections(chords, names, () => B_MINOR, PIANO)
    const onRow = vi.fn()
    render(<StackRows sections={sections} chords={chords} sectionNames={names} keyW={36} selected={0} colourMode="function" onRow={onRow} onNote={() => {}} />)
    expect(document.querySelectorAll('[data-stack-row]')).toHaveLength(16)
    expect(document.querySelectorAll('[data-key]')).toHaveLength(0)
    const fsharp = document.querySelector('[data-stack-row="1"]') as HTMLElement
    expect(fsharp.textContent).toContain('(F#m)')
    expect(fsharp.textContent).toContain('raised 7th')
    expect(fsharp.querySelector('[data-marker="foreign"]')).toBeTruthy()
    expect(fsharp.querySelector('[data-expected="foreign"]')).toBeTruthy()
    const bm = document.querySelector('[data-stack-row="0"]') as HTMLElement
    expect([...bm.querySelectorAll('[data-role]')].map((n) => n.getAttribute('data-role')).sort()).toEqual(['fifth', 'root', 'third'])
    expect(bm.textContent).toContain('home')
    for (const n of document.querySelectorAll('[data-note]')) {
      const m = Number(n.getAttribute('data-note'))
      expect(m).toBeGreaterThanOrEqual(PIANO.lo)
      expect(m).toBeLessThanOrEqual(PIANO.hi)
    }
    await userEvent.click(fsharp)
    expect(onRow).toHaveBeenCalledWith(1, expect.any(Array))
    expect(onRow.mock.calls[0][1]).toHaveLength(3)
  })
})

describe('the header toggle under ui.map-views', () => {
  it('reads Map | Stack | Sheet, and a phone gets no Stack', () => {
    setFlagsForTest(['ui.map-views'])
    const { unmount } = render(<ViewToggle sheet={false} onChange={() => {}} stack={false} onStack={() => {}} />)
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Map', 'Stack', 'Sheet'])
    unmount()
    render(<ViewToggle sheet={false} onChange={() => {}} stack={false} onStack={() => {}} stackHidden />)
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Map', 'Sheet'])
  })
})
