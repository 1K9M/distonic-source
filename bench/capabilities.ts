/**
 * How good, and how hard to break.
 *
 * `bench/run.ts` scores key detection against human annotations. This scores
 * everything else: what the parser recovers, whether the analyser ever returns
 * nothing, how long a real song takes, and what happens when the input is
 * hostile rather than merely unusual.
 *
 * Every check carries a threshold and the harness exits non-zero when one is
 * missed, so it is a gate rather than a report. A benchmark nobody can fail is
 * a benchmark nobody reads.
 *
 *   npx tsx bench/capabilities.ts        # or: make bench-capabilities
 */

import { Chord } from 'tonal'

import { loadRS200 } from './adapters/rs200'

import { analyseSong } from '../src/lib/analysis'
import { explain, LEVELS, type Level } from '../src/lib/explain'
import { factsFor } from '../src/lib/facts'
import { TUNINGS, tuningById } from '../src/lib/fretboard'
import { identifySong } from '../src/lib/identify'
import { centreForSection, detectKeys } from '../src/lib/key'
import { findMoves } from '../src/lib/moves'
import { flattenChords, parseSong } from '../src/lib/parser'
import { findVoicings } from '../src/lib/voicing'

interface Check {
  capability: string
  measure: string
  value: number
  unit: '%' | 'ms' | '' | ' chords' | ' of 6' | ' sets'
  threshold: number
  want: 'above' | 'below'
  note?: string
  skipped?: boolean
}

const checks: Check[] = []
const record = (c: Check) => checks.push(c)
const pct = (n: number, d: number) => (d === 0 ? 0 : (n / d) * 100)

/** Chord vocabulary wide enough to be awkward, not merely long. */
const VOCAB = [
  'C', 'Am', 'F', 'G7', 'Dm7', 'Bdim', 'Caug', 'Fmaj7', 'E7', 'A7sus4', 'Dsus2',
  'Bbm7b5', 'F#m', 'Ebmaj7', 'Abm', 'Gadd9', 'Am/G', 'D/F#', 'Cm6', 'Bsus4',
  'Eb6', 'A9', 'Emaj9', 'F#m7',
]

/** A sheet of n chords with placeholder words, in the shape people paste. */
function syntheticSheet(n: number): string {
  const lines: string[] = ['[Verse]']
  const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do'.split(' ')
  for (let i = 0; i < n; i += 4) {
    lines.push([0, 1, 2, 3].map((k) => VOCAB[(i + k) % VOCAB.length].padEnd(14)).join(''))
    lines.push(words.slice(i % 6, (i % 6) + 5).join(' '))
  }
  return lines.join('\n')
}

/** Input designed to break things rather than to be analysed. */
function hostileInputs(): [string, string][] {
  const NUL = String.fromCharCode(0)
  const BELL = String.fromCharCode(7)
  const RTL = String.fromCharCode(0x202e)
  const LONE_SURROGATE = String.fromCharCode(0xd800)
  return [
    ['empty', ''],
    ['whitespace only', '   \n\n\t  \n'],
    ['one letter', 'A'],
    ['prose, no chords', 'lorem ipsum dolor sit amet consectetur adipiscing elit'],
    ['control characters', `[Verse]${NUL}\n ${BELL} Am  F`],
    ['unicode soup', '[Verse]\n\u{1d11e} Am ♭♯ F ☃ G'],
    ['bidi override', `[Verse]\nAm ${RTL} F G C`],
    ['lone surrogate', `[Verse]\nAm ${LONE_SURROGATE} F`],
    ['unclosed brackets', '[Verse\n[Am F C G'],
    ['nested brackets', '[[[[Am]]]] [[F]] [C'],
    ['very long line', `[Verse]\n${'A'.repeat(200000)}`],
    ['very long token', `[Verse]\nAm ${'b'.repeat(50000)} F`],
    ['many blank lines', `[Verse]\n${'\n'.repeat(20000)}Am F`],
    ['tabs for alignment', '[Verse]\n\tAm\t\tF\t\tC'],
    ['crlf line endings', '[Verse]\r\nAm   F\r\nlorem ipsum dolor'],
    ['words that look like chords', 'Bad Cage Ace Dad Bead Beef Faded Ebb Added'],
    ['numbers only', '1 2 3 4 5 6 7 8 9 10'],
    ['deep repetition', `[Verse]\n${'Am F '.repeat(5000)}`],
  ]
}

