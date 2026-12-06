/** "up 1 fret", "down 2 frets", "stays" — the label for a voice-leading move, in the reader's language. */

import { fill, type LearnStrings } from '../i18n/learn.ts'

export function moveLabel(frets: number, s: LearnStrings): string {
  if (frets === 0) return s.stays
  const n = Math.abs(frets)
  const [one, many] = (frets > 0 ? s.upFrets : s.downFrets).split('|')
  return fill(n === 1 ? one : many, { n })
}
