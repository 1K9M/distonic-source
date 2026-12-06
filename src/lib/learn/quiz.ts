/**
 * Three questions, generated (phase 75, §7). The RNG is injected so the
 * tests own it; the page uses Math.random. Keys come from the guitar-
 * friendly set; order and key differ between runs.
 *
 *   which — A and B of the concept, shuffled; pick the one with the move.
 *   spot  — the concept's B progression, rotated so the changed chord sits
 *           at a random position; tap where it happens.
 *   name  — a chord fragment (from a gallery song when one is known,
 *           else the concept's own B); pick the concept among three.
 */

import { CONCEPTS, type Concept, type ConceptId, type QuizType } from './concepts.ts'
import { QUIZ_KEYS, spell, spellLift, type Spelled } from './progression.ts'

export type Rng = () => number

export interface WhichQuestion {
  type: 'which'
  key: string
  /** The two versions, in the order shown; `answer` is the index with the move. */
  options: [(Spelled | null)[], (Spelled | null)[]]
  answer: 0 | 1
}

export interface SpotQuestion {
  type: 'spot'
  key: string
  chords: (Spelled | null)[]
  /** Index of the chord where it happens. */
  answer: number
}

export interface NameQuestion {
  type: 'name'
  key: string
  chords: (Spelled | null)[]
  /** Concept ids offered, shuffled; `answer` is the index of the right one. */
  options: ConceptId[]
  answer: number
}

export type Question = WhichQuestion | SpotQuestion | NameQuestion

const pick = <T,>(xs: readonly T[], rng: Rng): T => xs[Math.floor(rng() * xs.length) % xs.length]

function shuffle<T>(xs: T[], rng: Rng): T[] {
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function versions(c: Concept, key: string) {
  return { plain: spell(c.plain, key), withMove: c.liftBy ? spellLift(c.withMove, key, c.liftBy) : spell(c.withMove, key) }
}

/** Where B differs from A — the moment to spot. */
export function movePositions(c: Concept, key: string): number[] {
  const { plain, withMove } = versions(c, key)
  const out: number[] = []
  withMove.forEach((x, i) => {
    if (x && x.symbol !== plain[i]?.symbol) out.push(i)
  })
  // A key lift changes every chord after the bar: the moment is the first of them.
  return c.liftBy ? [out[0]] : out
}

export function whichQuestion(c: Concept, rng: Rng, key = pick(QUIZ_KEYS, rng)): WhichQuestion {
  const { plain, withMove } = versions(c, key)
  const flip = rng() < 0.5
  return { type: 'which', key, options: flip ? [withMove, plain] : [plain, withMove], answer: flip ? 0 : 1 }
}

export function spotQuestion(c: Concept, rng: Rng, key = pick(QUIZ_KEYS, rng)): SpotQuestion {
  const { withMove } = versions(c, key)
  const positions = movePositions(c, key)
  const target = positions[0] ?? 0
  if (c.liftBy) return { type: 'spot', key, chords: withMove, answer: target }
  // Rotate the loop so the move lands somewhere new each time (never on a bar line).
  const n = withMove.length
  const by = Math.floor(rng() * n)
  const chords = withMove.map((_, i) => withMove[(i + by) % n])
  return { type: 'spot', key, chords, answer: ((target - by) % n + n) % n }
}

export function nameQuestion(c: Concept, rng: Rng, key = pick(QUIZ_KEYS, rng), fragment?: (Spelled | null)[]): NameQuestion {
  const { withMove } = versions(c, key)
  const distractors = c.distractors ?? c.neighbours.map((n) => n.id)
  const options = shuffle([c.id, ...distractors.slice(0, 2)], rng)
  return { type: 'name', key, chords: fragment ?? withMove, options, answer: options.indexOf(c.id) }
}

/** The three for one page: one of each type the concept allows, in random order, filling from the allowed types. */
export function questionsFor(c: Concept, rng: Rng = Math.random): Question[] {
  const types = shuffle([...c.quizTypes], rng)
  while (types.length < 3) types.push(c.quizTypes[types.length % c.quizTypes.length])
  return types.slice(0, 3).map((t: QuizType) => (t === 'which' ? whichQuestion(c, rng) : t === 'spot' ? spotQuestion(c, rng) : nameQuestion(c, rng)))
}

/** For tests and for the sandbox: the concept a question came from, when it says. */
export function conceptOf(id: ConceptId): Concept {
  return CONCEPTS[id]
}
