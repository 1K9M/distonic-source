import { describe, expect, it } from 'vitest'
import { analyseSong } from '../analysis'
import { detectKey, detectKeys } from '../key'
import { flattenChords, parseSong } from '../parser'

/**
 * What must hold for *any* input, including inputs nobody would write.
 *
 * The benchmark already runs a fixed list of hostile sheets, and a fixed list
 * only ever finds what someone thought of. These are invariants instead: a
 * seeded generator makes thousands of adversarial sheets and every one has to
 * satisfy the same properties. When one fails it prints the seed, so the
 * failure is reproducible rather than a story about a flake.
 *
 * The properties are deliberately weak — "does not throw", "is deterministic",
 * "does not invent chords". A parser fed line noise has no correct answer, but
 * it still has wrong behaviours, and those are what this pins down.
 */

/** xorshift32. Seeded so a failure can be replayed from the printed number. */
function rng(seed: number) {
  let x = seed || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return ((x >>> 0) % 1_000_000) / 1_000_000
  }
}

const PIECES = [
  'Am', 'F', 'C', 'G7', 'Bb', 'F#m7b5', 'Csus4', 'N.C.', 'D/F#', 'Cmaj7#11',
  '[Verse]', '[Chorus]', '|', '||', '/', '%', 'x4', '(2x)', '-', '—',
  'lorem', 'ipsum', 'dolor', '', ' ', '\t', '\n', '\r\n',
  'H', 'Z9', '???', '###', 'ØØ', 'Ω', '你好', 'مرحبا', '🎸', '​',
  String.fromCharCode(0), String.fromCharCode(7), String.fromCharCode(0x202e),
  'A'.repeat(50), '1234567890', 'Am/', '/Am', 'Am//', '((', '))',
]

function sheet(rand: () => number, maxTokens = 60): string {
  const n = Math.floor(rand() * maxTokens)
  let out = ''
  for (let i = 0; i < n; i++) {
    out += PIECES[Math.floor(rand() * PIECES.length)]
    out += rand() < 0.3 ? '\n' : ' '
  }
  return out
}

/** Parse, detect and analyse — the whole pipeline, as the app runs it. */
function pipeline(input: string) {
  const song = parseSong(input)
  const occurrences = flattenChords(song)
  const keys = detectKeys(occurrences)
  const analysed = analyseSong(occurrences, (o) =>
    keys.sections.find((s) => s.sectionIndex === o.sectionIndex)?.centre ?? keys.home,
  )
  return { song, occurrences, analysed }
}

/** Run a property over N generated sheets, reporting the seed that broke it. */
function forEachSheet(runs: number, check: (input: string) => void) {
  for (let seed = 1; seed <= runs; seed++) {
    const input = sheet(rng(seed))
    try {
      check(input)
    } catch (err) {
      throw new Error(
        `seed ${seed} failed: ${(err as Error).message}\ninput: ${JSON.stringify(input.slice(0, 200))}`,
      )
    }
  }
}

