/**
 * BENCH — song-level key accuracy, tuning and held-out separately, with the
 * wrong answers sorted into classes (phase 86, Block 2).
 *
 * Accuracy is the share of songs whose engine home tonic equals the first
 * annotated key's tonic, over songs with at least four chords — the number
 * phase 80 reported (81.3% tuning, 84.7% held-out). The error classes are
 * the shapes the books and phase 80 §4 named:
 *
 *   lydian-a-fourth-up  engine home a fourth above the annotator's, in Lydian
 *   fourth-as-home      any other home a fourth above (the annotator's IV)
 *   fifth-as-home       home a fifth above (the annotator's V)
 *   relative-minor      home a minor third away either way (relative pair)
 *   other               anything else
 *
 * These partition the wrong songs. `first-chord` is counted across them: the
 * wrong home equals the first chord's root (phase 80: 186 of 227).
 *
 * Tuning code calls `measure(loadTuning())` and nothing else; the held-out
 * split is opened by the CLI, once per block, for the gate.
 *
 *   npx tsx bench/keybench.ts [--label NAME] [--out FILE] [--rows FILE] [--tuning-only]
 */
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { Chord, Note } from 'tonal'
import { detectKeys } from '../src/lib/key'
import type { ChordOccurrence } from '../src/lib/parser'
import type { BenchSong } from './adapters/rs200'
import { loadForReporting, loadTuning } from './split'

/**
 * Corpus events -> analyser input. One scoring section, as the benchmark has
 * always run (so every earlier number stays comparable), with real durations;
 * the annotators' form rides along as `sectionName` and `formSection`, which
 * scoring ignores unless a rule asks for it.
 */
export function benchOccurrences(song: BenchSong): ChordOccurrence[] {
  const events = song.events.filter((e) => e.symbol !== null)
  const sorted = events.map((e) => e.duration ?? 1).sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] || 1
  const form = song.sectionNames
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
    sectionName: form ? (form[e.section ?? 0] ?? 'section') : 'Song',
    ...(form ? { formSection: e.section ?? 0 } : {}),
    durationHint: Math.max(0.4, Math.min(2.5, (e.duration ?? median) / median)),
  }))
}

export const CLASSES = ['lydian-a-fourth-up', 'fourth-as-home', 'fifth-as-home', 'relative-minor', 'other'] as const
export type ErrorClass = (typeof CLASSES)[number]

export interface SongResult {
  id: string
  analyst: string
  corpus: string
  annotated: number
  home: string
  correct: boolean
  cls: ErrorClass | null
  firstChord: boolean
}

export function scoreSong(song: BenchSong): SongResult | null {
  const occ = benchOccurrences(song)
  if (occ.length < 4) return null
  const annotated = Note.chroma(song.events.find((e) => e.symbol !== null)!.key)
  if (annotated === undefined) return null
  const keys = detectKeys(occ)
  const home = Note.chroma(keys.home.tonic)!
  const correct = home === annotated
  let cls: ErrorClass | null = null
  let firstChord = false
  if (!correct) {
    const up = (((home - annotated) % 12) + 12) % 12
    cls =
      up === 5 && keys.home.mode === 'lydian'
        ? 'lydian-a-fourth-up'
        : up === 5
          ? 'fourth-as-home'
          : up === 7
            ? 'fifth-as-home'
            : up === 9 || up === 3
              ? 'relative-minor'
              : 'other'
    const first = Chord.get(occ[0].symbol).tonic
    firstChord = first ? Note.chroma(first) === home : false
  }
  return {
    id: song.id,
    analyst: song.analyst,
    corpus: song.corpus,
    annotated,
    home: `${keys.home.tonic} ${keys.home.mode}`,
    correct,
    cls,
    firstChord,
  }
}

export interface Summary {
  n: number
  correct: number
  accuracy: number
  classes: Record<ErrorClass, number>
  firstChord: number
}

export function summarise(rows: SongResult[]): Summary {
  const classes = Object.fromEntries(CLASSES.map((c) => [c, 0])) as Record<ErrorClass, number>
  for (const r of rows) if (r.cls) classes[r.cls]++
  const correct = rows.filter((r) => r.correct).length
  return {
    n: rows.length,
    correct,
    accuracy: Math.round((1000 * correct) / rows.length) / 10,
    classes,
    firstChord: rows.filter((r) => r.firstChord).length,
  }
}

export function measure(songs: BenchSong[]): { rows: SongResult[]; summary: Summary } {
  const rows = songs.map(scoreSong).filter((r): r is SongResult => r !== null)
  return { rows, summary: summarise(rows) }
}

/** Tuning songs only — the one door a search may use. */
export function tuningAccuracy(songs: BenchSong[] = loadTuning()): number {
  return measure(songs).summary.correct
}

export function formatSummary(label: string, s: Summary): string {
  const c = CLASSES.map((k) => `${k} ${s.classes[k]}`).join(', ')
  return `${label.padEnd(9)} ${s.correct}/${s.n} = ${s.accuracy.toFixed(1)}%   ${c}; first-chord ${s.firstChord}`
}

function main() {
  const arg = (name: string) => {
    const i = process.argv.indexOf(name)
    return i > 0 ? process.argv[i + 1] : undefined
  }
  const tuningOnly = process.argv.includes('--tuning-only')
  const sha = execSync('git rev-parse --short HEAD').toString().trim()
  let tuning: ReturnType<typeof measure>
  let heldOut: ReturnType<typeof measure> | null = null
  if (tuningOnly) tuning = measure(loadTuning())
  else {
    const split = loadForReporting()
    tuning = measure(split.tuning)
    heldOut = measure(split.heldOut)
  }
  console.log(formatSummary('tuning', tuning.summary))
  if (heldOut) console.log(formatSummary('held-out', heldOut.summary))
  const out = arg('--out')
  if (out)
    writeFileSync(
      out,
      JSON.stringify({ label: arg('--label') ?? null, engine: sha, tuning: tuning.summary, heldOut: heldOut?.summary ?? null }, null, 1) + '\n',
    )
  const rowsOut = arg('--rows')
  if (rowsOut)
    writeFileSync(rowsOut, [...tuning.rows, ...(heldOut?.rows ?? [])].map((r) => JSON.stringify(r)).join('\n') + '\n')
}

if (import.meta.filename === process.argv[1]) main()
