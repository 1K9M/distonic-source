/**
 * The dumbest baselines, so a clever detector has something to beat.
 *
 * A scorer that improves when you weight the first chord more heavily might be
 * learning harmony, or it might be rediscovering that pop songs start on the
 * tonic. These are the numbers that tell those apart.
 */
import { loadTuning, loadHeldOut } from './split'
import type { BenchSong } from './adapters/rs200'
import { flattenChords, parseSong } from '../src/lib/parser'
import { Note } from 'tonal'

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

const root = (s: string) => Note.pitchClass(Note.get(s.replace(/[^A-G#b].*$/, '')).name || s) || s

for (const [label, set] of [['tuning', cases(loadTuning())], ['held-out', cases(loadHeldOut())]] as const) {
  const first = set.filter((c) => root(c.symbols[0]) === c.want).length
  const last = set.filter((c) => root(c.symbols[c.symbols.length - 1]) === c.want).length
  const common = set.filter((c) => {
    const tally = new Map<string, number>()
    for (const s of c.symbols) tally.set(root(s), (tally.get(root(s)) ?? 0) + 1)
    return [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] === c.want
  }).length
  const n = set.length
  const pc = (x: number) => `${x}/${n} = ${((x / n) * 100).toFixed(1)}%`
  console.log(`\n${label} (${n} songs)`)
  console.log(`  first chord is the key   ${pc(first)}`)
  console.log(`  last chord is the key    ${pc(last)}`)
  console.log(`  most common root is key  ${pc(common)}`)
}
