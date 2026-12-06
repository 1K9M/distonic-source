import { readFileSync, readdirSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isChordLine } from '../parser'
import { SAMPLES } from '../samples'

/**
 * Two promises this project makes that are otherwise only conventions, and
 * conventions rot. These make them fail loudly.
 *
 *   1. The page talks to distonic.app and to nowhere else, through two
 *      directories that each name their paths as literals.
 *   2. No song lyrics live in this repository.
 *
 * The first is also enforced at runtime by `connect-src 'self'` in the served
 * CSP (server/app.mjs). This test catches it at the source, where the error
 * message can say why. Until ADR-013 the promise was stronger — no request at
 * all — and the shape of the test is what remains of it.
 */

const SRC = join(import.meta.dirname, '..', '..')

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue
      out.push(...sourceFiles(full))
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

describe('nothing you paste leaves your browser', () => {
  // Anything that can open a connection. If one of these is ever genuinely
  // needed, that is a product decision, not a refactor — hence a failing test
  // rather than a lint rule someone can silence in passing.
  const NETWORK = [
    'fetch(',
    'XMLHttpRequest',
    'WebSocket',
    'EventSource',
    'sendBeacon',
    'navigator.connection',
    'import(',
  ]

  /*
    Three exceptions, each made deliberately and narrowly: sync has to make a
    request (ADR-010), so does reporting (ADR-013), and so does a short share
    link (ADR-013, second amendment). `fetch(` is permitted in `src/lib/sync/`,
    `src/lib/telemetry/` and `src/lib/share/` and nowhere else, and the test
    after this one pins what each directory is allowed to call. Every other
    network API stays banned everywhere, these three included.
  */
  const SYNC_DIR = join(SRC, 'lib', 'sync') + sep
  const TELEMETRY_DIR = join(SRC, 'lib', 'telemetry') + sep
  const SHARE_DIR = join(SRC, 'lib', 'share') + sep
  const GALLERY_DIR = join(SRC, 'lib', 'gallery') + sep
  const API_DIR = join(SRC, 'lib', 'api') + sep
  const ALLOWED: [string, RegExp][] = [
    [SYNC_DIR, /^src\/lib\/sync\/transport\.ts: '\/sync(\/key)?'$/],
    // D533: /errors carries an error's class, bundle frames, build and page template — never a message or a URL.
    [TELEMETRY_DIR, /^src\/lib\/telemetry\/report\.ts: '\/(telemetry|report|errors)'$/],
    // Short share links (ADR-013, second amendment): ciphertext in, ciphertext out, one path.
    [SHARE_DIR, /^src\/lib\/share\/transport\.ts: '\/s'$/],
    // The gallery (phase 71): chords, headers, a title and an artist, one path.
    [GALLERY_DIR, /^src\/lib\/gallery\/transport\.ts: '\/g'$/],
    // Phase 82: the JSON API — publish lifecycle, suggestions, thumbs, requests, the home strip. /api/ paths only.
    [API_DIR, /^src\/lib\/api\/transport\.ts: ['`]\/api\/(?:gallery|artists|songs|votes|requests|home|feedback)(?:\/\$\{id\}|\?\$\{qs\})?['`]$/],
  ]

  it('has no network calls anywhere in src/, except fetch inside lib/sync/, lib/telemetry/, lib/share/, lib/gallery/ and lib/api/', () => {
    const offenders: string[] = []
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, 'utf8')
      for (const api of NETWORK) {
        if (api === 'fetch(' && ALLOWED.some(([dir]) => file.startsWith(dir))) continue
        /*
          Phase 82: a dynamic import of one of this app's own modules is a
          chunk from this origin, split off so the first load stays small
          (the plan's bundle budget). Only a relative literal passes; any
          other import( is still an offence.
        */
        if (api === 'import(') {
          if (/import\(\s*(?!['"]\.\.?\/)/.test(text)) offenders.push(`${file.replace(SRC, 'src')} uses import( with something other than a relative path`)
          continue
        }
        if (text.includes(api)) offenders.push(`${file.replace(SRC, 'src')} uses ${api}`)
      }
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })

  it('lets each of those directories fetch its own literal paths on this origin, and nothing else', () => {
    // Comments say the word; only code makes the call.
    const stripComments = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    for (const [dir, allowed] of ALLOWED) {
      const calls: string[] = []
      for (const file of sourceFiles(dir)) {
        const text = stripComments(readFileSync(file, 'utf8'))
        for (const m of text.matchAll(/fetch\(\s*([^,)]+)/g)) calls.push(`${file.replace(SRC, 'src')}: ${m[1].trim()}`)
      }
      // Every call names the literal, and only one file per directory makes one.
      expect(calls.length, dir).toBeGreaterThan(0)
      for (const c of calls) expect(c).toMatch(allowed)
      // No other way to spell a destination, either.
      for (const file of sourceFiles(dir)) {
        const text = stripComments(readFileSync(file, 'utf8'))
        expect(text, file).not.toMatch(/https?:\/\//)
        expect(text, file).not.toMatch(/new URL\(/)
      }
    }
  })

  it('never writes a pasted sheet into the address bar on its own', () => {
    // D32 forbade any URL carrying pasted content; D366 (2026-09-15) allows
    // one kind — a share link, made only when someone presses Share and
    // handed to them, with the song in the fragment no server receives. What
    // stays banned is the app writing to the address itself: no assignment
    // to the hash, no history API, so nothing lands in history unasked.
    const offenders: string[] = []
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, 'utf8')
      if (/location\.(hash|search)\s*=/.test(text)) offenders.push(file)
      if (/history\.(pushState|replaceState)/.test(text)) offenders.push(file)
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })
})

describe('no song lyrics live in this repository', () => {
  /** Placeholder vocabulary. Anything outside this is presumed to be real. */
  const ALLOWED = new Set(
    `lorem ipsum dolor sit amet consectetur adipiscing adipisc elit sed do eiusmod tempor
     incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud
     the quick brown fox jumps over it lazy dog sphinx of black quartz judge my vow again
     pack box with five dozen liquor jugs how vexingly daft zebras jump
     verse chorus bridge intro outro riff vamp solo pre last
     capo fret tuning st nd rd th x nc`
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean),
  )

  /** A line that is structure or harmony, not words. */
  function isStructural(line: string): boolean {
    const t = line.trim()
    if (t === '') return true
    if (/^\{.*\}$/.test(t)) return true // ChordPro directive
    if (/^\[[^\]]+\]$/.test(t)) return true // section header
    if (/^[A-Za-z0-9 '-]+:$/.test(t)) return true // "Verse 1:" style header
    return isChordLine(t)
  }

  function foreignWords(sheet: string): string[] {
    const bad: string[] = []
    for (const raw of sheet.split('\n')) {
      if (isStructural(raw)) continue
      // Strip to nothing, not to a space: `conse[D]ctetur` is one word split
      // by a chord, and a space would report two fragments as unknown text.
      const lyric = raw.replace(/\[[^\]]*\]/g, '')
      for (const word of lyric.toLowerCase().match(/[a-z']+/g) ?? []) {
        if (!ALLOWED.has(word)) bad.push(word)
      }
    }
    return bad
  }

  it('ships samples that are chords and placeholder text only', () => {
    for (const sample of SAMPLES) {
      const bad = foreignWords(sample.sheet)
      expect(bad, `${sample.title} contains non-placeholder words: ${bad.join(', ')}`).toEqual([])
    }
  })

  it('keeps test fixtures to placeholder text too', () => {
    const dir = import.meta.dirname
    const offenders: string[] = []
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.test.ts') || name === 'guardrails.test.ts') continue
      const text = readFileSync(join(dir, name), 'utf8')
      // Only look inside template literals — that is where sheets live.
      for (const block of text.match(/`[^`]*`/g) ?? []) {
        if (!/\n/.test(block)) continue
        // `${SHEET}` is JavaScript, not text a reader ever sees. Stripped to
        // nothing rather than a space: fusing two real words into one unknown
        // token errs towards flagging, which is the right direction to err.
        const bad = foreignWords(block.slice(1, -1).replace(/\$\{[^}]*\}/g, ''))
        if (bad.length) offenders.push(`${name}: ${[...new Set(bad)].join(', ')}`)
      }
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })
})

describe('the gallery never sees a word (phase 71)', () => {
  const GALLERY_DIR = join(SRC, 'lib', 'gallery') + sep
  it('lib/gallery/ never reads a lyric: no `.lyric`, no raw sheet lines, in any file', () => {
    const stripComments = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    const files = sourceFiles(GALLERY_DIR)
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const text = stripComments(readFileSync(file, 'utf8'))
      expect(text, file).not.toMatch(/\.lyric\b/)
      expect(text, file).not.toMatch(/lyric/)
    }
  })
})
