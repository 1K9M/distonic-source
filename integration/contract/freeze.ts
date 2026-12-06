/**
 * The frozen JSON Schema of contract 1.0 (integration/CONTRACT.md, Versioning).
 *
 *   npx tsx integration/contract/freeze.ts          prints it
 *   npx tsx integration/contract/freeze.ts --write  writes contract/schema-1.0.json (only when a version is cut)
 *
 * `__tests__/freeze.test.ts` fails if the schemas no longer match the file.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import * as S from '../public-schema.ts'

export function frozen(): Record<string, unknown> {
  const out = (t: z.ZodType) => z.toJSONSchema(t)
  const inp = (t: z.ZodType) => z.toJSONSchema(t, { io: 'input' })
  return {
    schema_version: S.SCHEMA_VERSION,
    limits: S.LIMITS,
    inputs: { analyse_chord_chart: inp(S.AnalyseInput), inspect_chord_occurrence: inp(S.InspectInput) },
    results: { analyse_chord_chart: out(S.AnalysisResult), inspect_chord_occurrence: out(S.InspectionResult) },
    advertised: { analyse_chord_chart: out(S.PublishedAnalysisResult), inspect_chord_occurrence: out(S.PublishedInspectionResult) },
    error: out(S.ToolError),
  }
}

if (import.meta.filename === process.argv[1]) {
  const text = JSON.stringify(frozen(), null, 1) + '\n'
  if (process.argv.includes('--write')) writeFileSync(join(import.meta.dirname, `schema-${S.SCHEMA_VERSION}.json`), text)
  else process.stdout.write(text)
}
