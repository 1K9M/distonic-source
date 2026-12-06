/**
 * The library, sealed before it leaves the device.
 *
 * WebCrypto only. AES-256-GCM under a data key the server hands to a browser
 * that has signed in by email link (ADR-012); the key is imported
 * non-extractable, so the browser will use it and will not give it back.
 * Nothing here touches the network or localStorage; it turns objects into
 * envelopes and back.
 *
 * What is authenticated: the ciphertext and the small header — the version
 * and the encoding — as additional authenticated data, so a blob cannot be
 * re-labelled into a different format and still open.
 *
 * The plaintext is deflated before encryption — a thousand sheets is over the
 * server's cap as JSON and well under it compressed — and inflated after
 * decryption with a hard ceiling, so a hostile blob cannot ask for memory.
 */

const subtle = () => crypto.subtle

/** Inflated plaintext above this is a bad blob, not a big library. */
export const MAX_PLAINTEXT_BYTES = 16 * 1024 * 1024

export type CryptoFailure = 'tampered' | 'bad-envelope' | 'too-large'

export class SyncCryptoError extends Error {
  readonly kind: CryptoFailure
  constructor(kind: CryptoFailure, message?: string) {
    super(message ?? kind)
    this.name = 'SyncCryptoError'
    this.kind = kind
  }
}

/** What `PUT /sync` sends. Both byte fields are base64. */
export interface Envelope {
  v: 2
  enc: 'deflate-raw'
  iv: string
  ct: string
}

export type Header = Pick<Envelope, 'v' | 'enc'>

/** The one header there is. Everything sealed today carries it. */
export const HEADER: Header = { v: 2, enc: 'deflate-raw' }

// ----------------------------------------------------------------- bytes ---

const enc = new TextEncoder()
const dec = new TextDecoder()

export const b64 = (bytes: Uint8Array): string => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

export const unb64 = (s: string): Uint8Array => {
  if (typeof s !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new SyncCryptoError('bad-envelope')
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

const random = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n))

/**
 * WebCrypto wants a `BufferSource`, and a `Uint8Array` may sit on a
 * `SharedArrayBuffer` as far as the types know. A tight copy onto a plain
 * `ArrayBuffer` satisfies the compiler and costs a few bytes per call.
 */
const bs = (u: Uint8Array): ArrayBuffer => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer

/** Header bytes in one fixed field order, for the AAD. */
export function headerBytes(h: Header): Uint8Array {
  return enc.encode(JSON.stringify({ v: h.v, enc: h.enc }))
}

// ---------------------------------------------------------- compression ---

async function pump(stream: ReadableStream<Uint8Array>, cap: number): Promise<Uint8Array> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > cap) {
      await reader.cancel()
      throw new SyncCryptoError('too-large')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}

export async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('deflate-raw')
  const w = cs.writable.getWriter()
  void w.write(bs(bytes))
  void w.close()
  return pump(cs.readable, Number.MAX_SAFE_INTEGER)
}

export async function inflate(bytes: Uint8Array, cap = MAX_PLAINTEXT_BYTES): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw')
  const w = ds.writable.getWriter()
  // A corrupt stream rejects the write; surface it as the same failure as a
  // corrupt ciphertext, which is what it is.
  w.write(bs(bytes)).catch(() => {})
  w.close().catch(() => {})
  try {
    return await pump(ds.readable, cap)
  } catch (e) {
    if (e instanceof SyncCryptoError) throw e
    throw new SyncCryptoError('tampered')
  }
}

// ------------------------------------------------------------------ key ---

/**
 * The 32 bytes the server handed over, as a key the browser will use and
 * will not export. Anyone with this browser profile could use it — and
 * anyone with this browser profile already has the plaintext library in
 * localStorage, so that adds nothing to what the device exposes.
 */
export async function importDataKey(raw: Uint8Array): Promise<CryptoKey> {
  if (raw.length !== 32) throw new SyncCryptoError('bad-envelope', 'key is not 32 bytes')
  return subtle().importKey('raw', bs(raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

// ------------------------------------------------------------- seal/open ---

function checkHeader(h: unknown): void {
  const x = h as Partial<Header> | null
  if (!x || x.v !== 2 || x.enc !== 'deflate-raw') throw new SyncCryptoError('bad-envelope')
}

/** An object → an envelope. A fresh IV every time; never derived, never reused. */
export async function seal(value: unknown, key: CryptoKey, header: Header = HEADER): Promise<Envelope> {
  const plain = await deflate(enc.encode(JSON.stringify(value)))
  const iv = random(12)
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv: bs(iv), additionalData: bs(headerBytes(header)) }, key, bs(plain))
  return { ...header, iv: b64(iv), ct: b64(new Uint8Array(ct)) }
}

/**
 * An envelope → the object, or a `SyncCryptoError`. Never a partial result:
 * authentication fails before a byte of plaintext exists.
 */
export async function open(envelope: unknown, key: CryptoKey): Promise<unknown> {
  const e = envelope as Partial<Envelope> | null
  if (!e || typeof e.iv !== 'string' || typeof e.ct !== 'string') throw new SyncCryptoError('bad-envelope')
  checkHeader(e)
  const env = e as Envelope
  let plain: ArrayBuffer
  try {
    plain = await subtle().decrypt(
      { name: 'AES-GCM', iv: bs(unb64(env.iv)), additionalData: bs(headerBytes(env)) },
      key,
      bs(unb64(env.ct)),
    )
  } catch {
    throw new SyncCryptoError('tampered')
  }
  const bytes = await inflate(new Uint8Array(plain))
  try {
    return JSON.parse(dec.decode(bytes))
  } catch {
    throw new SyncCryptoError('bad-envelope')
  }
}

/** Parse what came off the wire without trusting it. */
export function parseEnvelope(bytes: Uint8Array): Envelope {
  let e: unknown
  try {
    e = JSON.parse(dec.decode(bytes))
  } catch {
    throw new SyncCryptoError('bad-envelope')
  }
  const x = e as Partial<Envelope>
  checkHeader(x)
  if (typeof x.iv !== 'string' || typeof x.ct !== 'string') throw new SyncCryptoError('bad-envelope')
  return x as Envelope
}

export const envelopeBytes = (e: Envelope): Uint8Array => enc.encode(JSON.stringify(e))
