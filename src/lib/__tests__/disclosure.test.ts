import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chromeFor } from '../i18n/chrome'
import { LOCALES } from '../i18n/locale'

/*
  Phase 73 A1: every path the shipped client can call appears in the About
  page's privacy disclosure, in every language. The paths are read from the
  source, so a new fetch() with no sentence beside it fails here. Sync is
  built but not shipped (VITE_SYNC unset), so its directory is left out.
*/
const SRC = join(__dirname, '..', '..')
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return f === '__tests__' || f === 'sync' ? [] : files(p)
    return /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : []
  })

describe('what the client can send is disclosed', () => {
  const routes = new Set<string>()
  for (const f of files(join(SRC, 'lib'))) {
    // A literal, or a template literal up to its first placeholder or query (phase 82's /api/ calls).
    for (const m of readFileSync(f, 'utf8').matchAll(/fetch\(\s*['`]([^'`$?]+)/g)) routes.add(m[1].replace(/\/$/, ''))
  }
  it('finds the routes in the source', () => {
    expect([...routes].sort()).toEqual(['/api/artists', '/api/feedback', '/api/gallery', '/api/home', '/api/requests', '/api/songs', '/api/votes', '/errors', '/g', '/report', '/s', '/telemetry'])
  })
  for (const locale of LOCALES) {
    it(`names every route in the About privacy text (${locale})`, () => {
      const body = chromeFor(locale).aboutPrivacyBody
      for (const r of routes) expect(body, `${locale}: ${r}`).toContain(r)
    })
  }
  it('no longer claims that nothing leaves the browser', () => {
    for (const locale of LOCALES) {
      const t = chromeFor(locale)
      expect(t.landingBlurb + t.aboutHostBody1 + t.aboutPrivacyBody).not.toMatch(/two things|no catalogue|dos cosas|duas coisas|deux choses|二つの場合/i)
    }
    expect(chromeFor('en').landingBlurb).not.toMatch(/nothing you paste leaves/i)
    expect(readFileSync(join(SRC, '..', 'index.html'), 'utf8')).not.toMatch(/leaves your browser/i)
  })
})
