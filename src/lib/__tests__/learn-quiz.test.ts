import { describe, expect, it } from 'vitest'
import { CONCEPTS, CONCEPT_IDS } from '../learn/concepts'
import { movePositions, nameQuestion, questionsFor, spotQuestion, whichQuestion } from '../learn/quiz'
import { PROGRESS_KEY, aced, bestScore, recordScore } from '../learn/progress'

/* A seeded RNG owns every quiz test (phase 75, block 4). */
function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
  for (let i = 0; i < 4; i++) next()
  return next
}

describe('the quiz, generated', () => {
  it('"which one" shows A and B in either order and points at the one with the move', () => {
    const c = CONCEPTS['borrowed-iv']
    const q = whichQuestion(c, seeded(1), 'G')
    const right = q.options[q.answer].map((x) => x?.symbol)
    expect(right).toEqual(['G', 'C', 'Cm', 'G'])
    const flipped = [seeded(1), seeded(2), seeded(3), seeded(4)].map((r) => whichQuestion(c, r).answer)
    expect(new Set(flipped).size).toBe(2)
  })

  it('"spot the moment" rotates the loop and still knows where the move is', () => {
    const c = CONCEPTS['flat-seven']
    for (const seed of [1, 2, 3, 4, 5]) {
      const q = spotQuestion(c, seeded(seed), 'C')
      expect(q.chords[q.answer]?.symbol).toBe('Bb')
    }
    const answers = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => spotQuestion(c, seeded(s), 'C').answer))
    expect(answers.size).toBeGreaterThan(1)
    expect(movePositions(CONCEPTS['key-lift'], 'C')).toEqual([5])
  })

  it('"name the trick" offers the right concept and its two distractors, shuffled', () => {
    const c = CONCEPTS['secondary-dominant']
    const q = nameQuestion(c, seeded(7), 'C')
    expect(q.options).toHaveLength(3)
    expect(q.options).toContain('secondary-dominant')
    expect(q.options[q.answer]).toBe('secondary-dominant')
    expect(q.options).toEqual(expect.arrayContaining(['two-five-one', 'borrowed-iv']))
  })

  it('three questions per page, each an allowed type, different between runs', () => {
    for (const id of CONCEPT_IDS) {
      const qs = questionsFor(CONCEPTS[id], seeded(11))
      expect(qs).toHaveLength(3)
      for (const q of qs) expect(CONCEPTS[id].quizTypes).toContain(q.type)
    }
    const a = JSON.stringify(questionsFor(CONCEPTS['borrowed-iv'], seeded(1)))
    const b = JSON.stringify(questionsFor(CONCEPTS['borrowed-iv'], seeded(2)))
    expect(a).not.toBe(b)
    expect(JSON.stringify(questionsFor(CONCEPTS['borrowed-iv'], seeded(1)))).toBe(a)
  })
})

describe('progress in this browser only', () => {
  it('keeps the best score, tolerates a blocked store, and knows an ace', () => {
    localStorage.removeItem(PROGRESS_KEY)
    expect(bestScore('borrowed-iv')).toBeNull()
    recordScore('borrowed-iv', 2)
    recordScore('borrowed-iv', 1)
    expect(bestScore('borrowed-iv')).toBe(2)
    expect(aced('borrowed-iv')).toBe(false)
    recordScore('borrowed-iv', 3)
    expect(aced('borrowed-iv')).toBe(true)
    localStorage.setItem(PROGRESS_KEY, '{not json')
    expect(bestScore('borrowed-iv')).toBeNull()
    const had = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      expect(() => recordScore('flat-seven', 3)).not.toThrow()
    } finally {
      Storage.prototype.setItem = had
    }
  })
})
