import { act, cleanup, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlightView } from '../lib/flight/engine'
import { setLocale } from '../lib/i18n/useLocale'
import { ChordFlight, type FlightTransport } from './ChordFlight'

/*
  PR 4 review: the flight and the section loop (the app's transport). The
  loop owns the flight while it plays — every step re-anchors it, its stop
  stops it — and the flight's own selections never race the loop's. Also:
  settings changed during playback reach the very next frame.
*/

const views: FlightView[] = []
vi.mock('../lib/flight/engine', async (orig) => ({
  ...(await orig<typeof import('../lib/flight/engine')>()),
  acquireWorld: () => Promise.resolve(null),
  releaseWorld: () => {},
  fitCanvas: () => ({ w: 100, h: 100 }),
  drawFlight: (_ctx: unknown, _w: number, _h: number, view: FlightView) => {
    views.push(view)
    return { frame: null, kind: '2d' }
  },
}))

// A reduced-motion query the test can flip.
let reducedMatches = false
const listeners = new Set<() => void>()
function flipReducedMotion(on: boolean) {
  reducedMatches = on
  for (const l of listeners) l()
}

beforeEach(() => {
  setLocale('en')
  views.length = 0
  reducedMatches = false
  listeners.clear()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as unknown as RenderingContext)
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() {
      return q.includes('reduce') && reducedMatches
    },
    addEventListener: (_: string, f: () => void) => listeners.add(f),
    removeEventListener: (_: string, f: () => void) => listeners.delete(f),
  }))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const SYMBOLS = ['C', 'Am', 'F', 'G', 'Em', 'Dm']
const base = { songId: 's', symbols: SYMBOLS, format: 'portrait' as const, bpm: 90, onFormat: () => {}, onBpm: () => {} }
const current = () => document.querySelector('[data-flight-chip][aria-current]')?.textContent
const pressed = () => document.querySelector('[data-flight-play]')!.getAttribute('aria-pressed')
const lastT = () => views.at(-1)!.t
const bar = (4 * 60) / 90

function setup(selected: number | null = null) {
  const onSelect = vi.fn()
  const r = render(<ChordFlight {...base} selected={selected} onSelect={onSelect} transport={null} />)
  const go = (transport: FlightTransport | null, sel: number | null = selected) =>
    r.rerender(<ChordFlight {...base} selected={sel} onSelect={onSelect} transport={transport} />)
  return { ...r, onSelect, go }
}

