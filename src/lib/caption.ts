/**
 * The lines to paste under a launch clip (phase 74 §6, 74.1 §3): a hook
 * for the title, a shorter one for X, a tagline for Product Hunt, an alt
 * text, the link. English only — this is copy for a post, not the app's
 * interface. The title is written in a player's words ("a major chord that
 * isn't in the key"); the theory ("a V borrowed from B Ionian") stays on
 * the card, where it can be read at leisure.
 *
 * Built from the showcase chord's analysis and the song's name, nothing
 * else: no line of the sheet is read, which the demo guardrail test holds
 * this file to.
 */

import type { AnalysedChord } from './analysis'
import { keyLabel, noteName } from './i18n/notes'
import type { Showcase, ShowcaseReason } from './showcase'
import type { TonalCentre } from './types'

export interface CaptionInput {
  title: string
  artist: string | null
  url: string
  centre: TonalCentre
  showcase: Showcase | { chord: AnalysedChord; reason: ShowcaseReason | 'chosen' }
}

const key = (c: TonalCentre) => keyLabel(c.tonic, c.mode, 'en')

/** "B minor", "G major" — the name a player uses, not the mode's. */
export function plainKey(c: TonalCentre): string {
  const minor = ['aeolian', 'dorian', 'phrygian', 'locrian', 'harmonic minor', 'melodic minor'].includes(c.mode)
  return `${noteName(c.tonic, 'en')} ${minor ? 'minor' : 'major'}`
}

const isMinorKey = (c: TonalCentre) => plainKey(c).endsWith('minor')
const isMajorChord = (chord: AnalysedChord) => /^[A-G][#b]?(?!m(?!aj))/.test(chord.symbol) && !/dim|°|ø/.test(chord.symbol)

/**
 * One plain phrase for the chord's role — a closed table, in the words a
 * player would use, not the theory's (phase 74.1, §3).
 */
export function plainPhrase({ chord, reason }: CaptionInput['showcase']): string {
  const numeral = chord.romanNumeral
  switch (reason) {
    case 'borrowed':
      if (isMinorKey(chord.centre) && isMajorChord(chord)) return "a major chord that isn't in the key"
      if (/^b(VII|VI|III)/.test(numeral)) return 'a chord borrowed from the parallel minor'
      if (/^iv\b/.test(numeral) && !isMinorKey(chord.centre)) return 'a minor chord where a major one should be'
      return `a ${isMajorChord(chord) ? 'major' : 'minor'} chord that isn't in the key`
    case 'secondary':
      return 'a chord that points at the next chord'
    case 'pivot':
      return 'the chord that changes the key'
    case 'rare':
      return 'the chord it plays only once'
    default:
      return 'the chord the chorus leans on'
  }
}

/** "the F# is a V borrowed from B Ionian" — the theory clause, kept for the Alt line and the card. */
export function showcaseClause({ chord, reason }: CaptionInput['showcase']): string {
  const it = `the ${chord.symbol}`
  switch (reason) {
    case 'borrowed': {
      const from = chord.borrowedFrom[0]
      const [tonic, mode] = (from ?? '').split(' ')
      return from
        ? `${it} is a ${chord.romanNumeral} borrowed from ${keyLabel(tonic, mode, 'en')}`
        : `${it} is a ${chord.romanNumeral} from outside the key`
    }
    case 'secondary':
      return chord.target ? `${it} is a ${chord.romanNumeral}, pulling toward the ${chord.target}` : `${it} is a secondary dominant`
    case 'pivot':
      return chord.pivot ? `${it} is where it turns from ${key(chord.pivot.from)} into ${key(chord.pivot.to)}` : `${it} is the hinge of a key change`
    case 'rare':
      return `${it} is the one chord it barely uses`
    case 'subdominant':
      return `${it} is the ${chord.romanNumeral}, the chord that opens it up`
    default:
      return `${it} is the ${chord.romanNumeral}`
  }
}

export interface Caption {
  /** Reddit: the hook. */
  title: string
  /** X: the same, shorter (≤ 200 characters). */
  x: string
  /** Product Hunt tagline (≤ 60 characters). */
  tagline: string
  alt: string
  link: string
}

const clip = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…')

export function caption(input: CaptionInput): Caption {
  const { chord } = input.showcase
  const scale = chord.chordScales[0]
  const hook = `${input.title} is in ${plainKey(input.centre)}, but the chord that makes it work is ${chord.symbol} — ${plainPhrase(input.showcase)}.`
  return {
    title: `${hook} I mapped the whole song.`,
    x: clip(`${hook} Every chord, mapped.`, 200),
    tagline: clip(`${input.title}, every chord explained`, 60),
    alt: `Distonic map of ${input.title} (${key(input.centre)}): hovering ${chord.symbol} lights up ${scale ? `${scale}` : 'its scale'} on the map and the fretboard`,
    link: input.url,
  }
}

/** The file as written beside the clip. */
export function captionText(input: CaptionInput): string {
  const c = caption(input)
  return `Title: ${c.title}\nX:     ${c.x}\nPH:    ${c.tagline}\nAlt:   ${c.alt}\nLink:  ${c.link}\n`
}
