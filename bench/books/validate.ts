/**
 * Check every fixture against schema.json.
 *
 * Hand-rolled rather than pulling in a JSON-Schema library: the schema is one
 * file that one person maintains, and a validator that costs a dependency to
 * check twenty rules is a bad trade in a project whose governing rule is fewer
 * moving parts. It reads the schema at runtime, so the two cannot drift.
 *
 *   npx tsx bench/books/validate.ts
 */

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const DIR = join(import.meta.dirname, 'fixtures')
const schema = JSON.parse(readFileSync(join(import.meta.dirname, 'schema.json'), 'utf8'))

const RELATIONSHIPS: string[] = schema.$defs.relationship.enum
const WHY: string[] = schema.$defs.why.enum
const MODES: string[] = schema.$defs.key.properties.mode.enum
const CHORD_SCALE_RE = new RegExp(
  schema.properties.truth.properties.chords.items.properties.chord_scale.pattern,
)
const GENRES: string[] = schema.properties.genre.enum
const KINDS: string[] = schema.properties.sources.items.properties.kind.enum
const VIDEO_ID_RE = new RegExp(schema.properties.radar.properties.video_ids.items.pattern)

export interface Fixture {
  id: string
  artist: string
  title: string
  genre: string
  input: { format: string; capo: number; file: string | null }
  truth: {
    song_key: { pc: number; mode: string }
    disputed?: { key: { pc: number; mode: string }; ref: string }[]
    sections?: { name: string; key: { pc: number; mode: string }; modulation?: string; pivot_chord?: string; src?: number }[]
    chords?: {
      section: string
      chord: string
      numeral: string
      relationship: string
      device?: string
      chord_scale?: string
      why?: string
      why_alt?: string[]
      src?: number
    }[]
  }
  sources: { ref: string; url?: string; kind?: 'book' | 'web' | 'video' }[]
  /** Written by the YouTube radar (make radar-to-corpus). */
  radar?: { song_key: string; video_ids: string[]; generated: string; dropped?: Record<string, number> }
}

/** A fixture is video evidence when every source it cites is a video; anything with a book or web source is published. */
export function kindOf(f: Fixture): 'published' | 'video' {
  return f.sources.length > 0 && f.sources.every((s) => s.kind === 'video') ? 'video' : 'published'
}

export function loadFixtures(): Fixture[] {
  let names: string[]
  try {
    names = readdirSync(DIR).filter((n) => n.endsWith('.json'))
  } catch {
    return []
  }
  return names.map((n) => JSON.parse(readFileSync(join(DIR, n), 'utf8')) as Fixture)
}

/** Every problem with one fixture, rather than the first — so one pass fixes all. */
export function problems(f: Fixture): string[] {
  const bad: string[] = []
  const key = (k: { pc: number; mode: string } | undefined, where: string) => {
    if (!k) return bad.push(`${where}: missing key`)
    if (!Number.isInteger(k.pc) || k.pc < 0 || k.pc > 11) bad.push(`${where}: pc ${k.pc} out of range`)
    if (!MODES.includes(k.mode)) bad.push(`${where}: mode "${k.mode}" not in schema`)
  }

  if (!/^[a-z0-9-]+$/.test(f.id ?? '')) bad.push(`id "${f.id}" is not kebab-case`)
  if (!GENRES.includes(f.genre)) bad.push(`genre "${f.genre}" not in schema`)
  if (!f.sources?.length) bad.push('no source cited')
  key(f.truth?.song_key, 'song_key')

  const sectionNames = new Set((f.truth?.sections ?? []).map((s) => s.name))
  for (const s of f.truth?.sections ?? []) key(s.key, `section "${s.name}"`)

  for (const c of f.truth?.chords ?? []) {
    // Books declare every section they name a chord in. A video usually names
    // the chord's section without its key; the scorer pins those to the song
    // key, so video fixtures are exempt (D417).
    if (sectionNames.size > 0 && !sectionNames.has(c.section) && kindOf(f) !== 'video')
      bad.push(`chord ${c.chord}: section "${c.section}" is not one of the declared sections`)
    if (!RELATIONSHIPS.includes(c.relationship))
      bad.push(`chord ${c.chord}: relationship "${c.relationship}" not in schema`)
    // "<root> <scale>", lower-case, so the scorer can compare it to what the
    // engine prints without each fixture inventing its own capitalisation.
    if (c.chord_scale !== undefined && !CHORD_SCALE_RE.test(c.chord_scale))
      bad.push(`chord ${c.chord}: chord_scale "${c.chord_scale}" is not "<root> <scale>" in lower case`)
    for (const w of [c.why, ...(c.why_alt ?? [])].filter(Boolean) as string[])
      if (!WHY.includes(w)) bad.push(`chord ${c.chord}: why "${w}" not in schema — add it in its own commit`)
  }

  for (const d of f.truth?.disputed ?? []) key(d.key, `disputed (${d.ref})`)

  for (const s of f.sources ?? []) if (s.kind !== undefined && !KINDS.includes(s.kind)) bad.push(`source "${s.ref}": kind "${s.kind}" not in schema`)
  const n = f.sources?.length ?? 0
  for (const x of [...(f.truth?.sections ?? []), ...(f.truth?.chords ?? [])])
    if (x.src !== undefined && (!Number.isInteger(x.src) || x.src < 0 || x.src >= n)) bad.push(`src ${x.src} does not name one of the ${n} sources`)
  if (f.radar) {
    if (!f.radar.song_key) bad.push('radar: no song_key')
    if (!f.radar.video_ids?.length || !f.radar.video_ids.every((v) => VIDEO_ID_RE.test(v))) bad.push('radar: video_ids missing or malformed')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.radar.generated ?? '')) bad.push('radar: generated is not a date')
  }
  return bad
}

if (import.meta.filename === process.argv[1]) {
  const fixtures = loadFixtures()
  let bad = 0
  for (const f of fixtures) {
    const errs = problems(f)
    if (errs.length === 0) continue
    bad += 1
    console.log(`\n  ${f.id}`)
    for (const e of errs) console.log(`    - ${e}`)
  }
  console.log(
    bad === 0
      ? `\n  ${fixtures.length} fixture${fixtures.length === 1 ? '' : 's'}, all valid\n`
      : `\n  ${bad} of ${fixtures.length} fixtures have problems\n`,
  )
  process.exit(bad === 0 ? 0 : 1)
}
