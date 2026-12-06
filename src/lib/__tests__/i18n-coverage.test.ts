import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Nobody notices a missing translation.
 *
 * A new button lands with `title="Save this"` and the Spanish interface grows
 * an English word. It never crashes, no test fails, and no user reports it —
 * they just find the app slightly broken in a way they cannot name. So the
 * catalogue is enforced by a scan rather than by remembering.
 */

/*
  Lives in __tests__ because it reads the filesystem: tsconfig.app.json excludes
  that directory, and everything outside it is typechecked against DOM libs
  only — where `node:fs` does not exist. A node-API test anywhere else breaks
  the build without breaking the test run, which is a bad way to find out.
*/
const UI = join(process.cwd(), 'src')
const ATTRS = /(?:title|aria-label|placeholder)="([A-Z][^"]{3,})"/g

/** The product name is not a word to translate. */
const ALLOWED = new Set(['Distonic'])

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return sources(p)
    return e.name.endsWith('.tsx') && !e.name.includes('.test.') ? [p] : []
  })
}

describe('translation coverage', () => {
  it('has no hardcoded English left in a user-facing attribute', () => {
    const offences: string[] = []
    for (const file of sources(UI)) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(ATTRS))
        if (!ALLOWED.has(m[1]))
          offences.push(`${file.replace(process.cwd() + '/', '')}: "${m[1]}"`)
    }
    /*
      If this fails, the fix is a key in `chrome.ts` and `{t.thatKey}` at the
      call site — not an addition to ALLOWED, which is only for proper nouns.
    */
    expect(offences).toEqual([])
  })
})
