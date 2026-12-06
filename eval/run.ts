/**
 * Evaluation harness. `make eval`.
 *
 * Developer tooling, deliberately outside the unit-test suite because it is
 * slow and because a metric is not a pass/fail assertion.
 *
 * WHAT THIS CORPUS CAN AND CANNOT MEASURE
 *
 * McGill Billboard annotates chords, structure, timing and **tonic**. It does
 * not annotate mode, cadences or pivot chords. So:
 *
 *   measurable   tonic accuracy (n=890), modulation detection (n=83 songs
 *                that declare more than one tonic), tonic confusion matrix
 *   NOT measurable  mode accuracy (no mode labels), cadence precision/recall,
 *                pivot precision/recall (no labels of either kind exist here)
 *
 * The work order asked for cadence and pivot P/R. Those numbers cannot be
 * produced from this corpus and are not faked; see eval/CORPUS.md for the
 * options. Modulation detection is the closest available proxy for pivots, and
 * it is reported.
 */

import { Note } from 'tonal'
import { evaluate, isHeldOut, loadCorpus, type CorpusSong, type Result } from './score'

export { isHeldOut }

function pct(n: number, d: number) {
  return d === 0 ? '   n/a' : `${((n / d) * 100).toFixed(1).padStart(5)}%`
}

function report(label: string, rows: Result[]) {
  const correct = rows.filter((r) => r.tonicCorrect).length
  const tp = rows.filter((r) => r.expectedModulates && r.gotModulates).length
  const fp = rows.filter((r) => !r.expectedModulates && r.gotModulates).length
  const fn = rows.filter((r) => r.expectedModulates && !r.gotModulates).length

  console.log(`\n── ${label}  (n=${rows.length}) ──`)
  console.log(`  tonic accuracy         ${pct(correct, rows.length)}  (${correct}/${rows.length})`)
  console.log(`  modulation precision   ${pct(tp, tp + fp)}  (${tp}/${tp + fp})`)
  console.log(`  modulation recall      ${pct(tp, tp + fn)}  (${tp}/${tp + fn})`)
}

function confusion(rows: Result[]) {
  const pairs = new Map<string, number>()
  for (const r of rows) {
    if (r.tonicCorrect) continue
    const k = `${r.expectedTonic} -> ${r.gotTonic}`
    pairs.set(k, (pairs.get(k) ?? 0) + 1)
  }
  const top = [...pairs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  console.log('\n── most common tonic confusions ──')
  for (const [pair, n] of top) {
    const [exp, got] = pair.split(' -> ')
    const semis = ((Note.chroma(got)! - Note.chroma(exp)! + 12) % 12)
    const rel = { 0: '', 7: ' (up a fifth)', 5: ' (down a fifth)', 9: ' (relative minor)', 3: ' (relative major)' }[semis] ?? ''
    console.log(`  ${String(n).padStart(4)}  ${pair}${rel}`)
  }
}

// ---------------------------------------------------------------------------

let songs: CorpusSong[]
try {
  songs = loadCorpus()
} catch (e) {
  console.error((e as Error).message)
  process.exit(1)
}
const gaps = new Map<string, number>()
for (const s of songs) for (const g of s.gaps) gaps.set(g, (gaps.get(g) ?? 0) + 1)

console.log(`McGill Billboard — ${songs.length} songs loaded`)
console.log(`  ${songs.filter((s) => s.tonics.length > 1).length} declare more than one tonic`)

const results = evaluate(songs)
report('ALL', results)
report('TUNING SPLIT (ids not ending 8 or 9)', results.filter((r) => !r.heldOut))
report('HELD OUT (ids ending 8 or 9)', results.filter((r) => r.heldOut))
confusion(results)

console.log('\n── coverage gaps (corpus constructs not expressible) ──')
const topGaps = [...gaps.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
if (topGaps.length === 0) console.log('  none')
for (const [g, n] of topGaps) console.log(`  ${String(n).padStart(5)}  ${g}`)

console.log('\nNOT MEASURABLE HERE: mode accuracy, cadence P/R, pivot P/R.')
console.log('This corpus labels tonic only. See eval/CORPUS.md.\n')
