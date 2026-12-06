import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLocale } from '../lib/i18n/useLocale'
import { diatonicChords, markUsed } from '../lib/palette'
import { ContextStrip } from './ContextStrip'

/*
  Row 2 is five rows of the old layout folded into one. What these tests pin is
  the fold itself: which chords the pills claim the song plays, that the hint
  and the numerals go at the middle size, and that nothing put behind the ⋯
  goes quiet — the dot is the promise that moving a control out of sight did
  not move its state out of sight too.
*/

const PALETTE = markUsed(diatonicChords({ tonic: 'G', mode: 'dorian' }), ['G', 'C'])

function setup(over: Partial<Parameters<typeof ContextStrip>[0]> = {}) {
  const props = {
    keySlot: <button type="button">G Dorian</button>,
    keyPopover: <div data-key-popover>the brief</div>,
    palette: PALETTE,
    colourMode: 'function' as const,
    activeRoot: null,
    onPreview: vi.fn(),
    onPlayChord: vi.fn(),
    onPickChord: vi.fn(),
    playing: false,
    onPlay: vi.fn(),
    onStop: vi.fn(),
    bpm: 90,
    onTempo: vi.fn(),
    transposeBy: 0,
    onTranspose: vi.fn(),
    capo: 0,
    onCapo: vi.fn(),
    repeat: false,
    onRepeat: vi.fn(),
    sectionName: 'Verse',
    soundingKey: 'G Dorian',
    shapeKeyLabel: null,
    ...over,
  }
  render(<ContextStrip {...props} />)
  return props
}

beforeEach(() => setLocale('en'))
afterEach(cleanup)

describe('the context strip', () => {
  it('marks the chords the song plays and leaves the rest grey and unnumbered', () => {
    setup()
    const pills = [...document.querySelectorAll('[data-palette-chord]')]
    expect(pills).toHaveLength(7)
    const used = pills.filter((el) => el.hasAttribute('data-used'))
    expect(used.map((el) => el.getAttribute('data-palette-chord'))).toEqual(['Gm', 'C'])
    expect(used[0].textContent).toBe('Gmi')
    // An unused chord gets no numeral: the numeral answers "what is it doing
    // in this song", and it is not doing anything in this song.
    const unused = pills.find((el) => !el.hasAttribute('data-used'))!
    expect(unused.textContent).toBe('Am')
  })

  it('sounds a chord on hover and goes to it on click', async () => {
    const user = userEvent.setup()
    const p = setup()
    const pill = document.querySelector('[data-palette-chord="C"]') as HTMLElement
    await user.hover(pill)
    expect(p.onPlayChord).toHaveBeenCalledWith(PALETTE[3].notes)
    await user.click(pill)
    expect(p.onPickChord).toHaveBeenCalledWith(PALETTE[3])
  })

  it('drops the hint and the numerals below 1280px', () => {
    setup({ compactPills: true })
    expect(document.querySelector('[data-strip-hint]')).toBeNull()
    expect(document.querySelector('[data-palette-chord="Gm"]')!.textContent).toBe('Gm')
  })

  it('plays the section, naming it in the tooltip rather than on the button', () => {
    const p = setup()
    const play = screen.getByRole('button', { name: /^play$/i })
    expect(play.getAttribute('title')).toMatch(/verse/i)
    play.click()
    expect(p.onPlay).toHaveBeenCalled()
  })

  it('keeps the tempo behind its own pill', async () => {
    const user = userEvent.setup()
    const p = setup()
    expect(screen.queryByRole('spinbutton', { name: /tempo/i })).toBeNull()
    await user.click(screen.getByRole('button', { name: /^90 bpm/ }))
    await user.clear(screen.getByRole('spinbutton', { name: /tempo/i }))
    await user.type(screen.getByRole('spinbutton', { name: /tempo/i }), '120')
    expect(p.onTempo).toHaveBeenCalled()
  })

  it('keeps transpose, capo and repeat behind ⋯, and wears a dot when any is set', async () => {
    const user = userEvent.setup()
    setup()
    expect(document.querySelector('[data-transpose]')).toBeNull()
    expect(document.querySelector('[data-more-dot]')).toBeNull()

    await user.click(screen.getByRole('button', { name: /more: transpose, capo, repeat/i }))
    const panel = screen.getByRole('dialog', { name: /more: transpose/i })
    expect(within(panel).getByRole('button', { name: /up a semitone/i })).toBeTruthy()
    expect(within(panel).getByRole('combobox', { name: /capo/i })).toBeTruthy()
    expect(within(panel).getByRole('checkbox', { name: /repeat/i })).toBeTruthy()

    cleanup()
    setup({ transposeBy: 2 })
    expect(document.querySelector('[data-more-dot]')).toBeTruthy()
    cleanup()
    setup({ capo: 3 })
    expect(document.querySelector('[data-more-dot]')).toBeTruthy()
  })

  it('opens the key popover on hover and closes it on Escape', async () => {
    const user = userEvent.setup()
    setup()
    expect(document.querySelector('[data-key-popover]')).toBeNull()
    await user.hover(screen.getByRole('button', { name: /about this key/i }))
    expect(document.querySelector('[data-key-popover]')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(document.querySelector('[data-key-popover]')).toBeNull()
  })
})