describe('the flight follows the section loop', () => {
  it('stops when the loop is stopped, and when it finishes by itself', async () => {
    const { go } = setup()
    await waitFor(() => expect(pressed()).toBe('true'))
    await userEvent.click(document.querySelector('[data-flight-play]')!) // the reader pauses the flight
    go({ run: 1, step: 1, index: 2, next: 3 })
    await waitFor(() => expect(pressed()).toBe('true'))
    go(null) // Stop on the toolbar, or the last bar has rung out
    await waitFor(() => expect(pressed()).toBe('false'))
    await new Promise((r) => setTimeout(r, 50)) // the frame already queued when it stopped
    const t = lastT()
    await new Promise((r) => setTimeout(r, 120))
    expect(lastT()).toBe(t)
  })

  it('re-anchors on every step: a restart mid-bar on the chord it is already on, and a one-chord section repeating', async () => {
    const { go } = setup()
    go({ run: 1, step: 1, index: 2, next: 2 })
    await waitFor(() => expect(current()).toBe('F'))
    await new Promise((r) => setTimeout(r, 300)) // mid-bar
    expect(lastT()).toBeGreaterThan(2 * bar + 0.2)
    go({ run: 1, step: 2, index: 2, next: 2 }) // the same chord again: one-chord repeat
    await waitFor(() => expect(lastT()).toBeLessThan(2 * bar + 0.1))
    await new Promise((r) => setTimeout(r, 300))
    go({ run: 2, step: 1, index: 2, next: 3 }) // Play pressed again, starting where the flight already is
    await waitFor(() => expect(lastT()).toBeLessThan(2 * bar + 0.1))
    expect(current()).toBe('F')
  })

  it('previews the loop’s next chord, not the song’s, and never runs past the bar it is on', async () => {
    const { go } = setup()
    go({ run: 1, step: 1, index: 3, next: 0 }) // the section wraps G → C
    await waitFor(() => expect(views.at(-1)?.after).toBe(0))
    go({ run: 1, step: 2, index: 5, next: null }) // the last chord of a section that does not repeat
    await waitFor(() => expect(views.at(-1)?.after).toBeNull())
    expect(lastT()).toBeLessThan(6 * bar)
  })

  it('leaves selection to the loop while it plays, and takes it back after', async () => {
    const { go, onSelect } = setup()
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(0))
    onSelect.mockClear()
    go({ run: 1, step: 1, index: 2, next: 3 }, 2)
    go({ run: 1, step: 2, index: 3, next: 4 }, 3)
    await waitFor(() => expect(current()).toBe('G'))
    expect(onSelect).not.toHaveBeenCalled()
    go(null, 3)
    go(null, 1) // a chord picked elsewhere after the loop stopped moves the flight again
    await waitFor(() => expect(current()).toBe('Am'))
  })

  it('a tempo change keeps it on the loop’s chord, and the next step re-anchors at the new pace', async () => {
    const onSelect = vi.fn()
    const r = render(<ChordFlight {...base} selected={null} onSelect={onSelect} transport={{ run: 1, step: 1, index: 4, next: 5 }} />)
    await waitFor(() => expect(current()).toBe('Em'))
    r.rerender(<ChordFlight {...base} bpm={120} selected={null} onSelect={onSelect} transport={{ run: 1, step: 1, index: 4, next: 5 }} />)
    await waitFor(() => expect(views.at(-1)!.timeline.bpm).toBe(120))
    expect(current()).toBe('Em')
    r.rerender(<ChordFlight {...base} bpm={120} selected={null} onSelect={onSelect} transport={{ run: 1, step: 2, index: 5, next: null }} />)
    await waitFor(() => expect(lastT()).toBeGreaterThanOrEqual(5 * 2))
    expect(lastT()).toBeLessThan(5 * 2 + 0.15)
  })

  it('the reader’s own pause holds until the loop is started again', async () => {
    const { go } = setup()
    go({ run: 1, step: 1, index: 1, next: 2 })
    await waitFor(() => expect(pressed()).toBe('true'))
    await userEvent.click(document.querySelector('[data-flight-play]')!)
    go({ run: 1, step: 2, index: 2, next: 3 })
    await new Promise((r) => setTimeout(r, 60))
    expect(pressed()).toBe('false')
    go({ run: 2, step: 1, index: 0, next: 1 })
    await waitFor(() => expect(pressed()).toBe('true'))
    await waitFor(() => expect(current()).toBe('C'))
  })
})

describe('settings changed while it plays reach the next frame', () => {
  it('reduced motion turned on mid-flight stops the travel at once', async () => {
    setup()
    await waitFor(() => expect(views.length).toBeGreaterThan(3))
    act(() => flipReducedMotion(true))
    await waitFor(() => expect(views.at(-1)!.reduced).toBe(true))
    const travel = views.at(-1)!.travel
    await new Promise((r) => setTimeout(r, 100))
    expect(views.at(-1)!.reduced).toBe(true)
    expect(views.at(-1)!.travel).toBe(travel)
  })

  it('a new language reaches the labels of the running frames', async () => {
    setup()
    await waitFor(() => expect(views.length).toBeGreaterThan(3))
    act(() => setLocale('fr'))
    await waitFor(() => expect(views.at(-1)!.labels!.unknown).toBe('notes inconnues'))
    expect(views.at(-1)!.labels!.note(9, null)).toBe('La')
  })
})
