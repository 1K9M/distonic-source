/**
 * What is true about a chord, with nothing said about it yet.
 *
 * The explanation engine used to hold sentences. That made it English, and it
 * made it hard to improve: changing what the tool *says* about a suspension
 * meant editing prose in four places, and changing what it *knows* meant
 * editing the same prose again.
 *
 * So the analysis stops here, at a list of facts. Everything downstream — the
 * English prose today, Spanish and Japanese later — is a composer that turns
 * facts into sentences in one language, free to order and combine them however
 * that language wants. See docs/plans/phase-harmony-2-languages.md.
 *
 * The other gain is testability. "Does it mention the suspension" is a fragile
 * assertion about wording; "does it produce a `suspension` fact" is not.
 */

import type { AnalysedChord } from './analysis'
import { cadenceKind } from './cadence.ts'
import type { AmbiguousSpan } from './ambiguity'
import type { SectionKey } from './key'
import { brightness, voiceLeading, type Brightness, type VoiceLeading } from './intuition'
import { substitution, suspension, tonicOverlap, type Substitution, type Suspension } from './why'
import type { HarmonicFunction, TonalCentre } from './types'

export type Fact =
  /** The job this chord does in the key, and the degree it sits on. */
  | { kind: 'role'; fn: HarmonicFunction; degree: number | null; numeral: string }
  /** Its own quality, independent of the key. */
  | { kind: 'quality'; name: string; notes: string[]; certain: boolean }
  /** How it relates to the key when it is not simply diatonic. */
  | {
      kind: 'relationship'
      relationship: AnalysedChord['relationship']
      target: string | null
      /** Secondary dominants: whether the target comes next (phase 86). */
      landing?: AnalysedChord['landing']
    }
  /** Notes it contains that the key does not. */
  | { kind: 'outside'; notes: string[] }
  /** The chord the key predicted here, and the swap that was made instead. */
  | { kind: 'substitution'; substitution: Substitution }
  /** A third replaced by its neighbour, and whether it ever lands. */
  | { kind: 'suspension'; suspension: Suspension }
  /** Every note of it sits inside the tonic, extended. */
  | { kind: 'insideTonic'; symbol: string; name: string }
  /** Borrowed from a parallel mode, and which way along bright-to-dark. */
  | { kind: 'brightness'; brightness: Brightness; tonic: string }
  /** What moved from the previous chord, and what stayed. */
  | { kind: 'voiceLeading'; leading: VoiceLeading; from: string }
  /** Where its odd note goes next. */
  | { kind: 'resolution'; note: string; to: string; direction: 'up' | 'down'; into: string | null }
  /** The parallel scales it is diatonic to. */
  | { kind: 'borrowedFrom'; scales: string[] }
  /** The hinge of a key change. */
  | { kind: 'pivot'; pivot: NonNullable<AnalysedChord['pivot']> }
  /** This section is in a different key from the song's home. */
  | { kind: 'modulation'; section: SectionKey; home: TonalCentre }
  /** The music holds this stretch in two keys at once. */
  | { kind: 'ambiguity'; span: AmbiguousSpan }
  /** The phrase comes to rest here. */
  | { kind: 'phraseEnd'; from: string | null; approach: 'perfect' | 'plagal' | 'deceptive' | 'other' }
  /** Scales that fit, most idiomatic first. */
  | { kind: 'chordScales'; scales: string[] }
  /** The interval each note plays within the chord. */
  | { kind: 'chordTones'; roles: { note: string; interval: string }[] }

export interface FactContext {
  next?: AnalysedChord
  prev?: AnalysedChord
  section?: SectionKey
  home?: TonalCentre
  ambiguity?: AmbiguousSpan
  isPhraseEnd?: boolean
}

/**
 * Everything true about this chord, in a fixed order.
 *
 * The order is the order a composer would most likely want them — what it is,
 * then how it differs from expectation, then what it does next — but a
 * composer is free to ignore it. Nothing here decides what gets said; that is
 * the composer's job, and the level's.
 */
