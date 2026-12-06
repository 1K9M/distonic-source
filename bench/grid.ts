/**
 * Small grid search over `TUNING` on the tuning split only (phase 86).
 *
 * The objective is the number of tuning songs whose home is right. Ties are
 * broken toward the point closest to the current constants (fewest and
 * smallest changes), so a flat surface keeps what is committed. The held-out
 * split is never loaded here — `bench/keybench.ts` opens it once, for the
 * block's gate.
 *
 * With --applike, ties on BENCH are broken by the app-like measure (tuning
 * songs scored with their real sections, bench/applike.ts) before distance.
 *
 *   npx tsx bench/grid.ts '{"cadencePlagal":[1.4,1.8],"cadenceBVII":[1.0,1.6]}' [--where 'p.cadencePlagal>=p.cadenceBVII'] [--applike]
 */
import { TUNING } from '../src/lib/key'
import { loadTuning } from './split'
import { measure, formatSummary } from './keybench'
import { applike } from './applike'

type Knob = keyof typeof TUNING
const grid = JSON.parse(process.argv[2]) as Partial<Record<Knob, number[]>>
const whereAt = process.argv.indexOf('--where')
const where = whereAt > 0 ? (new Function('p', `return ${process.argv[whereAt + 1]}`) as (p: Record<string, number>) => boolean) : () => true

const songs = loadTuning()
const base = { ...TUNING }
const knobs = Object.keys(grid) as Knob[]
const points: Record<string, number>[] = [{}]
for (const k of knobs) {
  const next: Record<string, number>[] = []
  for (const p of points) for (const v of grid[k]!) next.push({ ...p, [k]: v })
  points.splice(0, points.length, ...next)
}

const distance = (p: Record<string, number>) =>
  knobs.reduce((d, k) => d + (p[k] === base[k] ? 0 : 1 + Math.abs(p[k] - base[k]) / Math.max(1e-9, Math.abs(base[k]) || 1)), 0)

const useApp = process.argv.includes('--applike')
const results: { p: Record<string, number>; correct: number; app: number; line: string }[] = []
for (const p of points.filter((p) => where({ ...base, ...p }))) {
  Object.assign(TUNING, base, p)
  const m = measure(songs).summary
  const app = useApp ? applike('tuning').ok : 0
  const line = `${JSON.stringify(p)}  ${formatSummary('tuning', m)}${useApp ? `  app-like ${app}` : ''}`
  console.log(line)
  results.push({ p, correct: m.correct, app, line })
}
Object.assign(TUNING, base)
results.sort((a, b) => b.correct - a.correct || b.app - a.app || distance(a.p) - distance(b.p))
console.log(`\nbest: ${results[0].line}`)
console.log(`CHOSEN ${JSON.stringify(results[0].p)}`)
