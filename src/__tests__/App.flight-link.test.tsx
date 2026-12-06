import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { setFlagsForTest } from '../lib/flags'
import { encodeShare } from '../lib/share'

// No WebGL and no 2D canvas in jsdom: the flight still mounts, runs its clock and controls.
vi.mock('../lib/flight/engine', async (orig) => ({
  ...(await orig<typeof import('../lib/flight/engine')>()),
  acquireWorld: () => Promise.resolve(null),
  releaseWorld: () => {},
}))

const SHEET = `[Verse]
C    G    Am   F
lorem ipsum dolor`

const saved = () => JSON.parse(localStorage.getItem('harmony.prefs.v1') ?? '{}') as { flight?: boolean; flightFormat?: string }

/*
  D493: a shared link that carries a flight opens on it — in the sender's
  frame and pace — for that visit only. The visitor's remembered display is
  theirs: it changes when they choose a display, not when someone's link
  shows them one.
*/
describe('a link that carries a flight', () => {
  let had = ''
  beforeEach(() => {
    localStorage.clear()
    had = location.hash
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  })
  afterEach(() => {
    cleanup()
    window.location.hash = had
    setFlagsForTest(null)
    vi.restoreAllMocks()
  })

  it('opens on the flight in the sender’s frame and pace, without rewriting the visitor’s display; choosing one ends it', async () => {
    setFlagsForTest(['ui.toolbar', 'ui.map-views', 'flight'])
    window.location.hash = `#s=${await encodeShare({ sheet: SHEET, title: 'Shared', flight: { format: 'square', bpm: 120 } })}`
    render(<App />)
    const stage = await screen.findByRole('region', { name: 'Chord flight' }, { timeout: 10_000 })
    expect(stage.getAttribute('data-flight-format')).toBe('square')
    expect((stage.querySelector('[data-flight-pace]') as HTMLSelectElement).value).toBe('120')
    expect(saved().flight).not.toBe(true)

    await userEvent.click(screen.getAllByRole('radio', { name: 'Map' })[0])
    expect(screen.queryByRole('region', { name: 'Chord flight' })).toBeNull()
    expect(saved().flight).toBe(false)
  })

  it('opens as it always did without the flag', async () => {
    setFlagsForTest(['ui.toolbar', 'ui.map-views'])
    window.location.hash = `#s=${await encodeShare({ sheet: SHEET, title: 'Shared', flight: { format: 'square', bpm: 120 } })}`
    render(<App />)
    expect(await screen.findByText('Shared')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Chord flight' })).toBeNull()
  })
})
