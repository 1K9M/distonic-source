import { afterEach, describe, expect, it } from 'vitest'
import { type ClientErrorReport, MAX_ERROR_BYTES, MAX_PER_LOAD, errorReport, resetErrorWatch, routeTemplate, scrubFrames, shapeClientError, watchForErrors } from '../errors'

/*
  D533: a client error leaves the browser as its class, bundle frames, build
  and page template. The message never does — it is where a pasted sheet
  ends up when code throws over it — and neither does any URL.
*/

// Chord-sheet-like text and lorem ipsum: never lyrics in this repository.
const PASTED = '[Verse]\nAm7    Fmaj7     C/G     G7sus4\nlorem ipsum dolor sit amet'
const SECRET_ID = 'r7pNGKKk'

function thrownOver(paste: string): Error {
  const e = new TypeError(`Cannot read properties of undefined (reading '${paste}')`)
  // A V8 stack: the message repeated on line one, then frames with hosts, paths and a query string.
  e.stack = [
    `TypeError: ${e.message}`,
    `    at parseLine (https://distonic.app/assets/index-B4xYz9Qa.js:12:3456)`,
    `    at https://distonic.app/assets/parser-Cq1.js?v=${SECRET_ID}&sheet=Am7:7:89`,
    `    at Array.map (<anonymous>)`,
    `    at render (https://distonic.app/g/${SECRET_ID}/lorem-ipsum/assets/x-1.mjs:1:2)`,
  ].join('\n')
  return e
}

const payloadText = (r: ClientErrorReport) => JSON.stringify(r)

describe('the error payload carries no content', () => {
  it('never carries a pasted-chord-like message, the URL, the host, the query or the id', () => {
    const r = errorReport('error', thrownOver(PASTED), 'abc123', `/g/${SECRET_ID}/lorem-ipsum`)
    const json = payloadText(r)
    for (const piece of ['Am7', 'Fmaj7', 'C/G', 'G7sus4', '[Verse]', 'lorem', 'ipsum', 'Cannot read', SECRET_ID, 'distonic.app', 'https', '?v=', 'sheet=', 'parseLine', 'render'])
      expect(json, piece).not.toContain(piece)
    expect(r).toEqual({
      kind: 'error',
      source: 'error',
      name: 'TypeError',
      frames: ['index-B4xYz9Qa.js:12:3456', 'parser-Cq1.js:7:89', 'x-1.mjs:1:2'],
      build: 'abc123',
      route: '/g/:id',
    })
    expect(new TextEncoder().encode(json).length).toBeLessThan(MAX_ERROR_BYTES)
    expect(shapeClientError(r)).not.toBeNull()
  })

  it('drops a message that itself looks like a stack frame', () => {
    const e = new Error('Am7-lorem.js:1:1')
    e.stack = `Error: Am7-lorem.js:1:1\n    at f (https://distonic.app/assets/index-a.js:2:3)`
    expect(scrubFrames(e.stack, e.message)).toEqual(['index-a.js:2:3'])
  })

  it('reads Safari and Firefox stacks, and keeps at most five frames', () => {
    const stack = Array.from({ length: 9 }, (_, i) => `fn${i}@https://distonic.app/assets/index-a.js:${i + 1}:${i + 2}`).join('\n')
    expect(scrubFrames(stack)).toEqual(['index-a.js:1:2', 'index-a.js:2:3', 'index-a.js:3:4', 'index-a.js:4:5', 'index-a.js:5:6'])
  })

  it('names what is not an Error by its type only, and never sends its value', () => {
    const r = errorReport('rejection', PASTED, 'abc', '/')
    expect(r.name).toBe('ThrownString')
    expect(r.frames).toEqual([])
    expect(payloadText(r)).not.toContain('Am7')
    expect(errorReport('rejection', { chords: PASTED }, 'abc', '/').name).toBe('ThrownObject')
    expect(errorReport('rejection', null, 'abc', '/').name).toBe('ThrownNull')
  })

  it('a cross-origin "Script error." has a name and at most the file position', () => {
    const r = errorReport('error', undefined, 'abc', '/learn', { filename: `https://distonic.app/assets/index-a.js?x=${SECRET_ID}`, lineno: 3, colno: 4 })
    expect(r).toMatchObject({ name: 'ScriptError', frames: ['index-a.js:3:4'], route: '/learn' })
  })

  it('a custom error name outside the identifier form is just Error; a bad build is dev', () => {
    const e = new Error('x')
    e.name = 'Am7 lorem ipsum'
    expect(errorReport('error', e, 'NOT A BUILD', '/').name).toBe('Error')
    expect(errorReport('error', e, 'NOT A BUILD', '/').build).toBe('dev')
  })
})