/** 1. Does the parser get back what was written? */
function parserRecall() {
  let expected = 0
  let got = 0
  for (const n of [8, 40, 200]) {
    const sheet = syntheticSheet(n)
    expected += sheet
      .split('\n')
      .filter((l) => /^[A-G]/.test(l))
      .join(' ')
      .split(/\s+/)
      .filter(Boolean).length
    got += flattenChords(parseSong(sheet)).length
  }
  record({
    capability: 'Parser',
    measure: 'chords recovered from sheets it wrote itself',
    value: pct(got, expected),
    unit: '%',
    threshold: 99,
    want: 'above',
  })
}

/** 2. Nothing throws and nothing hangs, whatever goes in. */
function resilience() {
  const inputs = hostileInputs()
  let survived = 0
  let slowest = 0
  let slowestName = ''
  const failures: string[] = []
  for (const [name, input] of inputs) {
    const started = performance.now()
    try {
      const occ = flattenChords(parseSong(input))
      if (occ.length > 0) {
        const keys = detectKeys(occ)
        const chords = analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex))
        for (const c of chords.slice(0, 30))
          for (const l of LEVELS) explain(c, {}, l as Level)
      }
      survived += 1
    } catch (e) {
      failures.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)
    }
    const ms = performance.now() - started
    if (ms > slowest) {
      slowest = ms
      slowestName = name
    }
  }
  record({
    capability: 'Resilience',
    measure: 'hostile inputs handled without throwing',
    value: pct(survived, inputs.length),
    unit: '%',
    threshold: 100,
    want: 'above',
    note: failures.length ? failures.slice(0, 3).join(' | ') : undefined,
  })
  record({
    capability: 'Resilience',
    measure: `slowest hostile input (${slowestName})`,
    value: slowest,
    unit: 'ms',
    threshold: 3000,
    want: 'below',
  })
}

/** 3. How long does a real song take, end to end? */
function throughput() {
  const timings: string[] = []
  let at256 = 0
  for (const n of [16, 64, 256, 1024]) {
    const sheet = syntheticSheet(n)
    const started = performance.now()
    const occ = flattenChords(parseSong(sheet))
    const keys = detectKeys(occ)
    const chords = analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex))
    for (const c of chords) factsFor(c, {})
    const ms = performance.now() - started
    timings.push(`${n} chords ${ms.toFixed(0)}ms`)
    if (n === 256) at256 = ms
  }
  record({
    capability: 'Performance',
    measure: 'parse, detect, analyse and fact 256 chords',
    value: at256,
    unit: 'ms',
    threshold: 1500,
    want: 'below',
    note: timings.join('  ·  '),
  })
}

/** 4. Does every chord get an explanation, at every level? */
function explanationCoverage() {
  const occ = flattenChords(parseSong(syntheticSheet(120)))
  const keys = detectKeys(occ)
  const chords = analyseSong(occ, (o) => centreForSection(keys, o.sectionIndex))
  let empty = 0
  let total = 0
  let noFacts = 0
  for (const [i, c] of chords.entries()) {
    if (factsFor(c, {}).length === 0) noFacts += 1
    for (const l of LEVELS) {
      total += 1
      const e = explain(c, { next: chords[i + 1], prev: chords[i - 1] }, l as Level)
      if (e.points.length === 0 || !e.headline) empty += 1
    }
  }
  record({
    capability: 'Explanation',
    measure: 'chord and level pairs that say something',
    value: pct(total - empty, total),
    unit: '%',
    threshold: 100,
    want: 'above',
  })
  record({
    capability: 'Explanation',
    measure: 'chords the analyser has nothing to say about',
    value: noFacts,
    unit: ' chords',
    threshold: 0,
    want: 'below',
  })
}

