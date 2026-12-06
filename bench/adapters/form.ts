import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The annotators' form — which section each measure belongs to — for both
 * corpora (phase 86, Block 2).
 *
 * Moved here from `bench/readings/sources.ts` (phase 82) so the shared
 * adapters can carry it too: the benchmark used to flatten every song into one
 * "Song" section, which left no way to test a rule about where sections open
 * and close. The rules are unchanged: RS200's top-level `S:` line of the
 * unexpanded `.har` file, measured in bars and checked against the expanded
 * file (a song that does not reconcile gets NO sections, never guessed ones);
 * Billboard's `A, verse, | … |` line labels. Boundaries never come from key
 * labels.
 */

const RS_DATA = join(import.meta.dirname, '..', 'corpora', 'rs200-json', 'source', 'data')

/** Rule name -> body, from a `.har` file. Comments stripped. */
function parseHar(text: string): Map<string, string> {
  const rules = new Map<string, string>()
  for (const raw of text.split('\n')) {
    const line = raw.replace(/%.*$/, '').trim()
    const m = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(line)
    if (m) rules.set(m[1], m[2])
  }
  return rules
}

const TOKEN = /\|\*(\d+)|\||\$([A-Za-z0-9_]+)(?:\*(\d+))?/g

function barsOf(name: string, rules: Map<string, string>, seen = new Set<string>()): number {
  if (seen.has(name)) return NaN
  const body = rules.get(name)
  if (body === undefined) return NaN
  const next = new Set(seen).add(name)
  let n = 0
  for (const m of body.matchAll(TOKEN)) {
    if (m[2]) n += barsOf(m[2], rules, next) * (m[3] ? Number(m[3]) : 1)
    else n += m[1] ? Number(m[1]) : 1
  }
  return n
}

const PLAIN: [RegExp, string][] = [
  [/^in/i, 'intro'], [/^vr|^ve/i, 'verse'], [/^pc|^pre/i, 'pre-chorus'], [/^ch/i, 'chorus'],
  [/^br/i, 'bridge'], [/^ou|^out|^co/i, 'outro'], [/^so|^gs|^is/i, 'solo'],
]
const plainName = (rule: string) => PLAIN.find(([re]) => re.test(rule))?.[1] ?? 'section'

/** Top-level sections of one RS200 analysis as names and bar counts, or null if they do not reconcile. */
export function rsSections(id: string, analyst: string): { names: string[]; bars: number[] } | null {
  const har = join(RS_DATA, 'rs200_harmony', `${id}_${analyst}.har`)
  const exp = join(RS_DATA, 'rs200_harmony_exp', `${id}_${analyst}.txt`)
  if (!existsSync(har) || !existsSync(exp)) return null
  const rules = parseHar(readFileSync(har, 'utf8'))
  const S = rules.get('S')
  if (!S) return null
  const names: string[] = []
  const bars: number[] = []
  let loose = 0
  for (const m of S.matchAll(TOKEN)) {
    if (m[2]) {
      if (loose) { names.push('section'); bars.push(loose); loose = 0 }
      const b = barsOf(m[2], rules) * (m[3] ? Number(m[3]) : 1)
      if (!Number.isFinite(b)) return null
      names.push(plainName(m[2]))
      bars.push(b)
    } else loose += m[1] ? Number(m[1]) : 1
  }
  if (loose) { names.push('section'); bars.push(loose) }
  const cells = readFileSync(exp, 'utf8').split('|').length - 1
  const total = bars.reduce((a, b) => a + b, 0)
  if (total !== cells || names.length < 2) return null
  return { names, bars }
}

/**
 * Section index per event from bar counts. The expanded file ends on a bar
 * line, and the adapter carries the last chord into the empty cell after it:
 * that phantom bar is the last section's.
 */
export function sectionsByMeasure(measures: number[], bars: number[]): number[] {
  const bounds: number[] = []
  let acc = 0
  for (const b of bars) bounds.push((acc += b))
  const last = bars.length - 1
  return measures.map((m) => {
    const k = bounds.findIndex((b) => m < b)
    return k < 0 ? last : k
  })
}

/** A Billboard line's section label, when the line opens a section: `A, verse, | …`. */
export function billboardLabel(body: string): string | null {
  const fields = body.split('|')[0].split(',').map((s) => s.trim()).filter(Boolean)
  if (fields.length && /^[A-Z]'*$/.test(fields[0])) return (fields[1] ?? fields[0]).toLowerCase()
  return null
}
