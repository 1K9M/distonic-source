import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useFullscreen } from './fullscreen'

/*
  jsdom has no Fullscreen API, which is exactly the browser this hook has to
  degrade in: it goes "full screen" by hiding chrome and comes back on Escape.
*/
describe('full screen where the browser cannot', () => {
  it('turns on, turns off, and toggles', () => {
    const { result } = renderHook(() => useFullscreen())
    expect(result.current.on).toBe(false)
    act(() => result.current.enter())
    expect(result.current.on).toBe(true)
    act(() => result.current.exit())
    expect(result.current.on).toBe(false)
    act(() => result.current.toggle())
    expect(result.current.on).toBe(true)
  })

  it('leaves on Escape', () => {
    const { result } = renderHook(() => useFullscreen())
    act(() => result.current.enter())
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(result.current.on).toBe(false)
  })
})
