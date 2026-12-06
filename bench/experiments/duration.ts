/**
 * Task 9 — duration weighting.
 *
 * R0 framed this as "unweighted as it is today, and duration-weighted". That
 * framing is out of date: duration weighting already ships. `key.ts` multiplies
 * every chord's weight by `durationHint`, added in R4.
 *
 * But the shipped weighting is a PROXY. A pasted chord sheet has no durations,
 * so the parser infers them from column spacing — a chord with eight blank
 * columns after it is assumed to hold twice as long as one with four. Both
 * corpora carry real durations, which makes the interesting experiment three-way
 * rather than two:
 *
 *   uniform     every chord counts the same (the pre-R4 behaviour)
 *   true        the corpus's actual durations
 *
 * The gap between them is the value of weighting at all. It also puts an upper
 * bound on what the column-spacing proxy can be worth, since the proxy is an
 * estimate of exactly this quantity.
 *
 * Tuning set only. Reports, changes nothing.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { scoreSong, type SongScore } from '../baseline'
import { loadTuning } from '../split'

const REPORTS = join(import.meta.dirname, '..', 'reports')
mkdirSync(REPORTS, { recursive: true })

const songs = loadTuning().filter((s) => s.events.some((e) => e.duration !== null))

function run(weighted: boolean) {
  const scores = songs
    .map((s) => scoreSong(s, weighted))
    .filter((s): s is SongScore => s !== null)
  const pooled = (f: (s: SongScore) => number) =>
    scores.reduce((a, s) => a + f(s) * s.chords, 0) / scores.reduce((a, s) => a + s.chords, 0)
  const correct = scores.filter((s) => s.errorClass === 'correct').length
  return {
    n: scores.length,
    key: pooled((s) => s.keyWeighted),
    mirex: scores.reduce((a, s) => a + s.mirex, 0) / scores.length,
    exact: correct / scores.length,
    scores,
  }
}

const uniform = run(false)
const trueDur = run(true)

const flipped = trueDur.scores.filter((t, i) => {
  const u = uniform.scores[i]
  return u && u.id === t.id && u.errorClass !== 'correct' && t.errorClass === 'correct'
})
const broke = trueDur.scores.filter((t, i) => {
  const u = uniform.scores[i]
  return u && u.id === t.id && u.errorClass === 'correct' && t.errorClass !== 'correct'
})

console.log(`duration weighting — tuning set, ${songs.length} songs with real timing\n`)
console.log('  condition            key    exact-key   MIREX')
console.log(`  uniform            ${(uniform.key * 100).toFixed(1).padStart(5)}%   ${(uniform.exact * 100).toFixed(1).padStart(5)}%   ${uniform.mirex.toFixed(3)}`)
console.log(`  true durations     ${(trueDur.key * 100).toFixed(1).padStart(5)}%   ${(trueDur.exact * 100).toFixed(1).padStart(5)}%   ${trueDur.mirex.toFixed(3)}`)
console.log(`\n  songs fixed by weighting:  ${flipped.length}`)
console.log(`  songs broken by weighting: ${broke.length}`)

writeFileSync(
  join(REPORTS, 'exp-duration-weighting.md'),
  `# Experiment — duration weighting

Tuning set only, ${songs.length} songs carrying real timing. **Nothing was changed;
the analyser's default behaviour is untouched.**

## The framing had to be corrected first

R0 asked for "unweighted as it is today, and duration-weighted". Duration
weighting already ships — \`key.ts\` multiplies every chord's weight by
\`durationHint\`, added in R4 — so "today" is the weighted condition, not the
unweighted one.

What ships is a **proxy**, though. A pasted chord sheet has no durations, so the
parser infers them from column spacing. Both corpora carry real durations, which
makes the useful comparison:

| condition | key | exact key | MIREX |
|---|---|---|---|
| uniform (pre-R4 behaviour) | ${(uniform.key * 100).toFixed(1)}% | ${(uniform.exact * 100).toFixed(1)}% | ${uniform.mirex.toFixed(3)} |
| true corpus durations | ${(trueDur.key * 100).toFixed(1)}% | ${(trueDur.exact * 100).toFixed(1)}% | ${trueDur.mirex.toFixed(3)} |

**Difference: ${((trueDur.key - uniform.key) * 100).toFixed(1)} points** of time-weighted key agreement.

- Songs weighting fixes: **${flipped.length}**
- Songs weighting breaks: **${broke.length}**

## Reading it

This is an upper bound on what the shipped column-spacing proxy can be worth,
because the proxy is an estimate of exactly this quantity and cannot beat
knowing it. If the difference here is small, the proxy is not where the
remaining error lives — and the baseline already says where it does live: 22.1%
of songs are the right collection with the wrong rotation, against 3.4% that get
the pitch material wrong at all.

Not shipped on the strength of this. Per R0, the number is reported and stops
here.
`,
)
console.log('\nwrote reports/exp-duration-weighting.md')
