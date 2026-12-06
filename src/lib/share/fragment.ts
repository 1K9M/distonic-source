/**
 * The long share link's fragment, `#s=1.<payload>`: the sheet, the title,
 * any hand-set key and the flight to open on, as JSON, deflated, base64url.
 * Compressed and encoded — not encrypted: anyone holding the link can read
 * the song.
 *
 * Split out of `index.ts` (integration I6) unchanged, so that something
 * with no browser address — the MCP Worker's "Open in Distonic" — writes
 * exactly the links the app's Share button writes and its decoder reads.
 * Nothing here touches `location`, `history` or the network; it runs
 * wherever CompressionStream does (browsers, Node, workerd).
 */

import { TEMPO_MAX, TEMPO_MIN } from '../loop'
import { MODES, type ModeName, type TonalCentre } from '../types'

export interface Shared {
  sheet: string
  title?: string
  centre?: TonalCentre
  /** Open on the chord flight, in this frame, at this pace (flag `flight`). Old links have none and open as they always did. */
  flight?: SharedFlight
}

export interface SharedFlight {
  format: 'portrait' | 'square'
  bpm: number
}

const VERSION = '1'
/** The fragment's name: `#s=<value>`. */
export const FRAGMENT_PARAM = 's'
/** Bigger than any sheet the app accepts (200k chars), smaller than what a URL bar refuses. */
export const MAX_PAYLOAD = 64 * 1024

// ------------------------------------------------------------ encoding ---

export const b64url = (u: Uint8Array) =>
  btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const unb64url = (s: string) => {
  const b = s.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b + '='.repeat((4 - (b.length % 4)) % 4)), (c) => c.charCodeAt(0))
}

export const bs = (u: Uint8Array): ArrayBuffer => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer

async function pump(readable: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = []
  let total = 0
  const r = readable.getReader()
  for (;;) {
    const { done, value } = await r.read()
    if (done) break
    total += value.length
    if (total > MAX_PAYLOAD * 8) throw new Error('too large')
    parts.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

export async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('deflate-raw')
  const w = cs.writable.getWriter()
  void w.write(bs(bytes))
  void w.close()
  return pump(cs.readable)
}

export async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw')
  const w = ds.writable.getWriter()
  w.write(bs(bytes)).catch(() => {})
  w.close().catch(() => {})
  return pump(ds.readable)
}

/** Only the fields a link carries, in a fixed order. */
export function bodyOf(s: Shared): Shared {
  const body: Shared = { sheet: s.sheet }
  if (s.title) body.title = s.title
  if (s.centre) body.centre = s.centre
  if (s.flight) body.flight = { format: s.flight.format, bpm: s.flight.bpm }
  return body
}

/** The fragment value, `1.<payload>`, or null when the sheet is too long to be a link. */
export async function encodeShare(s: Shared): Promise<string | null> {
  const body = bodyOf(s)
  const payload = b64url(await deflate(new TextEncoder().encode(JSON.stringify(body))))
  return payload.length > MAX_PAYLOAD ? null : `${VERSION}.${payload}`
}

/** What a fragment value carries, or null for anything that is not one of ours. */
export async function decodeShare(value: string): Promise<Shared | null> {
  const dot = value.indexOf('.')
  if (dot < 0 || value.slice(0, dot) !== VERSION) return null
  const payload = value.slice(dot + 1)
  if (payload.length === 0 || payload.length > MAX_PAYLOAD || !/^[A-Za-z0-9_-]+$/.test(payload)) return null
  try {
    return wellFormed(JSON.parse(new TextDecoder().decode(await inflate(unb64url(payload)))))
  } catch {
    return null
  }
}

/** The shape check both link kinds share: a sheet, maybe a title, maybe a real key, maybe a flight to open on. */
export function wellFormed(raw: unknown): Shared | null {
  try {
    const r = raw as Partial<Shared>
    if (!r || typeof r !== 'object' || typeof r.sheet !== 'string' || !r.sheet.trim()) return null
    const out: Shared = { sheet: r.sheet.slice(0, 200_000) }
    if (typeof r.title === 'string' && r.title.trim()) out.title = r.title.slice(0, 500)
    const c = r.centre
    if (c && typeof c === 'object' && typeof c.tonic === 'string' && /^[A-G][#b]?$/.test(c.tonic) && (MODES as readonly string[]).includes(String(c.mode)))
      out.centre = { tonic: c.tonic, mode: c.mode as ModeName }
    const f = r.flight
    if (f && typeof f === 'object' && (f.format === 'portrait' || f.format === 'square') && Number.isInteger(f.bpm) && f.bpm >= TEMPO_MIN && f.bpm <= TEMPO_MAX)
      out.flight = { format: f.format, bpm: f.bpm }
    return out
  } catch {
    return null
  }
}
