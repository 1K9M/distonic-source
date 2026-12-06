import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PANEL, PanelResizer, usePanelWidth } from './PanelResizer'

afterEach(() => {
  cleanup()
  try {
    localStorage.clear()
  } catch {
    // no storage
  }
})

function Harness() {
  const [w, set] = usePanelWidth()
  return (
    <>
      <PanelResizer width={w} onWidth={set} />
      <output data-w>{w}</output>
    </>
  )
}

describe("the right panel's divider (owner, 2026-10-02)", () => {
  it('starts at 300px, drags left for wider and right for narrower, within its limits', () => {
    render(<Harness />)
    const sep = screen.getByRole('separator')
    const w = () => Number(document.querySelector('[data-w]')!.textContent)
    expect(w()).toBe(PANEL.start)
    fireEvent.pointerDown(sep, { clientX: 1000, pointerId: 1 })
    fireEvent.pointerMove(sep, { clientX: 900, pointerId: 1 })
    fireEvent.pointerUp(sep, { clientX: 900, pointerId: 1 })
    expect(w()).toBe(400)
    fireEvent.pointerDown(sep, { clientX: 900, pointerId: 1 })
    fireEvent.pointerUp(sep, { clientX: 2000, pointerId: 1 })
    expect(w(), 'never narrower than the minimum').toBe(PANEL.min)
  })

  it('moves with the arrow keys, and is kept for the next visit', () => {
    render(<Harness />)
    const sep = screen.getByRole('separator')
    fireEvent.keyDown(sep, { key: 'ArrowLeft' })
    expect(sep.getAttribute('aria-valuenow')).toBe(String(PANEL.start + PANEL.step))
    cleanup()
    const { result } = renderHook(() => usePanelWidth())
    expect(result.current[0]).toBe(PANEL.start + PANEL.step)
    act(() => result.current[1](10_000))
    expect(result.current[0]).toBeLessThanOrEqual(PANEL.max)
  })
})