/** 5. Is there a playable shape for every chord, in every tuning? */
function voicingCoverage() {
  let found = 0
  let asked = 0
  const gaps: string[] = []
  for (const t of TUNINGS)
    for (const sym of VOCAB) {
      const notes = Chord.get(sym).notes
      if (notes.length === 0) continue
      asked += 1
      if (findVoicings(tuningById(t.id), notes).length > 0) found += 1
      else gaps.push(`${t.id}/${sym}`)
    }
  record({
    capability: 'Fretboard',
    measure: 'chord and tuning pairs with a playable shape',
    value: pct(found, asked),
    unit: '%',
    threshold: 90,
    want: 'above',
    note: gaps.length ? `none for ${gaps.slice(0, 6).join(', ')}` : undefined,
  })
}

/** 6. Does the cross-song search answer the same in every key? */
function transpositionInvariance() {
  const IN_KEY: Record<string, string[]> = {
    C: ['C', 'G', 'Am', 'F'], Db: ['Db', 'Ab', 'Bbm', 'Gb'], D: ['D', 'A', 'Bm', 'G'],
    Eb: ['Eb', 'Bb', 'Cm', 'Ab'], E: ['E', 'B', 'C#m', 'A'], F: ['F', 'C', 'Dm', 'Bb'],
    'F#': ['F#', 'C#', 'D#m', 'B'], G: ['G', 'D', 'Em', 'C'], Ab: ['Ab', 'Eb', 'Fm', 'Db'],
    A: ['A', 'E', 'F#m', 'D'], Bb: ['Bb', 'F', 'Gm', 'Eb'], B: ['B', 'F#', 'G#m', 'E'],
  }
  const shapes = Object.entries(IN_KEY).map(([root, chords]) => {
    const occ = flattenChords(parseSong(`[Verse]\n${chords.join('   ')}`))
    const analysed = analyseSong(occ, () => ({ tonic: root, mode: 'ionian' as const }))
    return findMoves({ context: analysed.map((c) => c.romanNumeral), start: 0, length: 4 }, 40)
      .map((m) => m.song.title)
      .sort()
      .join('|')
  })
  const distinct = new Set(shapes).size
  record({
    capability: 'Cross-song search',
    measure: 'distinct answers for one progression in 12 keys',
    value: distinct,
    unit: ' sets',
    threshold: 1,
    want: 'below',
    note: distinct === 1 ? `${shapes[0] ? shapes[0].split('|').length : 0} matching songs` : 'not transposition invariant',
  })
}

/** 7. Does identification claim songs it has no business claiming? */
function identificationPrecision() {
  const generic = [
    ['C', 'G', 'Am', 'F'], ['Am', 'F', 'C', 'G'], ['C', 'Am', 'F', 'G'],
    ['D', 'A', 'Bm', 'G'], ['Em', 'C', 'G', 'D'], ['G', 'D', 'Em', 'C'],
  ]
  let claimed = 0
  const named: string[] = []
  for (const g of generic) {
    const hit = identifySong([...g, ...g, ...g])
    if (hit) {
      claimed += 1
      named.push(hit.title)
    }
  }
  record({
    capability: 'Song identification',
    measure: 'common four-chord loops it wrongly names',
    value: claimed,
    unit: ' of 6',
    threshold: 0,
    want: 'below',
    note: named.length ? named.join(', ') : undefined,
  })
}

