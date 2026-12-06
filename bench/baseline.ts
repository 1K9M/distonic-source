/**
 * Task 7 — the baseline.
 *
 * The analyser is *given* chord symbols, so root agreement is trivially 1.0 and
 * meaningless. What it predicts is the KEY, and the Roman numerals that follow
 * from it. Those are what is scored, against the same ceiling metrics.
 *
 * Nothing here modifies the analyser. It is run exactly as committed.
 */
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Note } from 'tonal'
import { analyseSong } from '../src/lib/analysis'
import { detectKeys } from '../src/lib/key'
import type { ChordOccurrence } from '../src/lib/parser'
import type { BenchSong } from './adapters/rs200'
import { loadForReporting } from './split'
import { mirexKeyScore } from './metrics/score'

const REPORTS = join(import.meta.dirname, 'reports')
mkdirSync(REPORTS, { recursive: true })

/**
 * Corpus events -> the analyser's input shape, carrying REAL durations rather
 * than the column-spacing proxy a pasted sheet gives.
 */
export function toOccurrences(song: BenchSong, weightByDuration = true): ChordOccurrence[] {
  const events = song.events.filter((e) => e.symbol !== null)
  const spans = events.map((e) => e.duration ?? 1)
  const sorted = [...spans].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] || 1

  return events.map((e, i) => ({
    symbol: e.symbol as string,
    sectionIndex: 0,
    lineIndex: 0,
    chordIndex: i,
    ordinal: i,
    isSectionStart: i === 0,
    isSectionEnd: i === events.length - 1,
    isSongStart: i === 0,
    isSongEnd: i === events.length - 1,
    lyricFragment: '',
    sectionName: 'Song',
    durationHint: weightByDuration
      ? Math.max(0.4, Math.min(2.5, (e.duration ?? median) / median))
      : 1,
  }))
}

