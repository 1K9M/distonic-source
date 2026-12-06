import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useKeyCorrections } from './key-corrections'
import { usePanels } from './panels'
import { useSelection } from './selection'

/*
  These are the rules that moved out of App. Each of them existed before — as
  a bare effect, or written out at two call sites, or as a comment. None of
  them could be tested while it lived inside a 1,288-line component.
*/

describe('the panels compete for one slot', () => {
  it('shuts the notes index when the rail opens', () => {
    const { result } = renderHook(() => usePanels())
    act(() => result.current.toggleNotes())
    expect(result.current.notesOpen).toBe(true)

    act(() => result.current.toggleRail())
    expect(result.current.railOpen).toBe(true)
    expect(result.current.notesOpen).toBe(false)
  })

  it('shuts the rail when the notes index opens', () => {
    const { result } = renderHook(() => usePanels())
    act(() => result.current.toggleRail())
    act(() => result.current.toggleNotes())
    expect(result.current.notesOpen).toBe(true)
    expect(result.current.railOpen).toBe(false)
  })

  it('closes a panel by toggling it again', () => {
    const { result } = renderHook(() => usePanels())
    act(() => result.current.toggleRail())
    act(() => result.current.toggleRail())
    expect(result.current.railOpen).toBe(false)
  })
})

describe('choosing a chord cancels a preview', () => {
  const palette = { symbol: 'Am', notes: ['A', 'C', 'E'] } as never

  it('drops the palette preview in the same update as the selection', () => {
    // This was an effect keyed on `selected`, which meant one painted frame
    // with the neck showing the preview and the panel showing the selection.
    const { result } = renderHook(() => useSelection())
    act(() => result.current.setPreview(palette))
    act(() => result.current.select(2))
    expect(result.current.selected).toBe(2)
    expect(result.current.preview).toBeNull()
  })

  it('clears both on escape', () => {
    const { result } = renderHook(() => useSelection())
    act(() => result.current.select(1))
    act(() => result.current.setPreview(palette))
    act(() => result.current.clear())
    expect(result.current.selected).toBeNull()
    expect(result.current.preview).toBeNull()
  })

  it('leaves hover alone when a chord is chosen', () => {
    // Hover is a question about a chord; choosing one is not an answer to it.
    const { result } = renderHook(() => useSelection())
    act(() => result.current.setHovered(4))
    act(() => result.current.select(1))
    expect(result.current.hovered).toBe(4)
  })
})

describe('keys corrected by hand', () => {
  const G = { tonic: 'G', mode: 'ionian' } as const

  it('sets one section without touching the song', () => {
    const { result } = renderHook(() => useKeyCorrections())
    act(() => result.current.pick(2, G))
    expect(result.current.sections.get(2)).toEqual(G)
    expect(result.current.override).toBeNull()
  })

  it('clears a section when given nothing', () => {
    const { result } = renderHook(() => useKeyCorrections())
    act(() => result.current.pick(2, G))
    act(() => result.current.pick(2, null))
    expect(result.current.sections.has(2)).toBe(false)
  })

  it('closes the dialog whether it set or cleared', () => {
    const { result } = renderHook(() => useKeyCorrections())
    act(() => result.current.edit(2))
    act(() => result.current.pick(2, null))
    expect(result.current.editing).toBeNull()
  })

  it('replaces the map rather than mutating it', () => {
    // The map is React state; mutating it in place would skip the re-render.
    const { result } = renderHook(() => useKeyCorrections())
    act(() => result.current.pick(1, G))
    const first = result.current.sections
    act(() => result.current.pick(2, G))
    expect(result.current.sections).not.toBe(first)
    expect(first.has(2)).toBe(false)
  })

  it('forgets everything when a different song loads', () => {
    const { result } = renderHook(() => useKeyCorrections())
    act(() => result.current.setOverride(G))
    act(() => result.current.pick(1, G))
    act(() => result.current.reset())
    expect(result.current.override).toBeNull()
    expect(result.current.sections.size).toBe(0)
  })
})
