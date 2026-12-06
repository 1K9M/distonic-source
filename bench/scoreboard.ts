/**
 * The scoreboard: every accuracy number the phase-94 loop works against, from
 * one command, as one JSON file (phase 94, workstream 1, step 1).
 *
 *   make scoreboard                  # working set -> bench/reports/scoreboard.json
 *   make scoreboard-gate BASE=f.json # compare the working set now against a saved one; exit 1 on failure
 *   make scoreboard-heldout          # weekly report only: the held-out sets, printed, never committed
 *
 * It does not score anything itself; it calls the scorers that already exist:
 *
 *   key        bench/keybench.ts   RS200 + McGill Billboard, song-level home tonic (bench/split.ts, 30% held out)
 *   billboard  eval/score.ts       Billboard tonic + song-level modulation precision/recall (ids ending 8/9 held out)
 *   books      bench/books/score.ts  published analyses and video breakdowns (bench/books/split.ts, 20% of songs held out)
 *   cadence    not measured: no corpus here labels cadences (eval/run.ts says why); reported as null, never guessed
 *
 * The working path (`working()`) opens only the tuning doors. The held-out
 * doors are opened in `heldOut()`, which only the `--held-out` flag reaches;
 * bench/books/scoreboard.test.ts holds that line.
 *
 * Gate (the nightly experiment rule): pass when a primary metric rises and no
 * metric falls by more than 0.5 points. Below 50 items one song is worth more
 * than 0.5 points, so there the rule is "no fewer hits".
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { evaluate, loadCorpus, tally, type Tally } from '../eval/score'
import { calibration, scoreAll } from './books/score'
import { loadBookHeldOut, loadBookWorking } from './books/split'
import { loadFixtures } from './books/validate'
import { measure, type Summary } from './keybench'
import { loadForReporting, loadTuning } from './split'

export interface Share {
  hit: number
  total: number
  pct: number | null
}

export interface Board {
  key: { n: number; accuracy: Share; classes: Summary['classes']; firstChord: number } | { skipped: string }
  billboard: Tally | { skipped: string }
  books: {
    published: { scored: number; pending: number; songKey: Share; sectionKey: Share; numeral: Share; relationship: Share; chordScale: Share }
    video: { scored: number; pending: number; songKey: Share; sectionKey: Share; numeral: Share; relationship: Share; chordScale: Share }
  }
  cadence: null
}

export interface Scoreboard {
  generated: string
  engine: string
  set: 'working' | 'held-out'
  board: Board
}

const share = (hit: number, total: number): Share => ({ hit, total, pct: total === 0 ? null : Math.round((hit / total) * 1000) / 10 })

function keyPart(songs: Parameters<typeof measure>[0]): Board['key'] {
  if (songs.length === 0) return { skipped: 'RS200/Billboard corpora not fetched (./bench/fetch.sh)' }
  const s = measure(songs).summary
  return { n: s.n, accuracy: share(s.correct, s.n), classes: s.classes, firstChord: s.firstChord }
}

function billboardPart(heldOut: boolean): Board['billboard'] {
  try {
    return tally(evaluate(loadCorpus()).filter((r) => r.heldOut === heldOut))
  } catch (e) {
    return { skipped: (e as Error).message }
  }
}

function booksPart(fixtures: ReturnType<typeof loadFixtures>): Board['books'] {
  const c = calibration(scoreAll(fixtures))
  const pick = (x: { scored: number; pending: number; dims: Record<string, { hit: number; total: number }> }) => ({
    scored: x.scored,
    pending: x.pending,
    songKey: share(x.dims.songKey.hit, x.dims.songKey.total),
    sectionKey: share(x.dims.sectionKey.hit, x.dims.sectionKey.total),
    numeral: share(x.dims.numeral.hit, x.dims.numeral.total),
    relationship: share(x.dims.relationship.hit, x.dims.relationship.total),
    chordScale: share(x.dims.chordScale.hit, x.dims.chordScale.total),
  })
  return { published: pick(c), video: pick(c.video) }
}

function safeTuning() {
  try {
    return loadTuning()
  } catch {
    return []
  }
}

/** The numbers experiments may see. Opens no held-out door. */
export function working(): Board {
  return { key: keyPart(safeTuning()), billboard: billboardPart(false), books: booksPart(loadBookWorking()), cadence: null }
}