describe('the route is a template', () => {
  it.each([
    ['/', '/'],
    ['/index.html', '/'],
    ['/g', '/g'],
    ['/g/', '/g'],
    ['/g/requests', '/g/requests'],
    [`/g/${SECRET_ID}`, '/g/:id'],
    [`/g/${SECRET_ID}/lorem-ipsum`, '/g/:id'],
    ['/s/AbCdEf12', '/s/:id'],
    ['/learn', '/learn'],
    ['/learn/four-chord-loop', '/learn/:concept'],
    ['/about', '/about'],
    ['/lorem/ipsum/dolor', 'other'],
  ])('%s → %s', (path, route) => expect(routeTemplate(path)).toBe(route))
})

describe('the server takes exactly the schema', () => {
  const ok = { kind: 'error', source: 'error', name: 'TypeError', frames: ['index-a.js:1:2'], build: 'abc', route: '/' }
  it('accepts the closed form', () => expect(shapeClientError(ok)).toEqual({ source: 'error', name: 'TypeError', frames: ['index-a.js:1:2'], build: 'abc', route: '/' }))
  it('refuses a message, a URL, an extra key, a free-text name or a raw route', () => {
    const bad: unknown[] = [
      { ...ok, message: 'x' },
      { ...ok, frames: ['https://distonic.app/assets/index-a.js:1:2'] },
      { ...ok, frames: ['Am7 F C G'] },
      { ...ok, frames: Array(6).fill('index-a.js:1:2') },
      { ...ok, name: 'Am7 lorem' },
      { ...ok, route: `/g/${SECRET_ID}` },
      { ...ok, build: 'ABC DEF' },
      { ...ok, source: 'console' },
      { ...ok, kind: 'crash' },
      (({ build: _b, ...rest }) => rest)(ok),
      [ok],
      'TypeError',
      null,
    ]
    for (const b of bad) expect(shapeClientError(b), JSON.stringify(b)).toBeNull()
  })
})

describe('the handler', () => {
  afterEach(() => resetErrorWatch())

  it(`sends at most ${MAX_PER_LOAD} reports per page load, each distinct error once`, () => {
    const sent: ClientErrorReport[] = []
    watchForErrors('abc', (r) => sent.push(r))
    const fire = (e: unknown) => window.dispatchEvent(new ErrorEvent('error', { error: e, message: String(e) }))
    const same = thrownOver(PASTED)
    fire(same)
    fire(same)
    for (let i = 0; i < 10; i++) {
      const e = new RangeError(PASTED)
      e.stack = `RangeError: ${PASTED}\n    at f (https://distonic.app/assets/index-a.js:${i + 1}:1)`
      fire(e)
    }
    expect(sent).toHaveLength(MAX_PER_LOAD)
    expect(sent[0].name).toBe('TypeError')
    for (const r of sent) {
      expect(payloadText(r)).not.toContain('Am7')
      expect(payloadText(r)).not.toContain('lorem')
      expect(shapeClientError(r)).not.toBeNull()
    }
  })

  it('reports an unhandled rejection, and a sender that throws is not the page\'s problem', () => {
    const sent: ClientErrorReport[] = []
    watchForErrors('abc', (r) => {
      sent.push(r)
      throw new Error('offline')
    })
    const ev = new Event('unhandledrejection') as Event & { reason?: unknown }
    ev.reason = new SyntaxError(PASTED)
    expect(() => window.dispatchEvent(ev)).not.toThrow()
    expect(sent[0]).toMatchObject({ source: 'rejection', name: 'SyntaxError' })
    expect(payloadText(sent[0])).not.toContain('Am7')
  })
})
