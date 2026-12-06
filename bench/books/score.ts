/**
 * Scoring the engine against what the books say.
 *
 * Split out of run.ts so that the numbers can be computed without a TypeScript
 * runner on the PATH: run.ts is a CLI and needs tsx, this is a plain module and
 * vitest can import it. That is what lets `calibration.test.ts` assert the
 * committed chart data is still true.
 *
 * Two passes, deliberately kept apart:
 *
 *   detection   — the key the engine picks with no help, scored against the
 *                 book's. This is the number the eval corpus already guards.
 *   explanation — the numeral, the relationship and the chord-scale, scored
 *                 with the centre *pinned* to the book's key.
 *
 * Pinning is not cheating. A wrong key makes every downstream explanation
 * wrong for one reason, and mixing that into the explanation score hides the
 * thing the corpus exists to find. It is also a real mode of the product: R06
 * lets anyone set the home key by hand, and the analysis re-runs against it.
 * Read the two rows together — "keys 50%, explanations 90%" says something
 * quite different from either alone.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Note } from 'tonal'

import { analyseSong } from '../../src/lib/analysis'
import { detectKeys } from '../../src/lib/key'
import { flattenChords, parseSong } from '../../src/lib/parser'
import type { TonalCentre } from '../../src/lib/types'
import { kindOf, loadFixtures, type Fixture } from './validate'

const INPUT = join(import.meta.dirname, 'input')

/** Relative major/minor share a scale; calling one the other is a near miss. */
export function isRelative(a: { pc: number; mode: string }, b: { pc: number; mode: string }): boolean {
  const rel = (k: { pc: number; mode: string }) =>
    k.mode === 'aeolian' ? (k.pc + 3) % 12 : k.mode === 'ionian' ? k.pc : null
  const ra = rel(a)
  const rb = rel(b)
  return ra !== null && rb !== null && ra === rb && a.mode !== b.mode
}

const PC_NAME = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

function centreOf(k: { pc: number; mode: string }): TonalCentre {
  return { tonic: PC_NAME[k.pc], mode: k.mode } as TonalCentre
}

/**
 * "F# Phrygian Dominant" and "F# phrygian dominant" are the same claim.
 * Enharmonics are not folded in: Gb phrygian dominant over a song in B minor
 * would be a different spelling of the same pitches and a worse answer, and
 * the corpus should say so.
 */
export function sameScale(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
  return norm(a) === norm(b)
}

export interface Tally {
  hit: number
  total: number
}
const tally = (): Tally => ({ hit: 0, total: 0 })

export interface Row {
  id: string
  fixture: Fixture
  scored: boolean
  detectedKey?: string
  songKey?: 'hit' | 'relative' | 'miss'
  sectionKey: Tally
  numeral: Tally
  relationship: Tally
  /** First suggestion matches the book. */
  chordScale: Tally
  /** In the engine's list, but not the one it leads with — a near miss. */
  chordScaleDemoted: number
  modulation: { tp: number; fp: number; fn: number }
  /** Every disagreement, so the report can name them rather than count them. */
  misses: { chord: string; dimension: string; want: string; got: string }[]
}

export function scoreFixture(f: Fixture, readSheet = defaultRead): Row {
  const row: Row = {
    id: f.id,
    fixture: f,
    scored: false,
    sectionKey: tally(),
    numeral: tally(),
    relationship: tally(),
    chordScale: tally(),
    chordScaleDemoted: 0,
    modulation: { tp: 0, fp: 0, fn: 0 },
    misses: [],
  }
  const sheet = f.input.file ? readSheet(f.input.file) : null
  if (sheet === null) return row
  row.scored = true

  const occ = flattenChords(parseSong(sheet))
  const keys = detectKeys(occ)
  row.detectedKey = `${keys.home.tonic} ${keys.home.mode}`

  // --- pass 1: the key, unaided ---------------------------------------------
  const got = { pc: Note.chroma(keys.home.tonic) ?? -1, mode: keys.home.mode as string }
  const want = f.truth.song_key
  row.songKey =
    got.pc === want.pc && got.mode === want.mode ? 'hit' : isRelative(got, want) ? 'relative' : 'miss'

  for (const s of f.truth.sections ?? []) {
    const g = keys.sections.find((x) =>
      x.name.toLowerCase().startsWith(s.name.toLowerCase().slice(0, 5)),
    )
    if (!g) continue
    row.sectionKey.total += 1
    if ((Note.chroma(g.centre.tonic) ?? -1) === s.key.pc && g.centre.mode === s.key.mode)
      row.sectionKey.hit += 1
    else row.misses.push({ chord: s.name, dimension: 'sectionKey', want: `${PC_NAME[s.key.pc]} ${s.key.mode}`, got: `${g.centre.tonic} ${g.centre.mode}` })
    const bookModulates = s.modulation === 'pivot' || s.modulation === 'direct'
    if (g.isModulation && bookModulates) row.modulation.tp += 1
    else if (g.isModulation) row.modulation.fp += 1
    else if (bookModulates) row.modulation.fn += 1
  }

  // --- pass 2: the explanation, with the book's key pinned ------------------
  const sectionKeyByName = new Map((f.truth.sections ?? []).map((s) => [s.name, centreOf(s.key)]))
  const songCentre = centreOf(f.truth.song_key)
  // Sections are matched by the same five-character prefix pass 1 uses, so a
  // sheet that says "Verse 2" still finds the book's "Verse".
  const centreFor = (sectionIndex: number): TonalCentre => {
    const name = keys.sections.find((s) => s.sectionIndex === sectionIndex)?.name ?? ''
    for (const [bookName, centre] of sectionKeyByName)
      if (name.toLowerCase().startsWith(bookName.toLowerCase().slice(0, 5))) return centre
    return songCentre
  }
  const analysed = analyseSong(occ, (o) => centreFor(o.sectionIndex))

  for (const want of f.truth.chords ?? []) {
    // The book names a chord inside a section; find that chord there, so the
    // same symbol read two ways in two keys is scored against the right one.
    const wantCentre = sectionKeyByName.get(want.section) ?? songCentre
    const at = analysed.findIndex(
      (c, i) => c.symbol === want.chord && centreFor(occ[i].sectionIndex) === wantCentre,
    )
    const g = analysed[at >= 0 ? at : analysed.findIndex((c) => c.symbol === want.chord)]
    if (!g) continue

    row.numeral.total += 1
    if (g.romanNumeral === want.numeral) row.numeral.hit += 1
    else row.misses.push({ chord: want.chord, dimension: 'numeral', want: want.numeral, got: String(g.romanNumeral) })

    row.relationship.total += 1
    if (g.relationship.replace(/-/g, '_') === want.relationship) row.relationship.hit += 1
    else row.misses.push({ chord: want.chord, dimension: 'relationship', want: want.relationship, got: g.relationship })

    if (want.chord_scale) {
      row.chordScale.total += 1
      if (g.chordScales.length > 0 && sameScale(g.chordScales[0], want.chord_scale)) {
        row.chordScale.hit += 1
      } else {
        if (g.chordScales.some((s) => sameScale(s, want.chord_scale!))) row.chordScaleDemoted += 1
        row.misses.push({ chord: want.chord, dimension: 'chordScale', want: want.chord_scale, got: g.chordScales[0] ?? '—' })
      }
    }
  }
  return row
}

