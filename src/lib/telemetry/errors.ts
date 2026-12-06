/**
 * Client errors without content (D533): what broke, where in the bundle, on
 * which build and which kind of page — never what the person was doing.
 *
 * An error's message is the one part of it that can carry what was pasted
 * (`Cannot read "Am7" of undefined`, a lyric line in a parse error), and a
 * URL can carry a gallery id or a query. So neither is sent. What is:
 *
 *   source  'error' | 'rejection' — which global event fired
 *   name    the error's class name (TypeError, RangeError…), or one of
 *           ScriptError / Thrown<Type> when there is no Error object
 *   frames  up to five `basename.js:line:col`, the bundle file's last path
 *           segment only — no host, no directory, no query, no function name
 *   build   the build id baked in at build time (vite.config.ts)
 *   route   the page's template from a closed list (/g/:id, never the id)
 *
 * The browser family is not in the payload: the server reads it from the
 * request's own User-Agent header, family only (pastes.mjs uaFamily).
 *
 * This file is shared: the page builds the payload with `errorReport`, the
 * server (server/errors.mjs) validates it with `shapeClientError`, so the two
 * cannot drift. It imports nothing — it ships in the main bundle.
 */

export const ROUTES = ['/', '/g', '/g/:id', '/g/requests', '/s/:id', '/learn', '/learn/:concept', '/about', 'other'] as const
export type Route = (typeof ROUTES)[number]

export interface ClientErrorReport {
  kind: 'error'
  source: 'error' | 'rejection'
  name: string
  frames: string[]
  build: string
  route: Route
}

/** At most this many reports leave one page load, however often it throws. */
export const MAX_PER_LOAD = 3
export const MAX_FRAMES = 5
/** The server refuses a body larger than this; the page never builds one. */
export const MAX_ERROR_BYTES = 1024

const NAME = /^[A-Za-z][A-Za-z0-9_$]{0,39}$/
const FRAME = /^[A-Za-z0-9_.-]{1,80}\.m?js:\d{1,7}:\d{1,7}$/
const BUILD = /^[a-z0-9]{1,16}$/
/** A script URL's last segment and its position, in V8's and in Safari/Firefox's stack format. */
const STACK_FRAME = /([A-Za-z0-9_.-]{1,80}\.m?js)(?:\?[^\s:()]*)?:(\d{1,7}):(\d{1,7})/

/** The page's address as a template from the closed list. Nothing of the id, the slug or the query. */
export function routeTemplate(pathname: string): Route {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (p === '/' || p === '/index.html') return '/'
  if (p === '/g') return '/g'
  if (p === '/g/requests') return '/g/requests'
  if (/^\/g\/[^/]+(\/[^/]+)?$/.test(p)) return '/g/:id'
  if (/^\/s\/[^/]+$/.test(p)) return '/s/:id'
  if (p === '/learn') return '/learn'
  if (/^\/learn\/[^/]+$/.test(p)) return '/learn/:concept'
  if (p === '/about') return '/about'
  return 'other'
}

/**
 * The stack reduced to `basename.js:line:col`. The message is cut out of the
 * stack first (V8 repeats it on the first line), then only the frame pattern
 * is read from what is left — so no message text survives even if it looked
 * like a frame.
 */
export function scrubFrames(stack: unknown, message: unknown = ''): string[] {
  if (typeof stack !== 'string' || !stack) return []
  let rest = stack.slice(0, 8000)
  if (typeof message === 'string' && message) rest = rest.split(message).join('')
  const out: string[] = []
  for (const line of rest.split('\n')) {
    const m = STACK_FRAME.exec(line)
    if (!m) continue
    const frame = `${m[1]}:${m[2]}:${m[3]}`
    if (FRAME.test(frame)) out.push(frame)
    if (out.length === MAX_FRAMES) break
  }
  return out
}

