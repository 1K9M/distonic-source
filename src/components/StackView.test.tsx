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
import { StackView } from './StackView'

const C: TonalCentre = { tonic: 'C', mode: 'ionian' }
function sections(sheet = '[Verse]\nC G/B Am Fm', centre = C) {
  const occ = flattenChords(parseSong(sheet))
  return stackSections(analyseSong(occ, centre), ['Verse'], () => centre)
}

beforeEach(() => setLocale('en'))
afterEach(() => {
  cleanup()
  setFlagsForTest(null)
})

describe('StackView', () => {
  it('one row per chord, a key pill, and the key\'s dots on the keyboard', () => {
    render(<StackView sections={sections()} selected={null} onPlayRow={() => {}} onPlayNote={() => {}} />)
    expect(document.querySelectorAll('[data-stack-row]')).toHaveLength(4)
    expect(screen.getByText(/Key: C/)).toBeTruthy()
    const dots = document.querySelectorAll('[data-in-key]')
    expect(dots.length).toBeGreaterThanOrEqual(14) // seven per octave, at least two octaves
  })

  it('Fm: the label carries the expected chord, the row is marked foreign, the red square has a dashed neighbour', () => {
    render(<StackView sections={sections()} selected={null} onPlayRow={() => {}} onPlayNote={() => {}} />)
    const fm = document.querySelector('[data-stack-row="3"]')!
    expect(fm.getAttribute('data-foreign')).toBe('true')
    expect(fm.textContent).toContain('· F')
    expect(fm.textContent).toContain('iv')
    const red = fm.querySelector('[data-marker="foreign"]')!
    const ghost = fm.querySelector('[data-expected="foreign"]')!
    const dx = Math.abs(Number(red.getAttribute('x')) - Number(ghost.getAttribute('x')))
    const keyW = Number(red.getAttribute('width')) + 2
    expect(dx).toBe(keyW) // neighbouring keys
  })

  it('a row plays its notes; a square plays one note and not the row', async () => {
    const onPlayRow = vi.fn()
    const onPlayNote = vi.fn()
    render(<StackView sections={sections()} selected={null} onPlayRow={onPlayRow} onPlayNote={onPlayNote} />)
    const fm = document.querySelector('[data-stack-row="3"]') as SVGGElement
    await userEvent.click(fm)
    expect(onPlayRow).toHaveBeenCalledWith(3, ['F3', 'Ab3', 'C4'])
    await userEvent.click(fm.querySelector('[data-marker="foreign"]') as SVGRectElement)
    expect(onPlayNote).toHaveBeenCalledWith('Ab3')
    expect(onPlayRow).toHaveBeenCalledTimes(1)
  })

  it('octave markers stay hidden until the voicing toggle is on', async () => {
    render(<StackView sections={sections()} selected={null} onPlayRow={() => {}} onPlayNote={() => {}} />)
    expect(document.querySelectorAll('[data-expected="octave"]')).toHaveLength(0)
    await userEvent.click(screen.getByLabelText('voicing'))
    expect(document.querySelectorAll('[data-expected="octave"]').length).toBeGreaterThan(0)
  })
})

describe('the display toggle', () => {
  it('offers Stack only with the stack_view flag', () => {
    setFlagsForTest([])
    const { unmount } = render(<ViewToggle sheet={false} onChange={() => {}} stack={false} onStack={() => {}} />)
    expect(screen.queryByRole('radio', { name: 'Stack' })).toBeNull()
    unmount()
    setFlagsForTest(['stack_view'])
    render(<ViewToggle sheet={false} onChange={() => {}} stack={false} onStack={() => {}} />)
    expect(screen.getByRole('radio', { name: 'Stack' })).toBeTruthy()
  })

  it('choosing Stack leaves the sheet and turns the stack on; choosing Map turns it off', async () => {
    setFlagsForTest(['stack_view'])
    const onChange = vi.fn()
    const onStack = vi.fn()
    render(<ViewToggle sheet={false} onChange={onChange} stack={false} onStack={onStack} />)
    await userEvent.click(screen.getByRole('radio', { name: 'Stack' }))
    expect(onChange).toHaveBeenLastCalledWith(false)
    expect(onStack).toHaveBeenLastCalledWith(true)
    await userEvent.click(screen.getByRole('radio', { name: 'Map' }))
    expect(onStack).toHaveBeenLastCalledWith(false)
  })
})
