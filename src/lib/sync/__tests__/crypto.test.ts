import { describe, expect, it } from 'vitest'
import {
  HEADER,
  MAX_PLAINTEXT_BYTES,
  SyncCryptoError,
  b64,
  deflate,
  envelopeBytes,
  importDataKey,
  inflate,
  open,
  parseEnvelope,
  seal,
  unb64,
} from '../crypto'

const LIBRARY = { format: 'harmony.library', version: 1, songs: [{ id: 's1', sheet: '[V]\nAm  F', savedAt: 1 }], notes: [], deleted: {} }

const freshKey = () => importDataKey(crypto.getRandomValues(new Uint8Array(32)))

const fails = async (p: Promise<unknown>, kind: string) => {
  await expect(p).rejects.toBeInstanceOf(SyncCryptoError)
  await expect(p).rejects.toMatchObject({ kind })
}

describe('sealing the library', () => {
  it('round-trips through an envelope', async () => {
    const key = await freshKey()
    expect(await open(await seal(LIBRARY, key), key)).toEqual(LIBRARY)
  })

  it('round-trips through bytes, the way it crosses the wire', async () => {
    const key = await freshKey()
    expect(await open(parseEnvelope(envelopeBytes(await seal(LIBRARY, key))), key)).toEqual(LIBRARY)
  })

  it('opens on another device holding the same 32 bytes', async () => {
    const raw = crypto.getRandomValues(new Uint8Array(32))
    const env = await seal(LIBRARY, await importDataKey(raw))
    expect(await open(env, await importDataKey(new Uint8Array(raw)))).toEqual(LIBRARY)
  })

  it('yields nothing to a different key', async () => {
    const env = await seal(LIBRARY, await freshKey())
    await fails(open(env, await freshKey()), 'tampered')
  })

  it('never reuses an IV', async () => {
    const key = await freshKey()
    const ivs = new Set<string>()
    for (let i = 0; i < 1000; i++) ivs.add((await seal({ i }, key)).iv)
    expect(ivs.size).toBe(1000)
  })

  it('refuses a key that is not 32 bytes', async () => {
    await fails(importDataKey(new Uint8Array(16)), 'bad-envelope')
  })
})

describe('what is authenticated', () => {
  const flip = (s: string) => {
    const bytes = unb64(s)
    bytes[0] ^= 1
    return b64(bytes)
  }

  it('the ciphertext', async () => {
    const key = await freshKey()
    const env = await seal(LIBRARY, key)
    await fails(open({ ...env, ct: flip(env.ct) }, key), 'tampered')
  })

  it('the IV', async () => {
    const key = await freshKey()
    const env = await seal(LIBRARY, key)
    await fails(open({ ...env, iv: flip(env.iv) }, key), 'tampered')
  })

  it('the header — a re-labelled envelope does not open', async () => {
    const key = await freshKey()
    const env = await seal(LIBRARY, key)
    await fails(open({ ...env, enc: 'gzip' as never }, key), 'bad-envelope')
    await fails(open({ ...env, v: 1 as never }, key), 'bad-envelope')
  })

  it('pins the header every envelope carries', () => {
    expect(HEADER).toEqual({ v: 2, enc: 'deflate-raw' })
  })
})

describe('compression', () => {
  it('is byte-identical after the round trip', async () => {
    const input = crypto.getRandomValues(new Uint8Array(5000))
    expect(await inflate(await deflate(input))).toEqual(input)
  })

  it('makes a repetitive library small, which is what a library is', async () => {
    const text = new TextEncoder().encode(JSON.stringify({ songs: Array(200).fill({ sheet: '[V]\nAm  F  C  G\nlorem ipsum dolor' }) }))
    expect((await deflate(text)).length).toBeLessThan(text.length / 10)
  })

  it('refuses to inflate past the ceiling, without touching anything', async () => {
    const bomb = await deflate(new Uint8Array(20 * 1024 * 1024))
    expect(bomb.length).toBeLessThan(64 * 1024)
    await fails(inflate(bomb), 'too-large')
    await expect(inflate(bomb, MAX_PLAINTEXT_BYTES * 2)).resolves.toHaveLength(20 * 1024 * 1024)
  })
})
