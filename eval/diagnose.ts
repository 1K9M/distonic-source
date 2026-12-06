/** Why a specific song is misclassified. Developer tooling. */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { Note } from 'tonal'
import { detectKey, detectKeys } from '../src/lib/key'
import { flattenChords, parseSong } from '../src/lib/parser'
import { parseCorpusSong, toChordSheet } from './import'

const CORPUS = join(import.meta.dirname, 'corpus', 'McGill-Billboard')
let shown = 0
for (const id of readdirSync(CORPUS)) {
  if (shown >= 4) break
  const file = join(CORPUS, id, 'salami_chords.txt')
  if (!existsSync(file)) continue
  const song = parseCorpusSong(id, readFileSync(file, 'utf8'))
  if (song.tonics.length !== 1 || song.sections.length === 0) continue
  const occ = flattenChords(parseSong(toChordSheet(song)))
  if (occ.length < 8) continue
  const keys = detectKeys(occ)
  if (Note.chroma(keys.home.tonic) === Note.chroma(song.tonics[0])) continue

  // A down-a-fifth miss is the pattern we are chasing.
  const semis = ((Note.chroma(keys.home.tonic)! - Note.chroma(song.tonics[0])! + 12) % 12)
  if (semis !== 5) continue

  shown++
  console.log(`\n=== ${song.title} — expected ${song.tonics[0]}, got ${keys.home.tonic}`)
  console.log(`  sections: ${song.sections.length}, chords: ${occ.length}`)
  const counts = new Map<string, number>()
  for (const o of occ) counts.set(o.symbol, (counts.get(o.symbol) ?? 0) + 1)
  console.log('  chords:', [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,7).map(([s,n])=>`${s}x${n}`).join(' '))
  console.log('  section-final chords:', occ.filter(o=>o.isSectionEnd).map(o=>o.symbol).slice(0,12).join(' '))
  console.log(`  song ends on: ${occ[occ.length-1].symbol}`)
  const all = detectKey(occ).all
  for (const want of [song.tonics[0], keys.home.tonic]) {
    const c = all.find(x => Note.chroma(x.tonic) === Note.chroma(want))!
    console.log(`  ${want.padEnd(3)} ${c.mode.padEnd(11)} score ${c.score.toFixed(1).padStart(7)}   ${c.evidence.join(' · ')}`)
  }
}