export function factsFor(chord: AnalysedChord, ctx: FactContext = {}): Fact[] {
  const centre = chord.centre
  const out: Fact[] = []

  if (chord.pivot) out.push({ kind: 'pivot', pivot: chord.pivot })
  if (ctx.section?.isModulation && ctx.home)
    out.push({ kind: 'modulation', section: ctx.section, home: ctx.home })
  if (ctx.ambiguity) out.push({ kind: 'ambiguity', span: ctx.ambiguity })

  out.push({
    kind: 'role',
    fn: chord.function,
    degree: chord.degree,
    numeral: chord.romanNumeral,
  })
  out.push({
    kind: 'quality',
    name: chord.chordName,
    notes: chord.notes,
    certain: chord.qualityCertain,
  })
  if (chord.relationship !== 'diatonic')
    out.push({
      kind: 'relationship',
      relationship: chord.relationship,
      target: chord.target,
      landing: chord.landing,
    })
  if (chord.nonKeyNotes.length > 0) out.push({ kind: 'outside', notes: chord.nonKeyNotes })

  const sus = suspension(chord, centre, ctx.next)
  if (sus) out.push({ kind: 'suspension', suspension: sus })

  const sub = substitution(chord, centre)
  if (sub && sub.added.length > 0 && sub.removed.length > 0)
    out.push({ kind: 'substitution', substitution: sub })

  const shade = brightness(chord, centre)
  if (shade) out.push({ kind: 'brightness', brightness: shade, tonic: centre.tonic })
  else if (chord.borrowedFrom.length > 0)
    out.push({ kind: 'borrowedFrom', scales: chord.borrowedFrom.slice(0, 3) })

  const inside = tonicOverlap(chord, centre).insideTonic
  if (inside) out.push({ kind: 'insideTonic', symbol: inside.symbol, name: inside.name })

  if (ctx.prev) {
    const leading = voiceLeading(ctx.prev, chord)
    if (leading) out.push({ kind: 'voiceLeading', leading, from: ctx.prev.symbol })
  }

  const res = resolutionFact(chord, ctx.next)
  if (res) out.push(res)

  if (ctx.isPhraseEnd)
    out.push({
      kind: 'phraseEnd',
      from: ctx.prev?.romanNumeral ?? null,
      approach: cadenceKind(chord, ctx.prev),
    })

  out.push({ kind: 'chordTones', roles: chordToneRoles(chord) })
  out.push({ kind: 'chordScales', scales: chord.chordScales })
  return out
}

/** Pull one kind out of a fact list, typed. */
export function pick<K extends Fact['kind']>(
  facts: Fact[],
  kind: K,
): Extract<Fact, { kind: K }> | undefined {
  return facts.find((f): f is Extract<Fact, { kind: K }> => f.kind === kind)
}

// ------------------------------------------------------------- internals ---

import { Interval, Note } from 'tonal'
import { centreNotes } from './key'

function chordToneRoles(chord: AnalysedChord): { note: string; interval: string }[] {
  return chord.notes.map((n) => ({
    note: n,
    interval: Interval.distance(chord.root, n) || '1P',
  }))
}

/**
 * Where the chord's foreign note goes next.
 *
 * Only reported when it actually moves by a step into the following chord —
 * a foreign note that leaps, or that simply stops, is not resolving and saying
 * so would be inventing a pull that is not there.
 */
function resolutionFact(chord: AnalysedChord, next?: AnalysedChord): Fact | null {
  if (!next || chord.nonKeyNotes.length === 0) return null
  const targets = new Set([...next.notes, ...centreNotes(next.centre)].map((n) => Note.chroma(n)))
  for (const odd of chord.nonKeyNotes) {
    const c = Note.chroma(odd)
    if (c === undefined) continue
    for (const step of [1, -1]) {
      const landing = (((c + step) % 12) + 12) % 12
      if (!targets.has(landing)) continue
      const name = next.notes.find((n) => Note.chroma(n) === landing)
      if (!name) continue
      return {
        kind: 'resolution',
        note: odd,
        to: name,
        direction: step > 0 ? 'up' : 'down',
        into: next.symbol,
      }
    }
  }
  return null
}

