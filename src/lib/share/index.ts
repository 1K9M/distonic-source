/**
 * "Share this analysis" — a link to this page with the song in it.
 *
 * Two shapes of link, one rule: the server never holds anything it can read.
 *
 * The short one, `distonic.app/s/<id>#<key>`: the payload is encrypted here
 * under a fresh AES-128-GCM key, the ciphertext is posted to `/s` and comes
 * back as an eight-character id, and the key goes in the fragment — which a
 * browser never sends to any server. Opening the link fetches the
 * ciphertext by id and decrypts it with the key from its own address.
 *
 * The long one, `distonic.app/#s=1.<payload>`: the whole song in the
 * fragment, no server at all. It is what the button falls back to when the
 * post fails — offline, refused — so sharing always works; and it is what
 * shipped first (D366).
 *
 * The payload in both is the sheet, the title and any hand-set key, as JSON,
 * deflated, base64url — and, with flag `flight`, how to show it: the chord
 * flight in the sender's frame and pace, so the link opens on the reel.
 *
 * This reverses D32 (2026-09-15, D366), which forbade any URL carrying
 * pasted content because a URL lands in history and chat logs. That is
 * exactly where a share is meant to land; the owner decided the trade. What
 * D32 was protecting against is still enforced: the app itself never writes
 * a sheet into the address bar (assigning the hash, and the history API,
 * stay banned by guardrails.test.ts) — a link exists only because someone
 * pressed Share, and it is handed to them, not navigated to.
 *
 * Leaves through the phone's share sheet where there is one (`navigator.
 * share` hands a URL to another app; it is not a network request) and the
 * clipboard everywhere else.
 */

import { TEMPO_DEFAULT, TEMPO_MAX, TEMPO_MIN } from '../loop'
import { b64url, bodyOf, bs, decodeShare, deflate, encodeShare, inflate, MAX_PAYLOAD, unb64url, wellFormed, type Shared, type SharedFlight } from './fragment'
import { type ShareTransport, httpShareTransport } from './transport'

// The fragment itself (encode, decode, the shape check) is `fragment.ts`:
// no browser address, so the MCP Worker's "Open in Distonic" (integration
// I6) builds the same links the Share button does.
export { decodeShare, encodeShare, FRAGMENT_PARAM, type Shared, type SharedFlight } from './fragment'

// ----------------------------------------------------------- long links ---

/** The long link: this origin, the root, the fragment. Read, never assigned. */
export function shareUrl(fragment: string): string {
  return `${location.origin}/#s=${fragment}`
}

// ------------------------------------------------- a gallery page's flight ---

/**
 * A gallery page is public chords already, so its link carries the flight in
 * the query, plainly: `/g/<id>?flight=square&bpm=120` (D493). The server
 * routes by path and ignores it; the page reads it, never writes it.
 */
export function withFlight(url: string, f: SharedFlight | undefined): string {
  if (!f) return url
  // Plain string work: the share directory builds no URL objects (guardrails.test.ts).
  const hash = url.indexOf('#')
  const [base, frag] = hash < 0 ? [url, ''] : [url.slice(0, hash), url.slice(hash)]
  const q = base.indexOf('?')
  const path = q < 0 ? base : base.slice(0, q)
  const params = (q < 0 ? [] : base.slice(q + 1).split('&')).filter((p) => p && !/^(flight|bpm)=/.test(p))
  return `${path}?${[...params, `flight=${f.format}`, `bpm=${f.bpm}`].join('&')}${frag}`
}

/** The flight a gallery address asks to open on, or null. */
export function flightInAddress(search: string = location.search): SharedFlight | null {
  const q = new URLSearchParams(search)
  const format = q.get('flight')
  const bpm = Number(q.get('bpm'))
  if (format !== 'portrait' && format !== 'square') return null
  return { format, bpm: Number.isInteger(bpm) && bpm >= TEMPO_MIN && bpm <= TEMPO_MAX ? bpm : TEMPO_DEFAULT }
}

// ---------------------------------------------------------- short links ---

const ID = /^[a-km-zA-HJ-NP-Z2-9]{8}$/
const KEY = /^[A-Za-z0-9_-]{22}$/

/** Ciphertext for the server: 12-byte IV then AES-128-GCM of the deflated JSON. */
async function seal(s: Shared): Promise<{ blob: Uint8Array; key: string } | null> {
  const body = bodyOf(s)
  const plain = await deflate(new TextEncoder().encode(JSON.stringify(body)))
  if (plain.length > MAX_PAYLOAD) return null
  const raw = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bs(plain)))
  const blob = new Uint8Array(12 + ct.length)
  blob.set(iv, 0)
  blob.set(ct, 12)
  return { blob, key: b64url(raw) }
}

async function open(blob: Uint8Array, keyText: string): Promise<Shared | null> {
  try {
    const key = await crypto.subtle.importKey('raw', bs(unb64url(keyText)), 'AES-GCM', false, ['decrypt'])
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bs(blob.subarray(0, 12)) }, key, bs(blob.subarray(12)))
    return wellFormed(JSON.parse(new TextDecoder().decode(await inflate(new Uint8Array(plain)))))
  } catch {
    return null
  }
}

/**
 * The short link, or the long one when the server would not take it. Null
 * only when the song is too long for either.
 */
export async function makeLink(s: Shared, transport: ShareTransport = httpShareTransport()): Promise<string | null> {
  const sealed = await seal(s)
  if (!sealed) return null
  const id = await transport.put(sealed.blob)
  if (id && ID.test(id)) return `${location.origin}/s/${id}#${sealed.key}`
  const fragment = await encodeShare(s)
  return fragment ? shareUrl(fragment) : null
}

/** What the address says when the page opened: a short link, a long one, or nothing. */
export function sharedInAddress(): { id: string; key: string } | { fragment: string } | null {
  const short = /^\/s\/([a-km-zA-HJ-NP-Z2-9]{8})$/.exec(location.pathname)
  if (short) {
    const key = location.hash.slice(1)
    return KEY.test(key) ? { id: short[1], key } : null
  }
  const long = /^#s=([A-Za-z0-9_.-]+)$/.exec(location.hash)
  return long ? { fragment: long[1] } : null
}

/** The song a link carries, fetched and decrypted or decoded; null when it is gone or not ours. */
export async function openShared(
  found: NonNullable<ReturnType<typeof sharedInAddress>>,
  transport: ShareTransport = httpShareTransport(),
): Promise<Shared | null> {
  if ('fragment' in found) return decodeShare(found.fragment)
  const blob = await transport.get(found.id)
  return blob ? open(blob, found.key) : null
}

// -------------------------------------------------------------- sending ---

export type ShareOutcome = 'shared' | 'copied' | 'failed' | 'too-long'

/**
 * Share sheet first, clipboard second. A dismissed share sheet is an
 * AbortError and counts as done — the person changed their mind, which is
 * not a failure to report. Clipboard needs a secure context and permission.
 */
export async function shareLink(url: string, title: string): Promise<ShareOutcome> {
  const nav = navigator as Navigator & { share?: (d: { title: string; url: string }) => Promise<void> }
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title, url })
      return 'shared'
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'shared'
      /* not supported here — fall through to the clipboard */
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'failed'
  }
}
