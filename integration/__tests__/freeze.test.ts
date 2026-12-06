import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { frozen } from '../contract/freeze.ts'
import { SCHEMA_VERSION } from '../public-schema.ts'

/**
 * Schema 1.0 is frozen: any change to an input, a result, the advertised
 * schemas, the error or the limits fails here. A deliberate change cuts a
 * new version (CONTRACT.md, Versioning) and a new file; 1.0's file is
 * never rewritten.
 */
describe('contract freeze', () => {
  it(`matches contract/schema-${SCHEMA_VERSION}.json exactly`, () => {
    const file = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'contract', `schema-${SCHEMA_VERSION}.json`), 'utf8'))
    expect(frozen()).toEqual(file)
  })
})
