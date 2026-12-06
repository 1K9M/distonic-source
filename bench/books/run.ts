/**
 * Score Distonic against what the books say.
 *
 * Not a tuning set. The point is not the percentage — it is the three lists at
 * the bottom: keys the engine gets wrong and how, relationships the enum cannot
 * express, and `why` categories no phrasebook fact answers. Those are the
 * deliverable; the score is how you notice them moving.
 *
 *   npx tsx bench/books/run.ts            # everything
 *   npx tsx bench/books/run.ts --gaps     # just the three lists
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Note } from 'tonal'

import { analyseSong } from '../../src/lib/analysis'
import { detectKeys } from '../../src/lib/key'
import { flattenChords, parseSong } from '../../src/lib/parser'
import { loadFixtures, problems, type Fixture } from './validate'

const INPUT = join(import.meta.dirname, 'input')

/** Relative major/minor share a scale; calling one the other is a near miss. */
function isRelative(a: { pc: number; mode: string }, b: { pc: number; mode: string }): boolean {
  const rel = (k: { pc: number; mode: string }) =>
    k.mode === 'aeolian' ? (k.pc + 3) % 12 : k.mode === 'ionian' ? k.pc : null
  const ra = rel(a)
  const rb = rel(b)
  return ra !== null && rb !== null && ra === rb && a.mode !== b.mode
}

interface Row {
  fixture: Fixture
  scored: boolean
  songKey?: 'hit' | 'relative' | 'miss'
  got?: string
  sectionKeys?: { hit: number; total: number }
  numerals?: { hit: number; total: number }
  relationships?: { hit: number; total: number }
  modulation?: { tp: number; fp: number; fn: number }
}

function score(f: Fixture): Row {
  if (!f.input.file) return { fixture: f, scored: false }
  let sheet: string
  try {
    sheet = readFileSync(join(INPUT, f.input.file), 'utf8')
  } catch {
    return { fixture: f, scored: false }
  }

  const occ = flattenChords(parseSong(sheet))
  const keys = detectKeys(occ)
  const chords = analyseSong(occ, (o) =>
    keys.sections.find((s) => s.sectionIndex === o.sectionIndex)?.centre ?? keys.home,
  )

  const gotKey = { pc: Note.chroma(keys.home.tonic) ?? -1, mode: keys.home.mode as string }
  const want = f.truth.song_key
  const songKey =
    gotKey.pc === want.pc && gotKey.mode === want.mode
      ? 'hit'
      : isRelative(gotKey, want)
        ? 'relative'
        : 'miss'

  // Sections are matched by name, which is what the sheet and the book share.
  let sHit = 0
  let sTotal = 0
  let tp = 0
  let fp = 0
  let fn = 0
  for (const want of f.truth.sections ?? []) {
    const got = keys.sections.find(
      (s) => s.name.toLowerCase().startsWith(want.name.toLowerCase().slice(0, 5)),
    )
    if (!got) continue
    sTotal += 1
    if ((Note.chroma(got.centre.tonic) ?? -1) === want.key.pc && got.centre.mode === want.key.mode)
      sHit += 1
    const bookSaysModulates = want.modulation === 'pivot' || want.modulation === 'direct'
    if (got.isModulation && bookSaysModulates) tp += 1
    else if (got.isModulation) fp += 1
    else if (bookSaysModulates) fn += 1
  }

  let nHit = 0
  let nTotal = 0
  let rHit = 0
  let rTotal = 0
  for (const want of f.truth.chords ?? []) {
    const got = chords.find((c) => c.symbol === want.chord)
    if (!got) continue
    nTotal += 1
    if (got.romanNumeral === want.numeral) nHit += 1
    rTotal += 1
    if (got.relationship.replace(/-/g, '_') === want.relationship) rHit += 1
  }

  return {
    fixture: f,
    scored: true,
    songKey,
    got: `${keys.home.tonic} ${keys.home.mode}`,
    sectionKeys: { hit: sHit, total: sTotal },
    numerals: { hit: nHit, total: nTotal },
    relationships: { hit: rHit, total: rTotal },
    modulation: { tp, fp, fn },
  }
}

