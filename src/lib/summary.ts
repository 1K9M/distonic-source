/**
 * The one chord that makes a mode sound like itself (A3): the degree each
 * mode is known by, if the song uses it — Dorian's major IV, Mixolydian's
 * bVII, Lydian's II, Aeolian's bVI, Phrygian's bII, Locrian's bV; in the
 * major key the dominant, which is what pulls home. Null when the song
 * never plays that chord, and the summary then names the home chord.
 */
const CHARACTERISTIC: Record<string, number> = { dorian: 4, mixolydian: 7, lydian: 2, aeolian: 6, phrygian: 2, locrian: 5, ionian: 5 }
export function characteristicChord(chords: AnalysedChord[], mode: string): { symbol: string; numeral: string; mode: string } | null {
  const degree = CHARACTERISTIC[mode] ?? 5
  const hit = chords.find((c) => c.isDiatonic && c.degree === degree && c.degree !== 1)
  return hit ? { symbol: hit.symbol, numeral: hit.romanNumeral, mode } : null
}

/**
 * The song in a paragraph.
 *
 * Per-chord analysis answers "what is this doing here". It cannot answer "what
 * is this song" — that needs the shape of the whole thing: what key it lives
 * in, whether it stays there, how the sections run, and which two or three
 * moments are the reason anyone would look twice.
 *
 * Same split as the chord engine: facts first, prose second, so a second
 * language is a second composer. See src/lib/facts.ts.
 *
 * **This never touches lyrics.** It reads section names, chord symbols,
 * numerals and keys — the structure the sheet declares and the harmony we
 * derived. The words someone pasted are not summarised, quoted, or used.
 */

import type { AnalysedChord } from './analysis'
import { keyLabel } from './i18n/notes'
import { phrasesFor } from './compose/registry'
import { currentLocale } from './i18n/locale'
import type { Moment, MomentReason } from './interest'
import { type SongKeys } from './key'
import type { TonalCentre } from './types'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())


export type SongFact =
  | { kind: 'home'; centre: TonalCentre; sure: boolean; alt: TonalCentre | null }
  | { kind: 'modulates'; to: { name: string; centre: TonalCentre }[] }
  | { kind: 'structure'; order: string[]; distinct: string[]; alternating: boolean }
  | { kind: 'palette'; chords: number; distinct: number; outside: string[] }
  | { kind: 'moments'; top: { symbol: string; reason: MomentReason }[] }
  | { kind: 'noThirds'; count: number }
  | { kind: 'plain'; device: { symbol: string; numeral: string; mode: string } | null }

export function songFacts(
  chords: AnalysedChord[],
  keys: SongKeys,
  moments: Moment[],
): SongFact[] {
  if (chords.length === 0) return []
  const out: SongFact[] = []

  const sure = keys.homeConfidence >= 0.25
  const runnerUp = keys.global.all.find((c) => c.tonic !== keys.home.tonic || c.mode !== keys.home.mode) ?? null
  out.push({ kind: 'home', centre: keys.home, sure, alt: sure || !runnerUp ? null : { tonic: runnerUp.tonic, mode: runnerUp.mode } })

  const moved = keys.sections
    .filter((s) => s.isModulation)
    .map((s) => ({ name: s.name, centre: s.centre }))
  if (moved.length > 0) out.push({ kind: 'modulates', to: moved })

  const order: string[] = []
  for (const c of chords) {
    const name = c.occurrence.sectionName
    if (order[order.length - 1] !== name) order.push(name)
  }
  const distinct = [...new Set(order)]
  // Alternating means A B A B, not merely repeating: two names taking turns.
  const alternating =
    distinct.length === 2 && order.every((n, i) => n === distinct[i % 2]) && order.length >= 4
  out.push({ kind: 'structure', order, distinct, alternating })

  const outside = [...new Set(chords.filter((c) => !c.isDiatonic).map((c) => c.symbol))]
  out.push({
    kind: 'palette',
    chords: chords.length,
    distinct: new Set(chords.map((c) => c.symbol)).size,
    outside,
  })

  const noThirds = chords.filter((c) => !c.qualityCertain).length
  if (noThirds > chords.length / 3) out.push({ kind: 'noThirds', count: noThirds })

  /*
    Ambiguity alone does not make a summary. A plain I-V-vi-IV genuinely does
    sit between its major and its relative minor, and the rail is right to flag
    it — but leading a whole-song brief with it, on a song that does nothing
    else, tells the reader there is something here when there is not. Harmony
    that actually departs earns the sentence; a tie between two readings of the
    same four chords does not.
    Deduplicated by symbol: the same chord flagged three times is one fact.
    */
  const seen = new Set<string>()
  const top: { symbol: string; reason: MomentReason }[] = []
  for (const m of moments) {
    if (m.reason.kind === 'ambiguous') continue
    if (seen.has(m.chord.symbol)) continue
    seen.add(m.chord.symbol)
    top.push({ symbol: m.chord.symbol, reason: m.reason })
    if (top.length === 3) break
  }
  if (top.length > 0) out.push({ kind: 'moments', top })
  else if (outside.length === 0 && moved.length === 0) out.push({ kind: 'plain', device: characteristicChord(chords, keys.home.mode) })

  return out
}

/**
 * One paragraph.
 *
 * Three sentences at most: where it lives, how it is built, and what is worth
 * a second look. When there is nothing worth a second look it says so — a
 * summary that manufactures interest for a three-chord song is worse than no
 * summary, because it teaches the reader to stop believing it.
 */
/**
 * The song in a paragraph, in the reader's language.
 *
 * Renamed from `summariseEn` when it stopped being English-only. Same split as
 * the chord composer: this decides what is worth saying about a whole song,
 * the phrasebook says it.
 */
export function summarise(facts: SongFact[]): string {
  if (facts.length === 0) return ''
  const p = phrasesFor(currentLocale())
  const of = <K extends SongFact['kind']>(k: K) =>
    facts.find((f): f is Extract<SongFact, { kind: K }> => f.kind === k)
  const parts: string[] = []

  const home = of('home')
  const mod = of('modulates')
  if (home) {
    if (mod)
      parts.push(
        p.briefModulates(
          localKey(home.centre),
          mod.to.map((m) => ({ key: localKey(m.centre), section: m.name.toLowerCase() })),
        ),
      )
    else parts.push(p.briefHomeOnly(localKey(home.centre), home.sure, home.alt ? localKey(home.alt) : null))
  }

  const st = of('structure')
  const pal = of('palette')
  if (st && pal)
    parts.push(
      p.briefStructure(
        st.order.map((x) => x.toLowerCase()),
        st.distinct.map((x) => x.toLowerCase()),
        st.alternating,
        pal.distinct,
      ),
    )

  const moments = of('moments')
  const noThirds = of('noThirds')
  if (moments)
    parts.push(
      p.briefMoments(
        moments.top.map((m) => ({ symbol: m.symbol, reason: p.momentReason(m.reason) })),
      ),
    )
  else if (of('plain')) parts.push(p.briefPlain(of('plain')!.device, home ? localKey(home.centre) : ''))
  else if (pal && pal.outside.length > 0) parts.push(p.briefOutside(pal.outside))

  if (noThirds && pal) parts.push(p.briefNoThirds(noThirds.count, pal.chords))

  return parts.join(' ')
}