/** Weekly report only. */
export function heldOut(): Board {
  let songs: Parameters<typeof measure>[0] = []
  try {
    songs = loadForReporting().heldOut
  } catch {
    // corpora absent
  }
  return { key: keyPart(songs), billboard: billboardPart(true), books: booksPart(loadBookHeldOut()), cadence: null }
}

/** Every Share in a board, by dotted name. */
export function flatten(b: Board): Record<string, Share> {
  const out: Record<string, Share> = {}
  const walk = (v: unknown, path: string) => {
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>
      if ('hit' in o && 'total' in o && 'pct' in o) out[path] = o as unknown as Share
      else for (const [k, x] of Object.entries(o)) walk(x, path ? `${path}.${k}` : k)
    }
  }
  walk(b, '')
  return out
}

export const PRIMARY = ['key.accuracy', 'billboard.modulationPrecision'] as const

export interface GateResult {
  pass: boolean
  rose: string[]
  fell: { metric: string; from: number | null; to: number | null }[]
  lines: string[]
}

export function gate(base: Board, now: Board): GateResult {
  const a = flatten(base)
  const z = flatten(now)
  const lines: string[] = []
  const fell: GateResult['fell'] = []
  const rose: string[] = []
  for (const name of Object.keys({ ...a, ...z }).sort()) {
    const x = a[name]
    const y = z[name]
    if (!x || !y || x.pct === null || y.pct === null) continue
    const d = Math.round((y.pct - x.pct) * 10) / 10
    const small = Math.max(x.total, y.total) < 50
    const worse = small ? y.hit < x.hit : d < -0.5
    if (worse) fell.push({ metric: name, from: x.pct, to: y.pct })
    if ((PRIMARY as readonly string[]).includes(name) && d > 0) rose.push(name)
    if (d !== 0 || x.hit !== y.hit) lines.push(`${worse ? '✗' : ' '} ${name.padEnd(36)} ${x.pct.toFixed(1).padStart(5)} -> ${y.pct.toFixed(1).padStart(5)}  (${d > 0 ? '+' : ''}${d.toFixed(1)}; ${x.hit}/${x.total} -> ${y.hit}/${y.total})`)
  }
  return { pass: rose.length > 0 && fell.length === 0, rose, fell, lines }
}

function sha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'unknown'
  }
}

function render(s: Scoreboard): string {
  const rows = Object.entries(flatten(s.board)).map(([k, v]) => `  ${k.padEnd(36)} ${v.pct === null ? '  n/a' : v.pct.toFixed(1).padStart(5) + '%'}  (${v.hit}/${v.total})`)
  return [`scoreboard — ${s.set} set, engine ${s.engine}`, ...rows, '  cadence                                not measured (no corpus labels cadences)'].join('\n')
}

function main() {
  const arg = (k: string) => {
    const i = process.argv.indexOf(k)
    return i >= 0 ? process.argv[i + 1] : undefined
  }
  const held = process.argv.includes('--held-out')
  const board = held ? heldOut() : working()
  const s: Scoreboard = { generated: new Date().toISOString().slice(0, 10), engine: sha(), set: held ? 'held-out' : 'working', board }
  console.log(render(s))
  const out = arg('--out')
  if (out) {
    if (held && resolve(out).startsWith(join(import.meta.dirname, 'reports'))) throw new Error('held-out numbers are not committed: write them outside bench/reports/')
    writeFileSync(out, JSON.stringify(s, null, 1) + '\n')
  }
  const base = arg('--gate')
  if (base) {
    if (held) throw new Error('--gate runs on the working set only')
    if (!existsSync(base)) throw new Error(`no baseline at ${base}`)
    const b = (JSON.parse(readFileSync(base, 'utf8')) as Scoreboard).board
    const r = gate(b, board)
    console.log(`\ngate against ${base}:`)
    for (const l of r.lines) console.log(l)
    console.log(r.pass ? `PASS — rose: ${r.rose.join(', ')}` : `FAIL — ${r.rose.length === 0 ? 'no primary metric rose' : ''}${r.fell.length ? ` fell: ${r.fell.map((f) => f.metric).join(', ')}` : ''}`)
    if (!r.pass) process.exitCode = 1
  }
}

if (import.meta.filename === process.argv[1]) main()