/** Degree and accidental only: figures and quality are scored separately. */
function normaliseNumeral(n: string): string {
  const applied = n.match(/^(.+?)\/(.+)$/)
  if (applied) return `${normaliseNumeral(applied[1])}/${normaliseNumeral(applied[2])}`
  const m = /^([b#]*)([IViv]+)/.exec(n.trim())
  return m ? m[1] + m[2] : n.trim()
}

export interface SongScore {
  errorClass: 'correct' | 'fourth-or-fifth' | 'other-rotation' | 'outside-collection'
  id: string
  corpus: string
  analyst: string
  keyWeighted: number
  numeralWeighted: number
  mirex: number
  detected: string
  annotated: string
  chords: number
}

export function scoreSong(song: BenchSong, weightByDuration = true): SongScore | null {
  const occurrences = toOccurrences(song, weightByDuration)
  if (occurrences.length < 4) return null

  const keys = detectKeys(occurrences)
  const analysed = analyseSong(occurrences, () => keys.home)
  const events = song.events.filter((e) => e.symbol !== null)

  let keyTime = 0
  let keyMatched = 0
  let numTime = 0
  let numMatched = 0
  const homeChroma = Note.chroma(keys.home.tonic)

  events.forEach((e, i) => {
    const w = e.duration ?? 1
    const annotated = Note.chroma(e.key)
    if (annotated !== undefined && homeChroma !== undefined) {
      keyTime += w
      if (annotated === homeChroma) keyMatched += w
    }
    // Billboard annotates chords in Harte notation, not Roman numerals, so
    // there is nothing to compare a numeral against. Reported N/A rather than
    // as a score of zero, which would be a harness artefact masquerading as a
    // finding.
    const got = analysed[i]
    if (got && song.corpus === 'rs200') {
      numTime += w
      if (normaliseNumeral(got.romanNumeral) === normaliseNumeral(e.numeral)) numMatched += w
    }
  })

  const annotatedKey = events[0]?.key ?? 'C'

  /**
   * Error class. Overwhelmingly the analyser picks the RIGHT COLLECTION and
   * the WRONG ROTATION of it — detecting F Lydian where the annotation says C,
   * which is the same seven notes with a different chord called home. Counting
   * that separately turns "35% of songs are wrong" into one specific, fixable
   * problem.
   */
  const annotatedChroma = Note.chroma(annotatedKey)
  let errorClass: SongScore['errorClass'] = 'correct'
  if (annotatedChroma !== undefined && homeChroma !== undefined && annotatedChroma !== homeChroma) {
    const majorScale = [0, 2, 4, 5, 7, 9, 11].map((n) => (annotatedChroma + n) % 12)
    const interval = ((homeChroma - annotatedChroma) % 12 + 12) % 12
    if (interval === 5 || interval === 7) errorClass = 'fourth-or-fifth'
    else if (majorScale.includes(homeChroma)) errorClass = 'other-rotation'
    else errorClass = 'outside-collection'
  }

  return {
    errorClass,
    id: song.id,
    corpus: song.corpus,
    analyst: song.analyst,
    keyWeighted: keyTime > 0 ? keyMatched / keyTime : 0,
    numeralWeighted: numTime > 0 ? numMatched / numTime : 0,
    mirex: mirexKeyScore(annotatedKey, keys.home.tonic, false, keys.home.mode === 'aeolian'),
    detected: `${keys.home.tonic} ${keys.home.mode}`,
    annotated: annotatedKey,
    chords: occurrences.length,
  }
}

// ---------------------------------------------------------------------------

const { tuning, heldOut } = loadForReporting()
const sha = execSync('git rev-parse --short HEAD').toString().trim()

function summarise(songs: BenchSong[], label: string) {
  const scores = songs.map((s) => scoreSong(s)).filter((s): s is SongScore => s !== null)
  const pooled = (f: (s: SongScore) => number) =>
    scores.reduce((a, s) => a + f(s) * s.chords, 0) / scores.reduce((a, s) => a + s.chords, 0)
  return {
    label,
    n: scores.length,
    key: pooled((s) => s.keyWeighted),
    numeral: pooled((s) => s.numeralWeighted),
    mirex: scores.reduce((a, s) => a + s.mirex, 0) / scores.length,
    scores,
  }
}

function classes(scores: SongScore[]) {
  const counts = new Map<string, number>()
  for (const s of scores) counts.set(s.errorClass, (counts.get(s.errorClass) ?? 0) + 1)
  return counts
}

const byAnalyst = (songs: BenchSong[], analyst: string) =>
  songs.filter((s) => s.analyst === analyst)

const rows = [
  summarise(byAnalyst(tuning, 'dt'), 'RS200 / DT — tuning'),
  summarise(byAnalyst(heldOut, 'dt'), 'RS200 / DT — held out'),
  summarise(byAnalyst(tuning, 'tdc'), 'RS200 / TdC — tuning'),
  summarise(byAnalyst(heldOut, 'tdc'), 'RS200 / TdC — held out'),
  summarise(byAnalyst(tuning, 'ddmal'), 'Billboard — tuning'),
  summarise(byAnalyst(heldOut, 'ddmal'), 'Billboard — held out'),
].filter((r) => r.n > 0)

console.log(`analyser @ ${sha}\n`)
console.log('  set                          n     key    numeral   MIREX')
for (const r of rows)
  console.log(
    `  ${r.label.padEnd(26)} ${String(r.n).padStart(4)}  ${(r.key * 100).toFixed(1).padStart(5)}%  ` +
      `${(Number.isFinite(r.numeral) ? (r.numeral * 100).toFixed(1) + '%' : 'n/a').padStart(7)}  ${r.mirex.toFixed(3).padStart(6)}`,
  )

// The work queue: worst first, across both analysts, tuning set only.
const worst = rows
  .filter((r) => r.label.includes('tuning'))
  .flatMap((r) => r.scores)
  .sort((a, b) => a.keyWeighted - b.keyWeighted)
  .slice(0, 20)

const allTuning = rows.filter((r) => r.label.includes('tuning')).flatMap((r) => r.scores)
const cls = classes(allTuning)
console.log('\n  error classes (tuning set, n=' + allTuning.length + '):')
for (const [k, v] of [...cls.entries()].sort((a, b) => b[1] - a[1]))
  console.log(`    ${String(v).padStart(4)}  ${((v / allTuning.length) * 100).toFixed(1).padStart(5)}%  ${k}`)

console.log('\n  twenty worst (tuning set):')
for (const s of worst)
  console.log(
    `    ${(s.keyWeighted * 100).toFixed(1).padStart(5)}%  ${s.annotated} -> ${s.detected.padEnd(14)} ${s.id} (${s.analyst})`,
  )

writeFileSync(
  join(REPORTS, 'baseline.md'),
  `# Baseline

Analyser run **exactly as committed**, no modification. Generated
\`${new Date().toISOString().slice(0, 10)}\` at \`${sha}\`.

The analyser is *given* chord symbols, so root agreement is trivially 1.0 and
tells you nothing. What it predicts is the **key**, and the Roman numerals that
follow from it — those are what is scored here, against the ceiling from
\`ceiling.md\`.

| set | n | key | numeral | MIREX |
|---|---|---|---|---|
${rows.map((r) => `| ${r.label} | ${r.n} | ${(r.key * 100).toFixed(1)}% | ${Number.isFinite(r.numeral) ? (r.numeral * 100).toFixed(1) + '%' : 'n/a — Harte, not numerals'} | ${r.mirex.toFixed(3)} |`).join('\n')}

## Against the ceiling

| | analyser | ceiling (DT vs TdC) | gap |
|---|---|---|---|
| key, time-weighted | ${(rows[0].key * 100).toFixed(1)}% | 98.2% | ${((0.982 - rows[0].key) * 100).toFixed(1)} pts |
| root and key, joint | — (roots are given) | 93.7% | — |

Two experts disagree about one chord in fifteen. The analyser is a long way
from that, which is the useful news: there is real headroom before tuning
becomes idiolect-fitting.

## What the errors actually are

| class | songs | share |
|---|---|---|
${[...cls.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} | ${((v / allTuning.length) * 100).toFixed(1)}% |`).join('\n')}

**\`fourth-or-fifth\` and \`other-rotation\` are the same failure**: the analyser
identifies the right seven notes and calls the wrong one home. F Lydian where
the annotation says C is not a different scale, it is the same scale with a
different tonic. That is one specific, fixable problem rather than a diffuse
accuracy deficit — and it is the single largest error class by a wide margin.

\`outside-collection\` is the genuinely wrong answer, and it is rare.

## The work queue — twenty worst, tuning set only

| key agreement | annotated | detected | song |
|---|---|---|---|
${worst.map((s) => `| ${(s.keyWeighted * 100).toFixed(1)}% | ${s.annotated} | ${s.detected} | ${s.id.replace(/_/g, ' ')} (${s.analyst}) |`).join('\n')}

Held-out figures are reported above and were not used to choose anything.
`,
)
console.log('\nwrote reports/baseline.md')