describe('the pipeline survives anything', () => {
  it('never throws, whatever it is given', () => {
    forEachSheet(400, (input) => {
      pipeline(input)
    })
  })

  it('is deterministic — the same sheet twice gives the same chords', () => {
    // Any Map iteration or Set ordering leaking into output shows up here.
    forEachSheet(200, (input) => {
      const a = pipeline(input)
      const b = pipeline(input)
      expect(a.occurrences.map((o) => o.symbol)).toEqual(b.occurrences.map((o) => o.symbol))
      expect(a.analysed.map((c) => c.romanNumeral)).toEqual(b.analysed.map((c) => c.romanNumeral))
    })
    // 400 pipelines. Under 2 s alone; four times that when the box is busy
    // with the pre-commit hook's build and the other session's work, which
    // is what tripped the 5 s default three times in one week.
  }, 30_000)

  it('never invents a chord that was not in the text', () => {
    // The strongest thing that can be said about a parser on noise: whatever
    // it emits, it read somewhere. A count above the token count means a
    // splitting bug is manufacturing symbols.
    forEachSheet(300, (input) => {
      const tokens = input.split(/\s+/).filter(Boolean).length
      expect(pipeline(input).occurrences.length).toBeLessThanOrEqual(tokens)
    })
  })

  it('emits no blank or whitespace-only chord symbols', () => {
    forEachSheet(300, (input) => {
      for (const o of pipeline(input).occurrences) {
        expect(o.symbol).not.toBe('')
        expect(o.symbol.trim()).toBe(o.symbol)
        expect(o.symbol).not.toMatch(/[\n\r]/)
      }
    })
  })

  it('analyses every chord it emits — no holes', () => {
    forEachSheet(200, (input) => {
      const { occurrences, analysed } = pipeline(input)
      expect(analysed).toHaveLength(occurrences.length)
      for (const c of analysed) {
        expect(c.romanNumeral).toBeTruthy()
        expect(c.function).toBeTruthy()
        expect(Number.isFinite(c.tension)).toBe(true)
        expect(c.tension).toBeGreaterThanOrEqual(0)
        expect(c.tension).toBeLessThanOrEqual(1)
      }
    })
  })

  it('always names a key, even for a sheet with no music in it', () => {
    // A musicless sheet still has to produce something drawable. detectKey
    // answers C Ionian at zero confidence rather than null, so the UI never
    // has to render "no key" as a special case.
    forEachSheet(200, (input) => {
      const detection = detectKey(flattenChords(parseSong(input)))
      expect(detection.winner.tonic).toBeTruthy()
      expect(detection.winner.mode).toBeTruthy()
      expect(detection.confidence).toBeGreaterThanOrEqual(0)
      expect(detection.confidence).toBeLessThanOrEqual(1)
    })
  })
})

/*
  These assert that the pipeline *finishes* on shapes it was never designed
  for. They deliberately do not assert how fast.

  They used to. The budgets passed alone and failed the moment the pre-commit
  hook ran them straight after a build — 6.7s against a 4s ceiling — because a
  wall-clock assertion in a parallel runner measures the machine as much as the
  code. That is a flaky test, and a flaky test in a commit gate is worse than
  no test: it teaches you to pass --no-verify.

  Performance has an owner already: bench/capabilities.ts runs alone, gates on
  thresholds and exits non-zero. Timing assertions belong there. What belongs
  here is termination — an accidental O(n²) still shows up, as a suite that
  hangs rather than a number that drifts.
*/
/*
  A generous explicit timeout, because these exist to prove termination and
  vitest's 5s default is a speed assertion wearing a different hat — the exact
  flakiness that was removed from this file once already. An accidental O(n²)
  still fails here; it just has to be badly quadratic rather than unlucky.
*/
const PATHOLOGICAL_TIMEOUT = 30_000

describe('pathological shapes', () => {
  const budget = (_label: string, input: string, _ms: number) => {
    expect(() => pipeline(input)).not.toThrow()
  }

  it('handles a very long single line', () => {
    budget('long line', 'Am F C G '.repeat(4000), 4000)
  }, PATHOLOGICAL_TIMEOUT)

  it('handles a very tall sheet', () => {
    budget('tall sheet', 'Am\n'.repeat(20_000), 4000)
  }, PATHOLOGICAL_TIMEOUT)

  it('handles no newlines at all', () => {
    budget('no newlines', 'AmFCG'.repeat(5000), 4000)
  }, PATHOLOGICAL_TIMEOUT)

  it('handles one enormous token', () => {
    budget('one token', 'A'.repeat(200_000), 4000)
  }, PATHOLOGICAL_TIMEOUT)

  it('handles a sheet that is only section headers', () => {
    budget('headers only', '[Verse]\n'.repeat(5000), 4000)
  }, PATHOLOGICAL_TIMEOUT)

  it('handles deeply nested repeat markers', () => {
    budget('repeats', '|: Am :|'.repeat(5000), 4000)
  }, PATHOLOGICAL_TIMEOUT)

  it('handles every code point below 0x2000', () => {
    let s = ''
    for (let i = 1; i < 0x2000; i++) s += String.fromCharCode(i)
    expect(() => pipeline(s)).not.toThrow()
  }, PATHOLOGICAL_TIMEOUT)
})