function defaultRead(file: string): string | null {
  try {
    return readFileSync(join(INPUT, file), 'utf8')
  } catch {
    return null
  }
}

export function scoreAll(fixtures: Fixture[] = loadFixtures()): Row[] {
  return fixtures.map((f) => scoreFixture(f))
}

// ------------------------------------------------------------ the payload ---

export interface Calibration {
  scored: number
  pending: number
  /** Every dimension as hit/total, so the page can show the denominator too. */
  dims: Record<string, Tally>
  chordScaleDemoted: number
  bySource: { source: string; songs: number; explained: Tally }[]
  /** Relationships the fixtures could only call `other` — the vocabulary gap. */
  gaps: string[]
  songs: { id: string; title: string; artist: string; key: string; detected: string; explained: Tally; misses: Row['misses'] }[]
  /**
   * Fixtures whose only sources are YouTube breakdowns (the radar's, claims a
   * model extracted from captions). Weaker evidence than a book, so scored
   * here and never inside the numbers above (D417).
   */
  video: Omit<Calibration, 'bySource' | 'video'>
}

const add = (a: Tally, b: Tally): Tally => ({ hit: a.hit + b.hit, total: a.total + b.total })
const explainedOf = (r: Row): Tally => add(add(r.numeral, r.relationship), r.chordScale)

/** Every number for one set of rows — the books, or the videos. */
function summary(rows: Row[]): Omit<Calibration, 'bySource' | 'video'> {
  const scored = rows.filter((r) => r.scored)
  const dims: Record<string, Tally> = {
    songKey: {
      hit: scored.filter((r) => r.songKey === 'hit').length,
      total: scored.length,
    },
    sectionKey: scored.reduce((a, r) => add(a, r.sectionKey), tally()),
    numeral: scored.reduce((a, r) => add(a, r.numeral), tally()),
    relationship: scored.reduce((a, r) => add(a, r.relationship), tally()),
    chordScale: scored.reduce((a, r) => add(a, r.chordScale), tally()),
  }
  const gaps = [
    ...new Set(
      rows.flatMap((r) =>
        (r.fixture.truth.chords ?? [])
          .filter((c) => c.relationship === 'other')
          .map((c) => c.device ?? c.numeral),
      ),
    ),
  ].sort()
  return {
    scored: scored.length,
    pending: rows.length - scored.length,
    dims,
    chordScaleDemoted: scored.reduce((n, r) => n + r.chordScaleDemoted, 0),
    gaps,
    songs: scored.map((r) => ({
      id: r.id,
      title: r.fixture.title,
      artist: r.fixture.artist,
      key: `${PC_NAME[r.fixture.truth.song_key.pc]} ${r.fixture.truth.song_key.mode}`,
      detected: r.detectedKey ?? '—',
      explained: explainedOf(r),
      misses: r.misses,
    })),
  }
}

/** The shape server/calibration.mjs holds, and the control page draws. The books first; the videos apart. */
export function calibration(rows: Row[] = scoreAll()): Calibration {
  const published = rows.filter((r) => kindOf(r.fixture) === 'published')
  const videos = rows.filter((r) => kindOf(r.fixture) === 'video')
  const books = summary(published)

  const bySource = new Map<string, { songs: number; explained: Tally }>()
  for (const r of published.filter((x) => x.scored))
    for (const s of r.fixture.sources) {
      const key = s.ref.split(/[,—]/)[0].trim()
      const cur = bySource.get(key) ?? { songs: 0, explained: tally() }
      bySource.set(key, { songs: cur.songs + 1, explained: add(cur.explained, explainedOf(r)) })
    }

  return {
    scored: books.scored,
    pending: books.pending,
    dims: books.dims,
    chordScaleDemoted: books.chordScaleDemoted,
    bySource: [...bySource].map(([source, v]) => ({ source, ...v })).sort((a, b) => a.source.localeCompare(b.source)),
    gaps: books.gaps,
    songs: books.songs,
    video: summary(videos),
  }
}
