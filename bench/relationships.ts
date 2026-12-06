/**
 * Every out-of-key chord's reading, song by song — the engine's relationship
 * (borrowed, secondary dominant, …), its source mode and its numeral — over
 * the benchmark corpora (annotated sections, as APP-LIKE scores them) and a
 * gallery export. Written to a JSON snapshot; `--diff A B` lists every chord
 * whose reading changed between two snapshots, by kind of change.
 *
 *   npx tsx bench/relationships.ts --out FILE [--gallery calib/data/gallery.json]
 *   npx tsx bench/relationships.ts --diff A.json B.json [--md FILE]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { analyseSong } from '../src/lib/analysis'
import { centreForSection, detectKeys } from '../src/lib/key'
import { analyseSheet } from '../src/lib/learn/analyse'
import { loadAllSectioned, toSectionedOccurrences } from './readings/sources'

type Reading = { song: string; key: string; at: number; symbol: string; relationship: string; numeral: string; from: string }

const arg = (k: string) => {
  const i = process.argv.indexOf(k)
  return i >= 0 ? process.argv[i + 1] : undefined
}
const fmt = (r: Reading) => `${r.relationship}${r.from ? ` (${r.from})` : ''} ${r.numeral}`

if (process.argv.includes('--diff')) {
  const [a, z] = [arg('--diff')!, process.argv[process.argv.indexOf('--diff') + 2]]
  const A: Reading[] = JSON.parse(readFileSync(a, 'utf8'))
  const Z: Reading[] = JSON.parse(readFileSync(z, 'utf8'))
  // The corpora hold some songs twice under one id (RS200 and Billboard): tell the copies apart by their order.
  const keyed = (rs: Reading[]) => {
    const seen = new Map<string, number>()
    return rs.map((r) => {
      const k = `${r.song}|${r.at}`
      const n = seen.get(k) ?? 0
      seen.set(k, n + 1)
      return [`${k}|${n}`, r] as const
    })
  }
  const zm = new Map(keyed(Z))
  const ak = new Map(keyed(A).map(([k, r]) => [r, k]))
  const key = (r: Reading) => ak.get(r)!
  const kinds = new Map<string, { n: number; songs: Set<string>; examples: string[] }>()
  let changed = 0
  for (const r of A) {
    const n = zm.get(key(r))
    if (!n || fmt(n) === fmt(r)) continue
    changed++
    const kind = `${r.relationship}${r.from ? ` (${r.from.split(' ')[1] ?? r.from})` : ''} → ${n.relationship}`
    const k = kinds.get(kind) ?? { n: 0, songs: new Set(), examples: [] }
    k.n++
    k.songs.add(r.song)
    if (k.examples.length < 6 && !k.examples.some((e) => e.startsWith(r.song))) k.examples.push(`${r.song} (${r.key}): ${r.symbol} ${fmt(r)} → ${fmt(n)}`)
    kinds.set(kind, k)
  }
  const songs = new Set(A.filter((r) => fmt(zm.get(key(r)) ?? r) !== fmt(r)).map((r) => r.song))
  const lines = [`${changed} chord readings changed in ${songs.size} songs (of ${new Set(A.map((r) => r.song)).size}; ${A.length} out-of-key chords).`, '']
  for (const [kind, k] of [...kinds].sort((x, y) => y[1].n - x[1].n)) {
    lines.push(`- **${kind}**: ${k.n} chords in ${k.songs.size} songs`)
    for (const e of k.examples) lines.push(`  - ${e}`)
  }
  console.log(lines.join('\n'))
  if (arg('--md')) writeFileSync(arg('--md')!, lines.join('\n') + '\n')
} else {
  const out: Reading[] = []
  const push = (song: string, key: string, chords: ReturnType<typeof analyseSong>) =>
    chords.forEach((c, i) => {
      if (c.isDiatonic) return
      out.push({ song, key, at: i, symbol: c.symbol, relationship: c.relationship, numeral: c.romanNumeral, from: c.borrowedFrom[0] ?? '' })
    })
  for (const s of loadAllSectioned()) {
    const occ = toSectionedOccurrences(s)
    if (occ.length < 4) continue
    const keys = detectKeys(occ)
    push(s.rawId, `${keys.home.tonic} ${keys.home.mode}`, analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex)))
  }
  const g = arg('--gallery')
  if (g) {
    const raw = JSON.parse(readFileSync(g, 'utf8'))
    for (const r of (Array.isArray(raw) ? raw[0].results : raw) as { title: string; chords: string; key_override: string | null }[]) {
      const a = analyseSheet(r.chords, r.key_override)
      push(`gallery:${r.title}`, `${a.home.tonic} ${a.home.mode}`, a.chords)
    }
  }
  writeFileSync(arg('--out')!, JSON.stringify(out))
  console.log(`${out.length} out-of-key chords in ${new Set(out.map((r) => r.song)).size} songs → ${arg('--out')}`)
}
