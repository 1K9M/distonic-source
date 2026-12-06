import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { renderNumeral } from './numeral'
import { rsSections, sectionsByMeasure } from './form'

/**
 * RS200 -> the shared benchmark shape.
 *
 * The expanded files are `[Key] numeral | numeral | | ...`, one measure per
 * `|`-delimited cell, an empty cell meaning the previous chord is held. A new
 * `[Key]` mid-file is a modulation — 31 of the 200 songs have one.
 *
 * Both analysts are loaded separately and never merged. Merging them would
 * destroy the only thing this corpus has that the others do not: a measurable
 * ceiling.
 */

export interface BenchEvent {
  /** Chord symbol fed to the analyser. Null where the numeral had no chord. */
  symbol: string | null
  /** Roman numeral as annotated, for scoring. */
  numeral: string
  /** Key in force at this point, as annotated. */
  key: string
  /** Measure index, 0-based. */
  measure: number
  /** Seconds, where timing is available. */
  start: number | null
  duration: number | null
  /**
   * The annotators' section this event falls in (phase 86), when the song's
   * form is known; indexes `BenchSong.sectionNames`.
   */
  section?: number
}

export interface BenchSong {
  id: string
  corpus: 'rs200' | 'billboard'
  analyst: string
  title: string
  events: BenchEvent[]
  gaps: string[]
  /** True when durations came from real timing rather than uniform fallback. */
  timed: boolean
  /** Billboard only: RS200 names its files by title alone. */
  artist?: string
  /**
   * Section names by index, present only when the annotated form is known and
   * has more than one section with chords. Scoring does not use them unless a
   * rule asks: see `bench/keybench.ts`.
   */
  sectionNames?: string[]
}

const ROOT = join(import.meta.dirname, '..', 'corpora', 'rs200-json', 'source', 'data')
const EXP = join(ROOT, 'rs200_harmony_exp')
const TIM = join(ROOT, 'timing_data')

/** measure index -> onset seconds */
function loadTiming(id: string): number[] | null {
  const f = join(TIM, `${id}.tim`)
  if (!existsSync(f)) return null
  const onsets: number[] = []
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const [t, m] = line.trim().split(/\s+/)
    if (t === undefined || m === undefined) continue
    const time = Number(t)
    const measure = Number(m)
    if (Number.isFinite(time) && Number.isFinite(measure)) onsets[measure] = time
  }
  return onsets.length ? onsets : null
}

export function loadRS200(): BenchSong[] {
  if (!existsSync(EXP)) return []
  const out: BenchSong[] = []

  for (const file of readdirSync(EXP).filter((f) => f.endsWith('.txt'))) {
    const m = /^(.*)_(dt|tdc)\.txt$/.exec(file)
    if (!m) continue
    const [, id, analyst] = m
    const text = readFileSync(join(EXP, file), 'utf8')
    const onsets = loadTiming(id)

    const events: BenchEvent[] = []
    const gaps: string[] = []
    let key = 'C'
    let previous: { symbol: string | null; numeral: string } | null = null
    let measure = 0

    // Cells are separated by `|`; a leading [Key] applies from that point on.
    for (const rawCell of text.split('|')) {
      // Brackets carry two different things: a key change ([Bb]) and a metre
      // change ([4/4]). Only key markers were stripped, so `[4/4]` survived
      // into the token stream and its slash made the applied-chord parser read
      // "4]" as a tonicised target — 478 times.
      let cell = rawCell
      const keyMark = cell.match(/\[([A-G][b#]*)\]/)
      if (keyMark) key = keyMark[1]
      cell = cell.replace(/\[[^\]]*\]/g, '')
      const token = cell.trim().split(/\s+/).filter(Boolean)[0]

      let entry: { symbol: string | null; numeral: string } | null = previous
      if (token) {
        const r = renderNumeral(key, token)
        if (r.gap) gaps.push(r.gap)
        entry = { symbol: r.symbol, numeral: token }
        previous = entry
      }
      if (!entry) {
        measure++
        continue
      }

      const start = onsets?.[measure] ?? null
      const next = onsets?.[measure + 1] ?? null
      events.push({
        symbol: entry.symbol,
        numeral: entry.numeral,
        key,
        measure,
        start,
        duration: start !== null && next !== null ? next - start : null,
      })
      measure++
    }

    if (events.length) {
      // The form, as phase 82 read it: a song whose bars do not reconcile, or
      // whose chords all fall in one section, carries none.
      const form = rsSections(id, analyst)
      let sectionNames: string[] | undefined
      if (form) {
        const idx = sectionsByMeasure(events.map((e) => e.measure), form.bars)
        if (new Set(idx.filter((_, i) => events[i].symbol !== null)).size > 1) {
          events.forEach((e, i) => (e.section = idx[i]))
          sectionNames = form.names
        }
      }
      out.push({
        id,
        corpus: 'rs200',
        analyst,
        title: id.replace(/_/g, ' '),
        events,
        gaps,
        timed: events.some((e) => e.duration !== null),
        ...(sectionNames ? { sectionNames } : {}),
      })
    }
  }
  return out
}
