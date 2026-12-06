import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { analyseChart, inspectOccurrence } from '../analyse.ts'
import { AnalysisResult, InspectionResult, ToolError } from '../public-schema.ts'

/**
 * The contract examples (integration/contract/examples/): each written from
 * the contract and the music, with its reason, before the facade was run on
 * it. A failure here is a finding to explain, not an expectation to edit.
 */

interface Example {
  id: string
  tool: 'analyse_chord_chart' | 'inspect_chord_occurrence'
  purpose: string
  arguments: Record<string, unknown>
  expect: {
    ok: boolean
    match?: Record<string, unknown>
    error?: Record<string, unknown>
    message_includes?: string
    facts_include?: Record<string, unknown>[]
    facts_exclude?: Record<string, unknown>[]
    limitations_include?: string[]
    one_of?: Record<string, unknown[]>
    any_of?: ({ doubt: string } | { fact: Record<string, unknown> })[]
    no_numbers_except_integers?: boolean
  }
}

const DIR = join(import.meta.dirname, '..', 'contract', 'examples')
const EXAMPLES: Example[] = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')))

const at = (v: unknown, path: string) => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | null)?.[k], v)
const numbers = (v: unknown): number[] => (typeof v === 'number' ? [v] : Array.isArray(v) ? v.flatMap(numbers) : v && typeof v === 'object' ? Object.values(v).flatMap(numbers) : [])
const matches = (f: Record<string, unknown>, want: Record<string, unknown>) => {
  try {
    expect(f).toMatchObject(want)
    return true
  } catch {
    return false
  }
}

describe('contract examples', () => {
  it('cover the cases the contract names', () => {
    expect(EXAMPLES.map((e) => e.id)).toEqual(expect.arrayContaining([
      '01-success-plain', '02-ambiguity-relative', '03-manual-override', '04-repeated-sections', '05-partial-input',
      '06-invalid-input', '07-oversized-input', '08-occurrence-inspection',
    ]))
  })

  it.each(EXAMPLES.map((e) => [e.id, e] as const))('%s', (_, e) => {
    const r = e.tool === 'analyse_chord_chart' ? analyseChart(e.arguments) : inspectOccurrence(e.arguments)
    expect(r.ok, r.ok ? '' : JSON.stringify(r.error)).toBe(e.expect.ok)
    if (!r.ok) {
      ToolError.parse(r.error)
      expect(r.error).toMatchObject(e.expect.error!)
      if (e.expect.message_includes) expect(r.error.message).toContain(e.expect.message_includes)
      return
    }
    const v = r.value as Record<string, unknown>
    ;(e.tool === 'analyse_chord_chart' ? AnalysisResult : InspectionResult).parse(v)
    if (e.expect.match) expect(v).toMatchObject(e.expect.match)
    const facts = (v.facts ?? []) as Record<string, unknown>[]
    for (const want of e.expect.facts_include ?? []) expect(facts.some((f) => matches(f, want)), JSON.stringify(want)).toBe(true)
    for (const not of e.expect.facts_exclude ?? []) expect(facts.some((f) => matches(f, not)), JSON.stringify(not)).toBe(false)
    for (const code of e.expect.limitations_include ?? []) expect((v.limitations as { code: string }[]).map((l) => l.code)).toContain(code)
    for (const [path, allowed] of Object.entries(e.expect.one_of ?? {})) expect(allowed).toContain(at(v, path))
    if (e.expect.any_of)
      expect(
        e.expect.any_of.some((c) =>
          'doubt' in c ? ((at(v, 'home.doubts') as { code: string }[]) ?? []).some((d) => d.code === c.doubt) : facts.some((f) => matches(f, c.fact)),
        ),
      ).toBe(true)
    if (e.expect.no_numbers_except_integers) expect(numbers(v).filter((n) => !Number.isInteger(n))).toEqual([])
  })
})
