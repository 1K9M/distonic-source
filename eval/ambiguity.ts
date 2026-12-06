/**
 * Choose AMBIGUITY_GAP empirically.
 *
 * The corpus does not label ambiguity, so there is no accuracy to optimise.
 * The anchor is DISCRIMINATION: a threshold that means something should flag
 * sections in songs that genuinely modulate far more often than sections in
 * songs that never do. One that flags both at the same rate is measuring noise
 * and would paint every song ambiguous.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { detectKeys } from '../src/lib/key'
import { flattenChords, parseSong } from '../src/lib/parser'
import { parseCorpusSong, toChordSheet } from './import'

const CORPUS = join(import.meta.dirname, 'corpus', 'McGill-Billboard')

interface Row { modulates: boolean; sections: number; gaps: number[] }
const rows: Row[] = []

for (const id of readdirSync(CORPUS)) {
  const f = join(CORPUS, id, 'salami_chords.txt')
  if (!existsSync(f)) continue
  const song = parseCorpusSong(id, readFileSync(f, 'utf8'))
  if (!song.sections.length || song.tonics.length === 0) continue
  const keys = detectKeys(flattenChords(parseSong(toChordSheet(song))))
  const gaps: number[] = []
  for (const s of keys.sections) {
    if (!s.ownEvidence || s.candidates.length < 2) continue
    const [a, b] = s.candidates
    if (a.score <= 0) continue
    if (a.tonic === b.tonic && a.mode === b.mode) continue
    gaps.push((a.score - b.score) / a.score)
  }
  if (gaps.length) rows.push({ modulates: song.tonics.length > 1, sections: gaps.length, gaps })
}

const mod = rows.filter((r) => r.modulates)
const plain = rows.filter((r) => !r.modulates)
console.log(`${rows.length} songs · ${mod.length} modulate · ${plain.length} do not\n`)
console.log('  gap      flagged sections     songs w/ >=1 flag        lift')
console.log('           modulating  plain    modulating  plain')

for (const t of [0.01, 0.02, 0.035, 0.05, 0.08, 0.12, 0.2]) {
  const rate = (rs: Row[]) => {
    const flagged = rs.reduce((n, r) => n + r.gaps.filter((g) => g <= t).length, 0)
    const total = rs.reduce((n, r) => n + r.sections, 0)
    return total ? flagged / total : 0
  }
  const anySong = (rs: Row[]) =>
    rs.length ? rs.filter((r) => r.gaps.some((g) => g <= t)).length / rs.length : 0
  const rm = rate(mod), rp = rate(plain)
  const lift = rp > 0 ? rm / rp : Infinity
  console.log(
    `  ${t.toFixed(3)}    ${(rm * 100).toFixed(1).padStart(6)}%  ${(rp * 100).toFixed(1).padStart(6)}%` +
    `     ${(anySong(mod) * 100).toFixed(1).padStart(6)}%  ${(anySong(plain) * 100).toFixed(1).padStart(6)}%` +
    `      ${lift.toFixed(2)}x`,
  )
}
