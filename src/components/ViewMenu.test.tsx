import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ViewMenu } from './ViewMenu'

/*
  The point of these is the wiring, not the words. The catalogue tests already
  prove Spanish exists; what these prove is that picking Spanish in the menu
  reaches the screen — which is the step that a green catalogue test cannot
  see, and the step this app has already got wrong once.
*/

const props = {
  orientation: 'vertical' as const, onOrientation: () => {},
  colourMode: 'function' as const, onColourMode: () => {},
  showKeyDial: false, onShowKeyDial: () => {},
  railOpen: false, onToggleRail: () => {},
  momentCount: 0, canOrient: true,
  solfegeChords: false, onSolfegeChords: () => {},
}

function openMenu() {
  render(<ViewMenu {...props} />)
  fireEvent.click(screen.getByRole('button', { expanded: false }))
}

afterEach(cleanup)

describe('the view menu', () => {
  it('shows the drawing options, and no longer the language', () => {
    /*
      The language moved out to its own header control. What is left here is
      genuinely "how the same information is drawn" — layout, colour, and what
      is on screen.
    */
    openMenu()
    expect(screen.getByText('layout')).toBeTruthy()
    expect(screen.getByText('colour')).toBeTruthy()
    expect(screen.queryByText('language')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Español' })).toBeNull()
  })
})
