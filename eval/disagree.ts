import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { centreLabel, detectKeys } from '../src/lib/key'
import { flattenChords, parseSong } from '../src/lib/parser'
import { parseCorpusSong, toChordSheet } from './import'
const CORPUS = join(import.meta.dirname, 'corpus', 'McGill-Billboard')
let n = 0, shown = 0
for (const id of readdirSync(CORPUS)) {
  const f = join(CORPUS, id, 'salami_chords.txt')
  if (!existsSync(f)) continue
  const song = parseCorpusSong(id, readFileSync(f, 'utf8'))
  if (!song.sections.length) continue
  const k = detectKeys(flattenChords(parseSong(toChordSheet(song))))
  const d = k.sections.filter((s) => s.passesDisagree)
  if (d.length) {
    n++
    if (shown < 3) {
      shown++
      console.log(`${song.title} (home ${centreLabel(k.home)})`)
      for (const s of d.slice(0, 3))
        console.log(`   ${s.name}: alone said ${centreLabel(s.firstPass!)}, settled on ${centreLabel(s.centre)}`)
    }
  }
}
console.log(`\n${n} songs have at least one section where the two passes disagree`)
