import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLongPress, useLongPressList } from './longpress'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const touch = (x: number, y: number) =>
  ({ touches: [{ clientX: x, clientY: y }] }) as unknown as React.TouchEvent

describe('press and hold to preview', () => {
  it('opens the preview only after the hold, not on contact', () => {
    const seen = vi.fn()
    const { result } = renderHook(() => useLongPress(seen, true))

    act(() => result.current.handlers.onTouchStart(touch(10, 10)))
    expect(seen).not.toHaveBeenCalled()

    act(() => void vi.advanceTimersByTime(400))
    expect(seen).toHaveBeenCalledWith(true)
  })

  it('closes the preview when the finger lifts', () => {
    const seen = vi.fn()
    const { result } = renderHook(() => useLongPress(seen, true))
    act(() => result.current.handlers.onTouchStart(touch(10, 10)))
    act(() => void vi.advanceTimersByTime(400))
    act(() => result.current.handlers.onTouchEnd())
    expect(seen).toHaveBeenLastCalledWith(false)
  })

  it('swallows the click after a hold, so peeking never selects', () => {
    // The whole reason the gesture exists: look at a chord without going to it.
    const { result } = renderHook(() => useLongPress(vi.fn(), true))
    act(() => result.current.handlers.onTouchStart(touch(10, 10)))
    act(() => void vi.advanceTimersByTime(400))
    act(() => result.current.handlers.onTouchEnd())
    expect(result.current.swallowClick()).toBe(true)
    // ...and only once. A later real tap must get through.
    expect(result.current.swallowClick()).toBe(false)
  })

  it('lets a plain tap through untouched', () => {
    const seen = vi.fn()
    const { result } = renderHook(() => useLongPress(seen, true))
    act(() => result.current.handlers.onTouchStart(touch(10, 10)))
    act(() => void vi.advanceTimersByTime(120))
    act(() => result.current.handlers.onTouchEnd())
    expect(seen).not.toHaveBeenCalled()
    expect(result.current.swallowClick()).toBe(false)
  })

  it('gives up when the finger is scrolling', () => {
    // Otherwise the ribbon becomes impossible to scroll past.
    const seen = vi.fn()
    const { result } = renderHook(() => useLongPress(seen, true))
    act(() => result.current.handlers.onTouchStart(touch(10, 10)))
    act(() => result.current.handlers.onTouchMove(touch(10, 60)))
    act(() => void vi.advanceTimersByTime(400))
    expect(seen).not.toHaveBeenCalled()
  })

  it('closes an open preview if the finger then starts scrolling', () => {
    const seen = vi.fn()
    const { result } = renderHook(() => useLongPress(seen, true))
    act(() => result.current.handlers.onTouchStart(touch(10, 10)))
    act(() => void vi.advanceTimersByTime(400))
    act(() => result.current.handlers.onTouchMove(touch(10, 90)))
    expect(seen).toHaveBeenLastCalledWith(false)
  })

  it('does nothing at all on a pointer device', () => {
    const seen = vi.fn()
    const { result } = renderHook(() => useLongPress(seen, false))
    act(() => result.current.handlers.onTouchStart(touch(10, 10)))
    act(() => void vi.advanceTimersByTime(400))
    expect(seen).not.toHaveBeenCalled()
  })
})

describe('the list variant', () => {
  it('reports which item is being held, then null on release', () => {
    const seen = vi.fn()
    const { result } = renderHook(() => useLongPressList(seen, true))
    act(() => result.current.handlersFor(7).onTouchStart(touch(10, 10)))
    act(() => void vi.advanceTimersByTime(400))
    expect(seen).toHaveBeenCalledWith(7)
    act(() => result.current.handlersFor(7).onTouchEnd())
    expect(seen).toHaveBeenLastCalledWith(null)
  })

  it('swallows the click on the item that was held', () => {
    const { result } = renderHook(() => useLongPressList(vi.fn(), true))
    act(() => result.current.handlersFor(3).onTouchStart(touch(10, 10)))
    act(() => void vi.advanceTimersByTime(400))
    act(() => result.current.handlersFor(3).onTouchEnd())
    expect(result.current.swallowClick()).toBe(true)
  })
})