/** 8. Key detection against human annotations, when the corpus is present. */
function keyDetection() {
  /*
    Through the adapter, not by reading the files here. RS200 stores Roman
    numerals against a declared key rather than chord letters — the first
    version of this check scanned for letters, found none, and scored zero out
    of zero. The adapter already renders numerals to symbols and is tested.
  */
  const songs = loadRS200()
  if (songs.length === 0) {
    record({
      capability: 'Key detection',
      measure: 'corpus not fetched -- run ./bench/fetch.sh',
      value: 0, unit: '', threshold: 0, want: 'below', skipped: true,
    })
    return
  }
  let agreed = 0
  let total = 0
  for (const song of songs.slice(0, 150)) {
    const symbols = song.events
      .map((e) => e.symbol)
      .filter((x): x is string => Boolean(x))
      .slice(0, 80)
    const declared = song.events.find((e) => e.key)?.key
    if (symbols.length < 10 || !declared) continue
    const occ = flattenChords(parseSong(`[Verse]\n${symbols.join('   ')}`))
    if (occ.length < 10) continue
    total += 1
    if (detectKeys(occ).home.tonic === declared.trim().split(/\s+/)[0]) agreed += 1
  }
  record(
    total === 0
      ? {
          capability: 'Key detection',
          measure: 'corpus present but nothing scorable came out of it',
          value: 0, unit: '%', threshold: 55, want: 'above',
          note: 'the adapter returned songs but none survived the filters',
        }
      : {
          capability: 'Key detection',
          measure: 'tonic agreeing with the annotated key',
          value: pct(agreed, total),
          unit: '%',
          threshold: 55,
          want: 'above',
          note: `${agreed} of ${total} songs -- bench/reports/ carries the full scoring`,
        },
  )
}

/**
 * 9. Modulation flags, per song.
 *
 * A gate on a number that was measured, believed to be fixable by raising a
 * threshold, and is not. 10.8% of corpus songs genuinely change key mid-song,
 * so an honest flag rate is around 0.15 per song; the detector produces about
 * 1.4, which is 18% precision seen from the other side.
 *
 * The margin cannot close that gap. Raising it to 0.50 finally reaches 0.33
 * flags per song and drops recall on the 95 annotated modulating songs from
 * 94% to 68% — it buys the number by refusing to flag real modulations. C and
 * G share six of seven notes, so a section leaning toward the dominant
 * outscores home without anything having changed, and no score margin
 * separates leaning from arriving. See D314.
 *
 * The ceiling is therefore set just above what is measured today. It exists to
 * stop this getting worse silently, not to claim it is good.
 */
function modulationRate() {
  const songs = loadRS200()
  if (songs.length === 0) {
    record({
      capability: 'Modulation',
      measure: 'corpus not fetched -- run ./bench/fetch.sh',
      value: 0, unit: '', threshold: 0, want: 'below', skipped: true,
    })
    return
  }
  const CHUNK = 8
  let flags = 0
  let scored = 0
  let modulating = 0
  let caught = 0
  for (const song of songs.slice(0, 150)) {
    const symbols = song.events
      .map((e) => e.symbol)
      .filter((x): x is string => Boolean(x))
      .slice(0, 80)
    if (symbols.length < 10) continue
    /*
      Fixed chunks, never the annotated key changes. Sectioning on the answer
      makes a song that never modulates impossible to flag and reports 100%
      precision, which is how this was first measured wrong.
    */
    const lines: string[] = []
    for (let i = 0; i < symbols.length; i += CHUNK) {
      lines.push(`[Section ${i / CHUNK + 1}]`)
      lines.push(symbols.slice(i, i + CHUNK).join('   '))
    }
    const occ = flattenChords(parseSong(lines.join('\n')))
    if (occ.length < 10) continue
    scored += 1
    const flagged = detectKeys(occ).sections.filter((x) => x.isModulation).length
    flags += flagged
    if (new Set(song.events.map((e) => e.key).filter(Boolean)).size > 1) {
      modulating += 1
      if (flagged > 0) caught += 1
    }
  }
  record({
    capability: 'Modulation',
    measure: 'sections flagged as a key change, per song',
    value: scored === 0 ? 0 : Number((flags / scored).toFixed(2)),
    unit: '/song',
    threshold: 1.5,
    want: 'below',
    note: `${caught} of ${modulating} annotated modulating songs caught; ~0.15/song would match the base rate`,
  })
}


