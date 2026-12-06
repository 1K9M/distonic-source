import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Stage } from './Stage'

/*
  D395. On a phone the stage is one column and the explanation is a sheet
  elsewhere. From 900px the explanation is a full-height rail on the right,
  and the piano and the map share the left column — so the map sits under the
  piano, never under the explanation.
*/
afterEach(cleanup)

describe('the stage', () => {
  it('is one column when there is no aside', () => {
    render(
      <Stage chordNotes={[]} showHint={false}>
        <div data-testid="map" />
      </Stage>,
    )
    expect(document.querySelector('[data-stage-split]')).toBeNull()
    expect(document.querySelector('[data-stage-aside]')).toBeNull()
    expect(screen.getByTestId('map')).toBeTruthy()
  })

  it('puts the aside in a fixed rail beside a column holding the piano and the map', () => {
    render(
      <Stage chordNotes={[]} showHint={false} aside={<div data-testid="panel" />}>
        <div data-testid="map" />
      </Stage>,
    )
    const aside = document.querySelector('[data-stage-aside]')!
    expect(aside.contains(screen.getByTestId('panel'))).toBe(true)
    expect(aside.className).toMatch(/w-\[\d+px\]/)
    expect(aside.className).toContain('shrink-0')
    // The map is in the piano's column, not below the whole row.
    const column = document.querySelector('[data-stage]')!
    expect(column.contains(document.querySelector('[data-stage-piano]'))).toBe(true)
    expect(column.contains(screen.getByTestId('map'))).toBe(true)
    expect(aside.contains(screen.getByTestId('map'))).toBe(false)
  })
})
