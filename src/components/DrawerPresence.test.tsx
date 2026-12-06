import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DrawerPresence, LEAVE_MS } from './DrawerPresence'

function Panel({ label, leaving }: { label: string; leaving?: boolean }) {
  return <div data-panel={label} data-leaving={leaving ? '' : undefined} />
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('DrawerPresence', () => {
  it('renders nothing until there is a drawer — closed by default', () => {
    render(<DrawerPresence>{false}</DrawerPresence>)
    expect(document.querySelector('[data-panel]')).toBeNull()
  })

  it('replays the last drawer as leaving, then unmounts it', () => {
    vi.useFakeTimers()
    const { rerender } = render(
      <DrawerPresence>
        <Panel label="G" />
      </DrawerPresence>,
    )
    expect(document.querySelector('[data-panel="G"]')!.hasAttribute('data-leaving')).toBe(false)
    rerender(<DrawerPresence>{false}</DrawerPresence>)
    expect(document.querySelector('[data-panel="G"]')!.hasAttribute('data-leaving')).toBe(true)
    act(() => vi.advanceTimersByTime(LEAVE_MS))
    expect(document.querySelector('[data-panel]')).toBeNull()
  })

  it('reopening during the slide-out cancels it', () => {
    vi.useFakeTimers()
    const { rerender } = render(
      <DrawerPresence>
        <Panel label="G" />
      </DrawerPresence>,
    )
    rerender(<DrawerPresence>{null}</DrawerPresence>)
    rerender(
      <DrawerPresence>
        <Panel label="D" />
      </DrawerPresence>,
    )
    act(() => vi.advanceTimersByTime(LEAVE_MS * 2))
    const panel = document.querySelector('[data-panel="D"]')!
    expect(panel.hasAttribute('data-leaving')).toBe(false)
  })
})