// ------------------------------------------------------------------ report ---

const fixtures = loadFixtures()
const invalid = fixtures.filter((f) => problems(f).length > 0)
if (invalid.length) {
  console.log(`\n  ${invalid.length} fixture(s) fail the schema — run validate.ts\n`)
  process.exit(1)
}

const rows = fixtures.map(score)
const scored = rows.filter((r) => r.scored)
const pending = rows.length - scored.length

console.log(`\n  ${rows.length} fixture${rows.length === 1 ? '' : 's'}; ${scored.length} scored, ${pending} awaiting a sheet\n`)

if (scored.length > 0) {
  const sum = (pick: (r: Row) => number) => scored.reduce((n, r) => n + pick(r), 0)
  const pc = (a: number, b: number) => (b === 0 ? '   —  ' : `${((a / b) * 100).toFixed(1)}%`.padStart(6))

  const hits = scored.filter((r) => r.songKey === 'hit').length
  const rel = scored.filter((r) => r.songKey === 'relative').length
  console.log(`  song key      ${pc(hits, scored.length)}   (+${rel} relative major/minor, counted apart)`)
  console.log(`  section key   ${pc(sum((r) => r.sectionKeys!.hit), sum((r) => r.sectionKeys!.total))}`)
  console.log(`  numeral       ${pc(sum((r) => r.numerals!.hit), sum((r) => r.numerals!.total))}`)
  console.log(`  relationship  ${pc(sum((r) => r.relationships!.hit), sum((r) => r.relationships!.total))}`)

  const tp = sum((r) => r.modulation!.tp)
  const fp = sum((r) => r.modulation!.fp)
  const fn = sum((r) => r.modulation!.fn)
  console.log(`  modulation    P ${pc(tp, tp + fp)}  R ${pc(tp, tp + fn)}`)

  // Per genre, and per source — the two cuts that say where the engine is weak
  // rather than how weak it is overall.
  for (const [label, keyOf] of [
    ['genre', (f: Fixture) => f.genre],
    ['source', (f: Fixture) => f.sources[0].ref.split(',')[0]],
  ] as const) {
    const groups = new Map<string, Row[]>()
    for (const r of scored) groups.set(keyOf(r.fixture), [...(groups.get(keyOf(r.fixture)) ?? []), r])
    if (groups.size < 2) continue
    console.log(`\n  by ${label}:`)
    for (const [k, rs] of [...groups].sort())
      console.log(`    ${k.padEnd(28)} ${pc(rs.filter((r) => r.songKey === 'hit').length, rs.length)}  (n=${rs.length})`)
  }
}

// --------------------------------------------------------------- the gaps ---

console.log('\n  ── what the engine cannot yet say ──')

const wrongKeys = scored.filter((r) => r.songKey !== 'hit')
console.log(`\n  (a) keys wrong — ${wrongKeys.length}`)
for (const r of wrongKeys.slice(0, 20)) {
  const w = r.fixture.truth.song_key
  console.log(
    `    ${r.fixture.id.padEnd(38)} book ${Note.pitchClass(Note.fromMidi(60 + w.pc))} ${w.mode.padEnd(11)} got ${r.got}${r.songKey === 'relative' ? '  (relative)' : ''}`,
  )
}

const other = fixtures.flatMap((f) =>
  (f.truth.chords ?? [])
    .filter((c) => c.relationship === 'other')
    .map((c) => `${c.device ?? c.numeral} — ${f.id}`),
)
console.log(`\n  (b) relationships the enum cannot express — ${other.length}`)
for (const o of [...new Set(other)].slice(0, 20)) console.log(`    ${o}`)

const whys = new Map<string, number>()
for (const f of fixtures)
  for (const c of f.truth.chords ?? [])
    for (const w of [c.why, ...(c.why_alt ?? [])].filter(Boolean) as string[])
      whys.set(w, (whys.get(w) ?? 0) + 1)
console.log(`\n  (c) why-categories in the corpus — ${whys.size}`)
for (const [w, n] of [...whys].sort((a, b) => b[1] - a[1]))
  console.log(`    ${String(n).padStart(4)}  ${w}`)
console.log('')
