/** One clean before/after on both partitions. Run after a value is chosen. */
import { loadTuning, loadHeldOut } from './split'
import type { BenchSong } from './adapters/rs200'
import { TUNING, detectKeys } from '../src/lib/key'
import { flattenChords, parseSong } from '../src/lib/parser'

function cases(songs: BenchSong[]) {
  const out: { symbols: string[]; want: string }[] = []
  for (const song of songs) {
    const symbols = song.events.map((e) => e.symbol).filter((x): x is string => Boolean(x)).slice(0, 80)
    const declared = song.events.find((e) => e.key)?.key
    if (symbols.length < 10 || !declared) continue
    if (flattenChords(parseSong(`[Verse]\n${symbols.join('   ')}`)).length < 10) continue
    out.push({ symbols, want: declared.trim().split(/\s+/)[0] })
  }
  return out
}
const score = (set: ReturnType<typeof cases>) =>
  set.filter((c) => detectKeys(flattenChords(parseSong(`[Verse]\n${c.symbols.join('   ')}`))).home.tonic === c.want).length

const sets = { tuning: cases(loadTuning()), 'held-out': cases(loadHeldOut()) }
// "Off" is trusting the scorer at every confidence, which is what the app did
// before the first-chord prior existed. "On" is the chosen threshold.
const chosen = TUNING.trustDetector
for (const [name, set] of Object.entries(sets)) {
  TUNING.trustDetector = 0
  const before = score(set)
  TUNING.trustDetector = chosen
  const after = score(set)
  const pc = (x: number) => `${((x / set.length) * 100).toFixed(1)}%`
  console.log(`${name.padEnd(9)} n=${String(set.length).padStart(4)}   off ${pc(before)}   on ${pc(after)}   ${after - before >= 0 ? '+' : ''}${after - before}`)
}
