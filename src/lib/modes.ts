/**
 * What a mode actually is, in a sentence a player can use.
 *
 * The key was a label — "A Aeolian" — with a picker behind it and nothing that
 * said what that means or what to expect from it. Every mode has one interval
 * that defines it and one chord where you hear that interval, and those two
 * facts are most of what anyone needs.
 */

import { Mode, Note } from 'tonal'
import { diatonicChords } from './palette'
import type { ModeName, TonalCentre } from './types'

export interface ModeDescription {
  /** The everyday name, where one exists. */
  alias: string | null
  /** One line: what this mode is, against the major scale. */
  summary: string
  /** The interval that makes it itself. */
  signature: string
  /** The chord where you hear that interval, as a numeral. */
  tellChord: string | null
  /** What it tends to be used for. */
  character: string
}

const MODES: Record<ModeName, Omit<ModeDescription, 'tellChord'>> = {
  ionian: {
    alias: 'the major scale',
    summary: 'The major scale itself — the one every other mode is described against.',
    signature: 'a major 3rd and a leading tone a semitone below the tonic',
    character: 'Bright, and it resolves hard: the V pulls back to the I more strongly than in any other mode.',
  },
  aeolian: {
    alias: 'the natural minor',
    summary: 'Major with a flat 3rd, 6th and 7th. The standard minor sound.',
    signature: 'a flat 7th, so there is no leading tone pulling up to the tonic',
    character:
      'Minor without the tension of the harmonic minor — it falls to the tonic rather than being pulled to it, which is why bVII–i is so common and V–i so rare here.',
  },
  dorian: {
    alias: null,
    summary: 'Minor, but with a major 6th — one bright note in an otherwise minor key.',
    signature: 'a major 6th, where the natural minor has a flat one',
    character:
      'The major IV is the giveaway and the whole appeal: a minor key that does not sound sad. Heavily used in rock, folk and funk.',
  },
  phrygian: {
    alias: null,
    summary: 'Minor with a flat 2nd — the note right next to the tonic.',
    signature: 'a flat 2nd, a semitone above the tonic',
    character:
      'That bII leaning on the tonic is the entire sound: Spanish in one idiom, metal in another. Dark, and unmistakable after one chord.',
  },
  lydian: {
    alias: null,
    summary: 'Major with a sharp 4th.',
    signature: 'a sharp 4th, the only note separating it from the major scale',
    character:
      'Brighter than major and oddly weightless — the raised 4th removes the pull the perfect 4th creates, so it floats rather than resolves.',
  },
  mixolydian: {
    alias: null,
    summary: 'Major with a flat 7th.',
    signature: 'a flat 7th, so the V is minor and the bVII is major',
    character:
      'Major without the leading tone. The bVII replaces the dominant as the chord that leads home, which is most of the rock and blues vocabulary.',
  },
  locrian: {
    alias: null,
    summary: 'Minor with a flat 2nd and a flat 5th — the tonic chord is diminished.',
    signature: 'a flat 5th above the tonic',
    character:
      'Almost never a key in its own right, because a diminished tonic cannot sit still. Turns up as a passing colour rather than a home.',
  },
}

export function describeMode(centre: TonalCentre): ModeDescription {
  const base = MODES[centre.mode]
  const palette = diatonicChords(centre)
  // The chord built on the mode's characteristic degree — where you hear it.
  const tell: Partial<Record<ModeName, number>> = {
    dorian: 4,
    phrygian: 2,
    lydian: 4,
    mixolydian: 7,
    aeolian: 7,
    locrian: 5,
    ionian: 5,
  }
  const degree = tell[centre.mode]
  return {
    ...base,
    tellChord: degree ? (palette[degree - 1]?.numeral ?? null) : null,
  }
}

/** The mode's notes, spelled. */
export function modeNotes(centre: TonalCentre): string[] {
  return Mode.notes(centre.mode, Note.pitchClass(centre.tonic))
}
