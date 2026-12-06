import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setFlagsForTest } from '../lib/flags'
import { setLocale } from '../lib/i18n/useLocale'
import { ChordFlight } from './ChordFlight'
import { ViewToggle } from './Header'

// No WebGL in jsdom, and no 2D canvas either: the component must still run its clock and controls.
vi.mock('../lib/flight/engine', async (orig) => ({
  ...(await orig<typeof import('../lib/flight/engine')>()),
  acquireWorld: () => Promise.resolve(null),
  releaseWorld: () => {},
}))

beforeEach(() => {
  setLocale('en')
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})
afterEach(() => {
  cleanup()
  setFlagsForTest(null)
  vi.restoreAllMocks()
})

const SYMBOLS = ['C', 'Am', 'F', 'G', 'Hzz', 'Db']

function flight(props: Partial<Parameters<typeof ChordFlight>[0]> = {}) {
  const onSelect = vi.fn()
  const onFormat = vi.fn()
  const onBpm = vi.fn()
  const utils = render(<ChordFlight songId="s1" symbols={SYMBOLS} selected={null} onSelect={onSelect} format="portrait" onFormat={onFormat} bpm={90} onBpm={onBpm} {...props} />)
  return { ...utils, onSelect, onFormat, onBpm }
}

const current = () => document.querySelector('[data-flight-chip][aria-current]')?.textContent

