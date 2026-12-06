/**
 * Sweep the scorer's weights against the annotated corpus.
 *
 * Key detection sat at 76% and every proposal for improving it was an
 * argument. This turns the argument into a number: change one weight, re-score
 * 150 songs, print the delta. Nothing here is clever — it is a loop — and that
 * is the point, because the alternative was editing constants by hand and
 * trusting a memory of what the last run said.
 *
 *   npx tsx bench/sweep.ts
 */

import { loadTuning, loadHeldOut } from './split'
import type { BenchSong } from './adapters/rs200'
import { TUNING, detectKeys } from '../src/lib/key'
import { flattenChords, parseSong } from '../src/lib/parser'

/*
  Tuning songs only. The held-out third is opened exactly once, at the end,
  after the value is already chosen — otherwise the number it produces is not a
  measurement of anything.
*/
interface Case {
  symbols: string[]
  want: string
}

function casesFrom(songs: BenchSong[]): Case[] {
  const out: Case[] = []
  for (const song of songs) {
    const symbols = song.events
      .map((e) => e.symbol)
      .filter((x): x is string => Boolean(x))
      .slice(0, 80)
    const declared = song.events.find((e) => e.key)?.key
    if (symbols.length < 10 || !declared) continue
    if (flattenChords(parseSong(`[Verse]\n${symbols.join('   ')}`)).length < 10) continue
    out.push({ symbols, want: declared.trim().split(/\s+/)[0] })
  }
  return out
}

const cases = casesFrom(loadTuning())

function scoreOn(set: Case[]): number {
  let agreed = 0
  for (const c of set) {
    const occ = flattenChords(parseSong(`[Verse]\n${c.symbols.join('   ')}`))
    if (detectKeys(occ).home.tonic === c.want) agreed += 1
  }
  return agreed
}

const score = () => scoreOn(cases)

const baseline = { ...TUNING }
const before = score()
console.log(`\nbaseline  ${before}/${cases.length} = ${((before / cases.length) * 100).toFixed(1)}%\n`)

type Knob = keyof typeof TUNING
const SWEEPS: [Knob, number[]][] = [
  ['tonicEvidence', [1.0, 1.5, 2.0, 2.5, 3.0, 4.0]],
  ['trustDetector', [0, 0.7, 0.8, 0.9, 0.95, 1.0]],
  ['membership', [1.5, 2.0, 2.5]],
  ['qualityMatch', [0.6, 0.9, 1.2]],
  ['fifthInScale', [0.3, 0.5, 0.8]],
]

for (const [knob, values] of SWEEPS) {
  console.log(`${knob}  (baseline ${baseline[knob]})`)
  for (const v of values) {
    Object.assign(TUNING, baseline)

/*
  The held-out check. Run once, with the value already decided — its job is to
  say whether the gain was real or was a property of the songs it was tuned on.
*/
const CHOSEN = Number(process.argv[2] ?? NaN)
if (!Number.isNaN(CHOSEN)) {
  const held = casesFrom(loadHeldOut())
  Object.assign(TUNING, baseline)
  const heldBefore = scoreOn(held)
  TUNING.trustDetector = CHOSEN
  const heldAfter = scoreOn(held)
  Object.assign(TUNING, baseline)
  console.log(`held-out, trustDetector = ${CHOSEN}`)
  console.log(`  before  ${heldBefore}/${held.length} = ${((heldBefore / held.length) * 100).toFixed(1)}%`)
  console.log(`  after   ${heldAfter}/${held.length} = ${((heldAfter / held.length) * 100).toFixed(1)}%`)
  console.log(`  delta   ${heldAfter - heldBefore > 0 ? '+' : ''}${heldAfter - heldBefore}`)
}
    TUNING[knob] = v
    const n = score()
    const delta = n - before
    const bar = '█'.repeat(Math.max(0, Math.round((n / cases.length) * 40)))
    console.log(
      `  ${String(v).padStart(5)}  ${String(n).padStart(3)}/${cases.length}  ` +
        `${delta > 0 ? '+' : ''}${delta}`.padStart(4) +
        `  ${bar}`,
    )
  }
  console.log()
}

Object.assign(TUNING, baseline)