/**
 * 10. The policy every browser is served, and what the one route refuses.
 *
 * Stage A: the app page is served `connect-src 'self'` — its own origin and
 * nothing else; CSP cannot name a path, so this is "distonic.app and no
 * other host" — and on that origin the automatic route, `/telemetry`, must
 * refuse a body that carries a sheet. Both are read off the wire from the
 * real handler on an ephemeral port: the header on five paths, with and
 * without a cookie; and a profile payload with a newline-separated chord
 * line smuggled under a key, which must come back 400 and leave no row.
 */
async function networkPolicy() {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { createServer } = await import('node:http')
  const tmp = mkdtempSync(join(tmpdir(), 'distonic-cap-'))
  process.env.HARMONY_ACCESS_DB = join(tmp, 'a.db')
  process.env.HARMONY_SESSION_KEY = join(tmp, 'k')
  process.env.HARMONY_SYNC_MASTER_KEY = join(tmp, 'm')
  process.env.HARMONY_TRAFFIC_KEY = join(tmp, 't')
  const access = await import('../server/access.mjs')
  await access.ready()
  const pastes = await import('../server/pastes.mjs')
  const { CSP, handler } = await import('../server/app.mjs')
  const server = createServer(handler(true))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  try {
    const id = (await access.mintSilent('capability-check'))!
    const cookie = `${access.cookieName()}=${await access.issueCookie(id)}`
    const paths = ['/', '/index.html', '/assets/anything.js', '/robots.txt', '/.well-known/security.txt']
    const directives = Object.fromEntries(CSP.split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]))
    const selfOnly = directives['connect-src']?.join(' ') === "'self'"
    let ok = 0
    for (const path of paths) {
      for (const jar of [cookie, '']) {
        const r = await fetch(base + path, { headers: jar ? { cookie: jar, accept: 'text/html' } : { accept: 'text/html' }, redirect: 'manual' })
        if (r.headers.get('content-security-policy') === CSP && selfOnly) ok += 1
      }
    }
    record({
      capability: 'Network policy',
      measure: "responses served connect-src 'self' and no other source",
      value: pct(ok, paths.length * 2),
      unit: '%',
      threshold: 99.9,
      want: 'above',
      note: selfOnly ? 'own origin only; CSP cannot name a path, the route does the rest' : 'FAIL: connect-src is not exactly self',
    })

    // The route: a profile with a chord line hidden under a key must be refused whole.
    const profile = { kind: 'analysis', profile: { chords: 4, sections: 1, lines: 2, format: 'ug' }, timings: { analyse: 2 }, key: 'A minor', confidence: 0.5, locale: 'en' }
    const smuggled = [
      { ...profile, key: 'Am F C G\nDm E7 Am' },
      { ...profile, profile: { ...profile.profile, note: '[Verse]\nC G Am F' } },
      { ...profile, timings: { analyse: 2, sheet: 'lorem\nD  A  Bm  G\nipsum' } },
      { ...profile, sheet: 'anything' },
    ]
    let refused = 0
    for (const body of smuggled) {
      const r = await fetch(base + '/telemetry', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body) })
      if (r.status === 400) refused += 1
    }
    const clean = await fetch(base + '/telemetry', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(profile) })
    const rows = await pastes.pastes(50, id)
    record({
      capability: 'Network policy',
      measure: '/telemetry payloads carrying a chord line refused',
      value: pct(refused, smuggled.length),
      unit: '%',
      threshold: 99.9,
      want: 'above',
      note: clean.status === 204 && rows.length === 1 && rows[0].sheet_hash === null ? 'a clean profile is taken, with no sheet stored' : `FAIL: clean profile answered ${clean.status}, ${rows.length} row(s)`,
    })

    // The gallery (phase 71), the same gate inverted: a line of words among
    // chord lines must be refused whole, and a chords-only chart taken.
    const chords = '[Verse]\nAm F C G\nAm F C G\n[Chorus]\nF G Am Am'
    const worded = [
      { title: 'Gate', artist: 'Chart', chords: chords + '\nlorem ipsum dolor sit amet', key: null },
      { title: 'Gate', artist: 'Chart', chords: '[Verse]\nAm F Bad G\nF G Am Am', key: null },
      { title: 'Gate', artist: 'Chart', chords: '[Am]lorem [F]ipsum [C]dolor [G]sit', key: null },
      { title: 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt', artist: null, chords, key: null },
    ]
    let wordsRefused = 0
    for (const body of worded) {
      const r = await fetch(base + '/g', { method: 'POST', headers: { cookie, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.250' }, body: JSON.stringify(body) })
      if (r.status === 400) wordsRefused += 1
    }
    const taken = await fetch(base + '/g', { method: 'POST', headers: { cookie, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.250' }, body: JSON.stringify({ title: 'Gate Chart', artist: 'Capability', chords, key: null }) })
    const entryId = taken.status === 201 || taken.status === 200 ? ((await taken.json()) as { id: string }).id : null
    record({
      capability: 'Network policy',
      measure: '/g charts carrying a line of words refused',
      value: pct(wordsRefused, worded.length),
      unit: '%',
      threshold: 99.9,
      want: 'above',
      note: entryId ? 'a chords-only chart is taken' : `FAIL: chords-only chart answered ${taken.status}`,
    })

    // Findable where meant to be and nowhere else: a private share keeps noindex, a gallery page does not.
    const robotsOn = (await fetch(base + '/s/abcdefgh', { headers: { accept: 'text/html' } })).headers.get('x-robots-tag') ?? ''
    const robotsOff = entryId ? (await fetch(base + `/g/${entryId}`, { headers: { accept: 'text/html' } })).headers.get('x-robots-tag') : 'unknown'
    const front = (await fetch(base + '/', { headers: { accept: 'text/html' } })).headers.get('x-robots-tag')
    const right = [robotsOn.includes('noindex'), robotsOff === null, front === null]
    record({
      capability: 'Network policy',
      measure: 'noindex on private shares and not on the gallery or the front door',
      value: pct(right.filter(Boolean).length, right.length),
      unit: '%',
      threshold: 99.9,
      want: 'above',
      note: right.every(Boolean) ? '/s/ noindex; /g/ and / indexable' : `FAIL: /s/ "${robotsOn}", /g/ "${robotsOff}", / "${front}"`,
    })
  } finally {
    await new Promise<void>((r) => server.close(() => r()))
    rmSync(tmp, { recursive: true, force: true })
  }
}


parserRecall()
resilience()
throughput()
explanationCoverage()
voicingCoverage()
transpositionInvariance()
identificationPrecision()
keyDetection()
modulationRate()
await networkPolicy()

const W = [20, 48, 12]
let failed = 0
console.log('\n  ' + 'CAPABILITY'.padEnd(W[0]) + 'MEASURE'.padEnd(W[1]) + 'RESULT'.padEnd(W[2]) + 'GATE')
console.log('  ' + '-'.repeat(W[0] + W[1] + W[2] + 6))
for (const c of checks) {
  const ok = c.skipped || (c.want === 'above' ? c.value >= c.threshold : c.value <= c.threshold)
  if (!ok) failed += 1
  const shown =
    c.unit === '%' || c.unit === 'ms' ? c.value.toFixed(1) + c.unit : `${c.value}${c.unit}`
  console.log(
    '  ' + c.capability.padEnd(W[0]) + c.measure.slice(0, W[1] - 2).padEnd(W[1]) +
      shown.padEnd(W[2]) + (c.skipped ? 'skip' : ok ? 'pass' : 'FAIL'),
  )
  if (c.note) console.log('  ' + ' '.repeat(W[0]) + '  ' + c.note)
}
console.log()
if (failed > 0) {
  console.error(`  ${failed} capability check${failed === 1 ? '' : 's'} below threshold.\n`)
  process.exit(1)
}
console.log('  All capability checks within threshold.\n')
