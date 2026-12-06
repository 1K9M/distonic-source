import { describe, expect, it } from 'vitest'
import { keyAgreement, mirexKeyScore, rootAgreement, sparsePR } from '../../../bench/metrics/score'
import type { BenchEvent } from '../../../bench/adapters/rs200'

const ev = (symbol: string | null, duration: number | null, key = 'C'): BenchEvent => ({
  symbol, numeral: '', key, measure: 0, start: null, duration,
})

describe('root agreement', () => {
  it('scores by time, not by chord count', () => {
    // Three chords: two brief disagreements and one long agreement.
    // By count that is 1/3; by time it is 8/10.
    const a = [ev('C', 1), ev('F', 1), ev('G', 8)]
    const b = [ev('D', 1), ev('E', 1), ev('G', 8)]
    const r = rootAgreement(a, b)
    expect(r.unweighted).toBeCloseTo(1 / 3, 5)
    expect(r.weighted).toBeCloseTo(0.8, 5)
    expect(r.timed).toBe(true)
  })

  it('falls back to uniform weighting and says so', () => {
    const a = [ev('C', null), ev('F', null)]
    const b = [ev('C', null), ev('G', null)]
    const r = rootAgreement(a, b)
    expect(r.timed).toBe(false)
    expect(r.weighted).toBeCloseTo(0.5, 5)
  })

  it('scores roots only, ignoring quality and extensions', () => {
    const r = rootAgreement([ev('Cm7', 1)], [ev('Cmaj7', 1)])
    expect(r.weighted).toBe(1)
  })

  it('skips positions where either side has no chord', () => {
    const r = rootAgreement([ev(null, 5), ev('C', 1)], [ev('G', 5), ev('C', 1)])
    expect(r.totalTime).toBe(1)
    expect(r.weighted).toBe(1)
  })
})

describe('key agreement', () => {
  it('weights by time', () => {
    const a = [ev('C', 1, 'C'), ev('C', 9, 'Eb')]
    const b = [ev('C', 1, 'C'), ev('C', 9, 'C')]
    expect(keyAgreement(a, b).weighted).toBeCloseTo(0.1, 5)
  })
})

describe('MIREX key scoring with partial credit', () => {
  it('gives full credit only for an exact match', () => {
    expect(mirexKeyScore('C', 'C')).toBe(1)
  })
  it('gives a half for a fifth either way', () => {
    expect(mirexKeyScore('C', 'G')).toBe(0.5)
    expect(mirexKeyScore('C', 'F')).toBe(0.5)
  })
  it('gives 0.3 for the relative and 0.2 for the parallel', () => {
    expect(mirexKeyScore('C', 'A', false, true)).toBe(0.3)
    expect(mirexKeyScore('C', 'C', false, true)).toBe(0.2)
  })
  it('gives nothing for a tritone', () => {
    expect(mirexKeyScore('C', 'F#')).toBe(0)
  })
})

describe('sparse events use precision and recall, never accuracy', () => {
  it('tolerates an onset off by up to two positions', () => {
    const r = sparsePR([10, 40], [11, 41], 2)
    expect(r.tp).toBe(2)
    expect(r.precision).toBe(1)
    expect(r.recall).toBe(1)
  })

  it('does not tolerate three', () => {
    expect(sparsePR([10], [13], 2).tp).toBe(0)
  })

  it('counts a flood of guesses as poor precision, not good accuracy', () => {
    // One real event, twenty guesses. Accuracy over a long stream would look
    // fine; precision says 5%.
    const r = sparsePR([10], Array.from({ length: 20 }, (_, i) => i * 10), 2)
    expect(r.recall).toBe(1)
    expect(r.precision).toBeCloseTo(0.05, 5)
  })

  it('matches each expected event at most once', () => {
    const r = sparsePR([10], [9, 10, 11], 2)
    expect(r.tp).toBe(1)
    expect(r.fp).toBe(2)
  })
})