/** The last path segment of a script URL, with its line and column; null when it is not one. */
function frameOf(filename: unknown, line: unknown, col: unknown): string | null {
  if (typeof filename !== 'string') return null
  const base = filename.split(/[?#]/)[0].split('/').pop() ?? ''
  const frame = `${base}:${Number(line) || 0}:${Number(col) || 0}`
  return FRAME.test(frame) ? frame : null
}

function nameOf(thrown: unknown): string {
  if (thrown instanceof Error || (thrown && typeof thrown === 'object' && 'stack' in thrown && 'name' in thrown)) {
    const n = (thrown as { name?: unknown }).name
    return typeof n === 'string' && NAME.test(n) ? n : 'Error'
  }
  if (thrown === null) return 'ThrownNull'
  const t = typeof thrown
  return `Thrown${t[0].toUpperCase()}${t.slice(1)}`
}

/**
 * The report for one thrown value, or null. `where` is the ErrorEvent's
 * file/line/col when the event has no Error object (a cross-origin "Script
 * error.", or a throw of a non-Error) — used only as a frame.
 */
export function errorReport(
  source: 'error' | 'rejection',
  thrown: unknown,
  build: string,
  pathname: string,
  where?: { filename?: unknown; lineno?: unknown; colno?: unknown },
): ClientErrorReport {
  const isError = thrown !== null && typeof thrown === 'object' && 'stack' in thrown
  let frames = isError ? scrubFrames((thrown as { stack?: unknown }).stack, (thrown as { message?: unknown }).message) : []
  if (frames.length === 0 && where) {
    const f = frameOf(where.filename, where.lineno, where.colno)
    if (f) frames = [f]
  }
  const name = source === 'error' && thrown === undefined ? 'ScriptError' : nameOf(thrown)
  return { kind: 'error', source, name, frames, build: BUILD.test(build) ? build : 'dev', route: routeTemplate(pathname) }
}

/**
 * The server's check (server/errors.mjs): exactly the six keys, each from
 * its closed form, or null. Anything else — a message, a URL, an extra key —
 * refuses the whole body.
 */
export function shapeClientError(body: unknown): Omit<ClientErrorReport, 'kind'> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  const b = body as Record<string, unknown>
  const keys = ['kind', 'source', 'name', 'frames', 'build', 'route']
  if (Object.keys(b).length !== keys.length || !keys.every((k) => Object.hasOwn(b, k))) return null
  if (b.kind !== 'error') return null
  if (b.source !== 'error' && b.source !== 'rejection') return null
  if (typeof b.name !== 'string' || !NAME.test(b.name)) return null
  if (!Array.isArray(b.frames) || b.frames.length > MAX_FRAMES || !b.frames.every((f) => typeof f === 'string' && FRAME.test(f))) return null
  if (typeof b.build !== 'string' || !BUILD.test(b.build)) return null
  if (typeof b.route !== 'string' || !(ROUTES as readonly string[]).includes(b.route)) return null
  return { source: b.source, name: b.name, frames: [...(b.frames as string[])], build: b.build, route: b.route as Route }
}

/**
 * Wire the two global events once. At most MAX_PER_LOAD reports per page
 * load, and the same (name, first frame) only once. Never throws into the page.
 */
let wired = false
export function watchForErrors(build: string, send: (r: ClientErrorReport) => void, target: Window = window): void {
  if (wired || typeof target === 'undefined') return
  wired = true
  let left = MAX_PER_LOAD
  const seen = new Set<string>()
  const report = (source: 'error' | 'rejection', thrown: unknown, where?: ErrorEvent) => {
    try {
      if (left <= 0) return
      const r = errorReport(source, thrown, build, target.location.pathname, where)
      const key = `${r.name}|${r.frames[0] ?? ''}`
      if (seen.has(key)) return
      seen.add(key)
      left -= 1
      send(r)
    } catch {
      /* reporting must never be the second error */
    }
  }
  target.addEventListener('error', (ev) => report('error', (ev as ErrorEvent).error, ev as ErrorEvent))
  target.addEventListener('unhandledrejection', (ev) => report('rejection', (ev as PromiseRejectionEvent).reason))
}

/** For tests: forget the wiring. */
export function resetErrorWatch(): void {
  wired = false
}
