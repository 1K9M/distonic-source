import type { AnalysedChord } from './analysis'
import { parseNote, pcOf } from './theory/pitch.ts'
import { degree, scaleNotes } from './theory/scales.ts'
import type { HarmonicFunction, ModeName, TonalCentre } from './types'
import { DEFAULT_WINDOW, voiceChord, voiceSection, type Voice, type Voicing, type Window } from './voicer'

/**
 * One row of the stack view per chord (phase 89): what was played, what the
 * key expected on that degree, how they differ note by note, and the gaps
 * between the played notes. Pure: no DOM, no wording — labels are the
 * engine's own fields, turned into words by the component.
 */

export type Marker = 'none' | 'octave' | 'foreign'

export interface StackRow {
  /** The chord's index in the song, for selection and play. */
  index: number
  symbol: string
  label: { roman: string; degree: number | null; fn: HarmonicFunction }
  key: { tonicPc: number; mode: ModeName }
  inKeyPcs: number[]
  played: { voice: Voice; midi: number; marker: Marker }[]
  /** The diatonic triad on the chord's degree, or null when it is the played chord. */
  expectedChord: string | null
  expectedNotes: { midi: number; forVoice: Voice }[]
  /** Between adjacent played notes, bottom up, in tones: 1.5, 2. */
  gapsInTones: number[]
  /** Step 1 placeholder; engine tension replaces it in step 2. */
  atHome: { score: number; foreign: boolean }
  fallback: boolean
}

export interface StackSection {
  sectionIndex: number
  name: string
  centre: TonalCentre
  rows: StackRow[]
}

const pc = (name: string) => pcOf(parseNote(name)!)
const mod = (n: number) => ((n % 12) + 12) % 12

/** The diatonic triad on the degree the chord's root stands on: by pitch class when the root is in the key, else by letter. */
export function expectedTriad(root: string, centre: TonalCentre): { name: string; pcs: number[] } | null {
  const scale = scaleNotes(centre.tonic, centre.mode)
  if (!scale) return null
  const rootPc = pc(root)
  let i = scale.findIndex((n) => pc(n) === rootPc)
  if (i < 0) {
    const d = degree(centre.tonic, root)
    if (!d) return null
    i = d.number - 1
  }
  const names = [scale[i], scale[(i + 2) % 7], scale[(i + 4) % 7]]
  const pcs = names.map(pc)
  const third = mod(pcs[1] - pcs[0])
  const fifth = mod(pcs[2] - pcs[0])
  const suffix = fifth === 6 ? 'dim' : fifth === 8 ? 'aug' : third === 3 ? 'm' : ''
  return { name: names[0] + suffix, pcs }
}

export function stackRow(chord: AnalysedChord, index: number, voicing: Voicing, centre: TonalCentre, window: Window = DEFAULT_WINDOW): StackRow {
  const scale = scaleNotes(centre.tonic, centre.mode) ?? []
  const inKey = scale.map(pc)
  const played = voicing.notes
  const playedPcs = new Set(played.map((n) => mod(n.midi)))
  const root = chord.root || chord.symbol.match(/^[A-G][b#]?/)?.[0] || centre.tonic
  const triad = expectedTriad(root, centre)
  const same = !!triad && triad.pcs.length === playedPcs.size && triad.pcs.every((p) => playedPcs.has(p))
  // The expected chord voiced by the same rules, root in the bass: where each of its notes would sit.
  const expectedVoicing = triad ? voiceChord(triad.name, null, window) : null
  const expectedAt = new Map((expectedVoicing?.notes ?? []).map((n) => [mod(n.midi), n.midi]))

  const expectedNotes: StackRow['expectedNotes'] = []
  const used = new Set<number>()
  const marked = played.map((n) => {
    const p = mod(n.midi)
    if (!triad) return { ...n, marker: 'none' as Marker }
    if (triad.pcs.includes(p)) {
      const at = expectedAt.get(p)
      if (at === undefined || at === n.midi) return { ...n, marker: 'none' as Marker }
      expectedNotes.push({ midi: at, forVoice: n.voice })
      return { ...n, marker: 'octave' as Marker }
    }
    // A key note the triad does not hold (a diatonic 7th, a sus 4th) colours the chord without leaving the key.
    if (inKey.includes(p)) return { ...n, marker: 'none' as Marker }
    // What the key expected instead, on the neighbouring key: the expected
    // triad's tone a semitone away (Ab for A in Fm), else the key's own note
    // a semitone away (F under an F# bass in A minor). Every note outside a
    // seven-note key has a key note on at least one side.
    const triadSide = [p + 1, p - 1].map(mod).find((q) => triad.pcs.includes(q) && !used.has(q))
    const keySide = [p - 1, p + 1].map(mod).find((q) => inKey.includes(q))
    const instead = triadSide ?? keySide ?? p
    used.add(instead)
    expectedNotes.push({ midi: n.midi + (mod(instead - p) === 1 ? 1 : -1), forVoice: n.voice })
    return { ...n, marker: 'foreign' as Marker }
  })

  const foreign = marked.some((n) => n.marker === 'foreign')
  const score = foreign ? 0.25 : chord.relationship === 'diatonic' && chord.degree === 1 ? 1 : 0.8
  return {
    index,
    symbol: chord.symbol,
    label: { roman: chord.romanNumeral, degree: chord.degree, fn: chord.function },
    key: { tonicPc: pc(centre.tonic), mode: centre.mode },
    inKeyPcs: inKey,
    played: marked,
    expectedChord: triad && !same ? triad.name : null,
    expectedNotes,
    gapsInTones: played.slice(1).map((n, i) => (n.midi - played[i].midi) / 2),
    atHome: { score, foreign },
    fallback: voicing.fallback,
  }
}

/** Every section of the song as stack rows, in song order, each against its own key. */
export function stackSections(
  chords: AnalysedChord[],
  sectionNames: string[],
  centreFor: (sectionIndex: number) => TonalCentre,
  window: Window = DEFAULT_WINDOW,
): StackSection[] {
  const groups = new Map<number, number[]>()
  chords.forEach((c, i) => groups.set(c.occurrence.sectionIndex, [...(groups.get(c.occurrence.sectionIndex) ?? []), i]))
  return [...groups.entries()].map(([sectionIndex, idx]) => {
    const centre = centreFor(sectionIndex)
    const voicings = voiceSection(idx.map((i) => chords[i].symbol), window)
    const rows: StackRow[] = []
    idx.forEach((i, k) => {
      const v = voicings[k]
      if (v) rows.push(stackRow(chords[i], i, v, centre, window))
    })
    return { sectionIndex, name: sectionNames[sectionIndex] ?? '', centre, rows }
  })
}

/** 1.5 → "1½", 2 → "2". */
export function tones(n: number): string {
  const whole = Math.floor(n)
  return n === whole ? String(n) : `${whole || ''}½`
}

const PITCHES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
/** MIDI → the pitch strings the audio engine plays: 60 → "C4". */
export const pitchOf = (midi: number) => `${PITCHES[mod(midi)]}${Math.floor(midi / 12) - 1}`
