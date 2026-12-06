/**
 * APP-LIKE — the same key accuracy as BENCH, but every song scored with its
 * annotated sections as real sections (per-section passes, section-edge
 * weights, cadences at every section end), the way the app scores a pasted
 * sheet with [Verse]/[Chorus] headers. Informational (phase 86): BENCH stays
 * the gate, because its numbers are comparable with every earlier phase.
 * Songs whose form is unknown are scored as one section, as in BENCH.
 *
 * Since phase 88 (D478) this, not BENCH, is the accuracy half of the gate.
 *
 *   npx tsx bench/applike.ts [--tuning-only] [--out FILE]
 */
import { writeFileSync } from 'node:fs'
import { Note } from 'tonal'
import { detectKeys } from '../src/lib/key'
import { isHeldOut } from './split'
import { loadAllSectioned, toSectionedOccurrences } from './readings/sources'

let cached: ReturnType<typeof loadAllSectioned> | null = null

export function applike(which: 'tuning' | 'held-out') {
  let n = 0
  let ok = 0
  for (const s of (cached ??= loadAllSectioned())) {
    if (isHeldOut(s.rawId) !== (which === 'held-out')) continue
    const occ = toSectionedOccurrences(s)
    if (occ.length < 4) continue
    const want = Note.chroma(s.events.find((e) => e.symbol !== null)!.key)
    n++
    if (Note.chroma(detectKeys(occ).home.tonic) === want) ok++
  }
  return { n, ok, accuracy: Math.round((1000 * ok) / n) / 10 }
}

if (import.meta.filename === process.argv[1]) {
  const t = applike('tuning')
  console.log(`app-like tuning  ${t.ok}/${t.n} = ${t.accuracy.toFixed(1)}%`)
  if (!process.argv.includes('--tuning-only')) {
    const h = applike('held-out')
    console.log(`app-like held-out ${h.ok}/${h.n} = ${h.accuracy.toFixed(1)}%`)
    const i = process.argv.indexOf('--out')
    if (i > 0) writeFileSync(process.argv[i + 1], JSON.stringify({ tuning: t, heldOut: h }, null, 1) + '\n')
  }
}
