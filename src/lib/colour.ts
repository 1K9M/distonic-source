import { Note } from 'tonal'
import type { HarmonicFunction } from './types'

/**
 * Two colour systems, deliberately different in kind.
 *
 * FUNCTION is key-relative: the tonic is green in every song, so the shape of
 * a progression is comparable across songs at a glance.
 *
 * PITCH CLASS is absolute: hue runs around the circle of fifths, so the same
 * chord is the same colour whatever key it lands in. Useful when you're
 * thinking about the neck rather than the page.
 */

export interface Swatch {
  /** Full-strength line/text colour. */
  hex: string
  /** Translucent fill for a block. */
  fill: string
  /** Glow used behind selected elements. */
  glow: string
}

export const FUNCTION_COLOURS: Record<HarmonicFunction, Swatch> = {
  tonic: { hex: '#3ddc97', fill: 'rgba(61,220,151,0.16)', glow: 'rgba(61,220,151,0.45)' },
  subdominant: { hex: '#5b8cff', fill: 'rgba(91,140,255,0.16)', glow: 'rgba(91,140,255,0.45)' },
  dominant: { hex: '#ffb020', fill: 'rgba(255,176,32,0.16)', glow: 'rgba(255,176,32,0.45)' },
  modal: { hex: '#b78bff', fill: 'rgba(183,139,255,0.16)', glow: 'rgba(183,139,255,0.45)' },
  chromatic: { hex: '#ff4d6d', fill: 'rgba(255,77,109,0.10)', glow: 'rgba(255,77,109,0.45)' },
}

export const FUNCTION_ORDER: HarmonicFunction[] = [
  'tonic',
  'subdominant',
  'dominant',
  'modal',
  'chromatic',
]

/** The one colour reserved for "this note is not in the key" — never a function. */
export const NON_KEY: Swatch = {
  hex: '#00e5ff',
  fill: 'rgba(0,229,255,0.18)',
  glow: 'rgba(0,229,255,0.5)',
}

/** Circle-of-fifths order, so adjacent hues are adjacent keys. */
export const FIFTHS_ORDER = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]

export function pitchClassSwatch(note: string): Swatch {
  const chroma = Note.chroma(note)
  const idx = chroma === undefined ? 0 : FIFTHS_ORDER.indexOf(chroma)
  const hue = Math.round((idx / 12) * 360)
  return {
    hex: `hsl(${hue} 85% 66%)`,
    fill: `hsl(${hue} 85% 60% / 0.18)`,
    glow: `hsl(${hue} 85% 60% / 0.45)`,
  }
}

export type ColourMode = 'function' | 'pitch-class'

export function swatchFor(mode: ColourMode, fn: HarmonicFunction, root: string): Swatch {
  return mode === 'function' ? FUNCTION_COLOURS[fn] : pitchClassSwatch(root)
}
