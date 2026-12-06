import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Fretboard } from './Fretboard'
import { tuningById } from '../lib/fretboard'
import { pitchClassSwatch } from '../lib/colour'

/*
  Reported: on the key layer "only the root note is highlighted, the scale
  notes are too faint to really pay attention to it".

  Scale tones are drawn almost into the board on purpose — against a chord they
  are context, and context that competes with the shape is noise. The key layer
  has no shape to compete with, so the same treatment reads as nothing being
  lit. These pin the difference rather than a screenshot, since the machine
  that serves this is headless.
*/

const swatch = pitchClassSwatch('A')
const props = {
  tuning: tuningById('e-standard'),
  scaleNotes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
  chordNotes: ['A'],
  nonKeyNotes: [],
  root: 'A',
  swatch,
}

const fills = (el: HTMLElement) =>
  [...el.querySelectorAll('circle')].map((c) => c.getAttribute('fill'))

afterEach(cleanup)

describe('the key layer', () => {
  it('draws scale tones in the board colour when a chord is the subject', () => {
    const { container } = render(<Fretboard {...props} />)
    expect(fills(container)).toContain('#1a1f29')
  })

  it('draws them in the key colour when the scale is the subject', () => {
    const { container } = render(<Fretboard {...props} scaleProminent />)
    const drawn = fills(container)
    expect(drawn, 'scale tones should carry the key colour').toContain(swatch.fill)
    expect(drawn, 'nothing should still be drawn into the board').not.toContain('#1a1f29')
  })

  it('keeps the root distinguishable from the scale around it', () => {
    // The tonic draws as a filled square rather than a circle, so raising the
    // scale must not cost the one thing anchoring it.
    const { container } = render(<Fretboard {...props} scaleProminent />)
    expect(container.querySelectorAll('rect[fill="' + swatch.hex + '"]').length).toBeGreaterThan(0)
  })
})