describe('the display toggle', () => {
  it('offers Flight last, only with the flag, and choosing it turns the others off', async () => {
    setFlagsForTest(['ui.map-views', 'flight'])
    const onChange = vi.fn()
    const onStack = vi.fn()
    const onFlight = vi.fn()
    const { unmount } = render(<ViewToggle sheet={false} onChange={onChange} stack onStack={onStack} flight={false} onFlight={onFlight} />)
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Map', 'Stack', 'Sheet', 'Flight'])
    await userEvent.click(screen.getByRole('radio', { name: 'Flight' }))
    expect(onFlight).toHaveBeenLastCalledWith(true)
    expect(onStack).toHaveBeenLastCalledWith(false)
    expect(onChange).toHaveBeenLastCalledWith(false)
    unmount()
    render(<ViewToggle sheet={false} onChange={onChange} stack onStack={onStack} flight onFlight={onFlight} />)
    expect(screen.getByRole('radio', { name: 'Flight' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Stack' }).getAttribute('aria-checked')).toBe('false')
    await userEvent.click(screen.getByRole('radio', { name: 'Map' }))
    expect(onFlight).toHaveBeenLastCalledWith(false)
  })

  it('has no Flight without the flag', () => {
    setFlagsForTest(['ui.map-views'])
    render(<ViewToggle sheet={false} onChange={() => {}} stack={false} onStack={() => {}} flight onFlight={() => {}} />)
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Map', 'Stack', 'Sheet'])
  })
})

describe('chord flight', () => {
  it('says plainly that a sheet plays at a demonstration pace, not the recording’s', () => {
    flight()
    expect(document.querySelector('[data-flight-timing="demo"]')?.textContent).toContain('Demonstration pace — one bar per chord at 90 BPM. Not synchronised with any recording.')
  })

  it('lists every chord, an unreadable one in italics, and starts on the first', async () => {
    const { onSelect } = flight()
    expect([...document.querySelectorAll('[data-flight-chip]')].map((b) => b.textContent)).toEqual(SYMBOLS)
    expect(document.querySelector('[data-flight-chip="4"]')?.className).toContain('italic')
    await waitFor(() => expect(current()).toBe('C'))
    expect(onSelect).toHaveBeenCalledWith(0)
  })

  it('plays and pauses', async () => {
    flight()
    const play = document.querySelector('[data-flight-play]')!
    await waitFor(() => expect(play.getAttribute('aria-pressed')).toBe('true'))
    await userEvent.click(play)
    expect(play.getAttribute('aria-pressed')).toBe('false')
    expect(play.textContent).toBe('Play')
    await userEvent.click(play)
    expect(play.getAttribute('aria-pressed')).toBe('true')
  })

  it('seeks: a chord in the strip, next and previous, the keyboard — and selects it in the app, silently', async () => {
    const { onSelect } = flight()
    await userEvent.click(document.querySelector('[data-flight-play]')!) // pause
    await userEvent.click(document.querySelector<HTMLElement>('[data-flight-chip="2"]')!)
    await waitFor(() => expect(current()).toBe('F'))
    expect(onSelect).toHaveBeenLastCalledWith(2)
    expect(screen.getByText(/Sounding: F — F, A, C/, { selector: '[data-flight-announce]' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Next chord' }))
    await waitFor(() => expect(current()).toBe('G'))
    await userEvent.click(screen.getByRole('button', { name: 'Previous chord' }))
    await waitFor(() => expect(current()).toBe('F'))
    const stage = document.querySelector<HTMLElement>('[data-flight-stage]')!
    fireEvent.keyDown(stage, { key: 'ArrowRight' })
    fireEvent.keyDown(stage, { key: 'ArrowRight' })
    await waitFor(() => expect(current()).toBe('Hzz'))
    expect(document.querySelector('[data-flight-announce]')?.textContent).toContain('notes unknown')
    fireEvent.keyDown(stage, { key: 'Home' })
    await waitFor(() => expect(current()).toBe('C'))
  })

  it('follows a chord selected elsewhere', async () => {
    const props = { onSelect: vi.fn(), onFormat: vi.fn(), onBpm: vi.fn(), songId: 's', symbols: SYMBOLS, format: 'portrait' as const, bpm: 90 }
    const { rerender } = render(<ChordFlight {...props} selected={null} />)
    await userEvent.click(document.querySelector('[data-flight-play]')!)
    rerender(<ChordFlight {...props} selected={5} />)
    await waitFor(() => expect(current()).toBe('Db'))
  })

  it('starts a new song at its top', async () => {
    const props = { onSelect: vi.fn(), onFormat: vi.fn(), onBpm: vi.fn(), format: 'portrait' as const, bpm: 90, selected: null }
    const { rerender } = render(<ChordFlight {...props} songId="a" symbols={SYMBOLS} />)
    await userEvent.click(document.querySelector('[data-flight-play]')!)
    await userEvent.click(document.querySelector<HTMLElement>('[data-flight-chip="3"]')!)
    await waitFor(() => expect(current()).toBe('G'))
    rerender(<ChordFlight {...props} songId="b" symbols={['Em', 'D', 'Cmaj7', 'Bm7', 'A']} />)
    await waitFor(() => expect(current()).toBe('Em'))
  })

  it('switches frame and pace through its callbacks', async () => {
    const { onFormat, onBpm } = flight()
    await userEvent.click(screen.getByRole('radio', { name: 'Square 1:1' }))
    expect(onFormat).toHaveBeenCalledWith('square')
    await userEvent.selectOptions(document.querySelector('[data-flight-pace]')!, '120')
    expect(onBpm).toHaveBeenCalledWith(120)
  })

  it('keeps its place in the song when the pace changes', async () => {
    const props = { onSelect: vi.fn(), onFormat: vi.fn(), onBpm: vi.fn(), songId: 's', symbols: SYMBOLS, format: 'portrait' as const, selected: null }
    const { rerender } = render(<ChordFlight {...props} bpm={90} />)
    await userEvent.click(document.querySelector('[data-flight-play]')!)
    await userEvent.click(document.querySelector<HTMLElement>('[data-flight-chip="3"]')!)
    await waitFor(() => expect(current()).toBe('G'))
    rerender(<ChordFlight {...props} bpm={120} />)
    await waitFor(() => expect(document.querySelector('[data-flight-timing]')?.textContent).toContain('120 BPM'))
    expect(current()).toBe('G')
  })

  it('has a usable empty state', () => {
    flight({ symbols: [] })
    expect(document.querySelector('[data-flight-empty]')?.textContent).toBe('No chords to fly through yet.')
    expect(document.querySelector<HTMLButtonElement>('[data-flight-play]')!.disabled).toBe(true)
    expect(document.querySelector('[data-flight-strip]')).toBeNull()
  })

  it('speaks the reader’s language', () => {
    setLocale('fr')
    flight()
    expect(screen.getByRole('button', { name: 'Accord suivant' })).toBeTruthy()
    expect(document.querySelector('[data-flight-timing]')?.textContent).toContain('Allure de démonstration')
  })
})
