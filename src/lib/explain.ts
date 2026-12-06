import { Interval } from 'tonal'
import { keyLabel } from './i18n/notes'
import type { AnalysedChord } from './analysis'
import { factsFor } from './facts'
import { compose } from './compose/compose'
import { phrasesFor } from './compose/registry'
import { chromeFor, functionName, relationshipName } from './i18n/chrome'
import { currentLocale } from './i18n/locale'
import type { SectionKey } from './key'
import type { TonalCentre } from './types'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())


/**
 * The teacher layer.
 *
 * Four levels, and the gradient is not simply "more words". As the level goes
 * up, *less* is said about the ordinary and more about the interesting: a plain
 * tonic chord gets a paragraph at Plain and a single character at Advanced,
 * while a secondary dominant gets steadily more specific until it is talking
 * about voice leading and substitute options.
 *
 * The rule for what earns a mention at each level:
 *   1 Plain     everything, in words that assume nothing
 *   2 Naming    everything, but now the terms are named and defined
 *   3 Fluent    the move itself; vocabulary assumed, definitions dropped
 *   4 Advanced  only what a fluent player would not already have seen
 */

export const LEVELS = [1, 2, 3] as const
export type Level = (typeof LEVELS)[number]

/**
 * The control reads "Music theory level: ___".
 *
 * A plain competence ladder, which is what people expect from a control like
 * this. It does mean the label no longer explains the inversion — a higher
 * level produces *less* text about ordinary chords, not more — so the blurbs
 * carry that instead, and the top one says it outright.
 */


export const LEVEL_BLURBS: Record<Level, string> = {
  1: 'What it does and what moved. No theory words at all.',
  2: 'The same, with the names — each one introduced where it first matters.',
  3: "Vocabulary assumed, and only what isn't obvious. Ordinary chords say little; the interesting ones say a lot.",
}

export interface Explanation {
  headline: string
  points: string[]
}

export interface ExplainContext {
  next?: AnalysedChord
  prev?: AnalysedChord
  section?: SectionKey
  /** True when this chord ends its section — where cadences land. */
  isPhraseEnd?: boolean
}



// --------------------------------------------------------------- helpers ---

// ------------------------------------------------------------------ main ---

export function explain(
  chord: AnalysedChord,
  ctx: ExplainContext,
  level: Level,
): Explanation {
  const centre: TonalCentre = chord.centre
  const degreeName = chord.degree ? phrasesFor(currentLocale()).degreeName(chord.degree) : null

  // Degree names only describe chords that are actually of the key. A7 in F
  // sits on F's 3rd degree, but calling it "the mediant" and saying that is
  // what V/vi means is two different kinds of wrong in one sentence.
  const nameableDegree = chord.relationship === 'diatonic' ? degreeName : null
  const p = phrasesFor(currentLocale())
  const headline =
    level === 1
      ? p.headlinePlain(chord.function, chord.degree === 1)
      : level === 2
        ? nameableDegree
          ? p.headlineDegree(nameableDegree, chord.romanNumeral)
          : p.headlineRelationship(chord.romanNumeral, p.relationshipTitle(chord.relationship))
        : `${chord.romanNumeral} · ${functionName(chord.function, chromeFor(currentLocale()))}${
            chord.relationship !== 'diatonic'
              ? ` · ${relationshipName(chord.relationship, chromeFor(currentLocale())).toLowerCase()}`
              : ''
          }`

  /*
    The analysis stops at facts and the composer takes it from there. Nothing
    below this line knows any music, and nothing above it knows any English —
    which is what makes a second language a second composer rather than a
    second copy of this file.
  */
  const facts = factsFor(chord, {
    next: ctx.next,
    prev: ctx.prev,
    section: ctx.section,
    home: ctx.section?.centre,
    isPhraseEnd: ctx.isPhraseEnd,
  })
  const points = compose(
    facts,
    { symbol: chord.symbol, numeral: chord.romanNumeral, centre },
    level,
    p,
  )
  return { headline, points }
}

// ------------------------------------------------------------ level bits ---

/** One line about the section as a whole, for the teacher panel's header. */
export function explainSection(
  section: SectionKey,
  home: TonalCentre,
  level: Level,
): string | null {
  // A section that does not modulate has nothing to report: the key is named
  // on its own control and on the section header. Saying "this section is in
  // the home key" spent the most prominent line in the explanation restating
  // something already on screen twice.
  if (!section.isModulation) return null
  const iv = Interval.distance(home.tonic, section.centre.tonic)
  return phrasesFor(currentLocale()).sectionModulates(
    level,
    section.name,
    home.tonic,
    localKey(section.centre),
    iv,
  )
}
