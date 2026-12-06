import { describe, expect, it } from 'vitest'
import type { StoredSong } from '../../storage'
import { envelopeBytes, importDataKey, seal } from '../crypto'
import { type LibraryStore, MAX_RETRIES, OFF, type SyncState, reduce, syncOnce } from '../client'
import { type LibraryDoc, emptyLibrary } from '../merge'
import type { SyncResponse, SyncTransport } from '../transport'

// ------------------------------------------------------------ the reducer ---

const IDLE: SyncState = { status: 'idle', version: 3, lastSynced: 100, reason: null, retries: 0 }

describe('the state machine', () => {
  it('starts off, is idle once the key is here, and off again when disabled', () => {
    let s = OFF
    s = reduce(s, { type: 'ready' })
    expect(s.status).toBe('idle')
    s = reduce(s, { type: 'disabled' })
    expect(s).toEqual(OFF)
  })

  it('will not start while off', () => {
    expect(reduce(OFF, { type: 'started' }).status).toBe('off')
  })

  it('goes to conflict after three preconditions in a row, and no sooner', () => {
    let s = IDLE
    for (let i = 1; i < MAX_RETRIES; i++) {
      s = reduce(s, { type: 'precondition-failed' })
      expect(s.status).toBe('syncing')
    }
    s = reduce(s, { type: 'precondition-failed' })
    expect(s.status).toBe('conflict')
    expect(s.reason).toBe('precondition')
  })

  it('a successful sync clears retries and errors and records the version', () => {
    const s = reduce({ ...IDLE, status: 'error', reason: 'network', retries: 2 }, { type: 'synced', version: 9, at: 555 })
    expect(s).toEqual({ status: 'idle', version: 9, lastSynced: 555, reason: null, retries: 0 })
  })

  it('names lapsed, no-token and undecryptable as the states they are', () => {
    expect(reduce(IDLE, { type: 'refused', reason: 'lapsed' }).status).toBe('lapsed')
    expect(reduce(IDLE, { type: 'refused', reason: 'no-token' }).status).toBe('off')
    expect(reduce(IDLE, { type: 'undecryptable', reason: 'tampered' })).toMatchObject({ status: 'conflict', reason: 'tampered' })
    expect(reduce(IDLE, { type: 'failed', reason: 'network' })).toMatchObject({ status: 'error', reason: 'network' })
  })
})

// --------------------------------------------------------------- the loop ---

const song = (id: string, updatedAt: number, sheet = '[V]\nAm  F'): StoredSong => ({ id, title: id, sheet, savedAt: updatedAt, updatedAt })
const doc = (p: Partial<LibraryDoc>): LibraryDoc => ({ ...emptyLibrary(), ...p })

/** A store that remembers every write, so "untouched" is provable. */
function memoryStore(initial: LibraryDoc): LibraryStore & { writes: LibraryDoc[]; snapshot(): string } {
  let current = initial
  const writes: LibraryDoc[] = []
  return {
    writes,
    read: () => JSON.parse(JSON.stringify(current)),
    write(d) {
      writes.push(d)
      current = d
      return true
    },
    snapshot: () => JSON.stringify(current),
  }
}

const ok204 = (version: number): SyncResponse => ({ status: 204, version, body: new Uint8Array(), state: null })
const json = (status: number, state: string): SyncResponse => ({ status, version: null, body: new Uint8Array(), state })

/** A fake server holding one envelope, with the same precondition rule as the real one. */
function fakeServer(initial: { version: number; body: Uint8Array } | null = null) {
  let held = initial
  const log: string[] = []
  const t: SyncTransport & { held: () => typeof held; log: string[]; fail?: 'network' | number; failPut?: number } = {
    held: () => held,
    log,
    async get() {
      log.push('get')
      if (t.fail === 'network') throw new Error('offline')
      if (typeof t.fail === 'number') return json(t.fail, t.fail === 403 ? 'lapsed' : '')
      if (!held) return { status: 204, version: 0, body: new Uint8Array(), state: null }
      return { status: 200, version: held.version, body: held.body, state: null }
    },
    async put(body, ifMatch) {
      log.push(`put@${ifMatch}`)
      if (t.failPut) return t.failPut === 403 ? json(403, 'lapsed') : json(t.failPut, '')
      const current = held?.version ?? 0
      if (ifMatch !== current) return { status: 412, version: current, body: new Uint8Array(), state: null }
      held = { version: current + 1, body }
      return ok204(current + 1)
    },
    async key() {
      log.push('key')
      return json(200, '')
    },
  }
  return t
}

const freshKey = () => importDataKey(crypto.getRandomValues(new Uint8Array(32)))

describe('one sync', () => {
  it('pushes a local library to an empty server and comes back idle at version 1', async () => {
    const key = await freshKey()
    const server = fakeServer()
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    const s = await syncOnce(IDLE, { transport: server, store, key, now: () => 42 })
    expect(s).toMatchObject({ status: 'idle', version: 1, lastSynced: 42 })
    expect(server.held()?.version).toBe(1)
    expect(store.writes).toEqual([]) // nothing to write locally: it was already ours
  })

  it('pulls what another device pushed and merges it in', async () => {
    const key = await freshKey()
    const theirs = await seal(doc({ songs: [song('b', 5)] }), key)
    const server = fakeServer({ version: 1, body: envelopeBytes(theirs) })
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    const s = await syncOnce(IDLE, { transport: server, store, key })
    expect(s.status).toBe('idle')
    expect(store.writes).toHaveLength(1)
    expect(store.writes[0].songs.map((x) => x.id).sort()).toEqual(['a', 'b'])
    expect(server.held()?.version).toBe(2) // and pushed the union back
  })

  it('does nothing at all when both sides already agree', async () => {
    const key = await freshKey()
    const same = doc({ songs: [song('a', 1)] })
    const server = fakeServer({ version: 4, body: envelopeBytes(await seal(same, key)) })
    const store = memoryStore(same)
    const s = await syncOnce(IDLE, { transport: server, store, key })
    expect(s).toMatchObject({ status: 'idle', version: 4 })
    expect(store.writes).toEqual([])
    expect(server.log).toEqual(['get'])
  })

  it('retries a moved version by pulling again, and stops at three', async () => {
    const key = await freshKey()
    const server = fakeServer({ version: 1, body: envelopeBytes(await seal(emptyLibrary(), key)) })
    let bumps = 0
    server.put = async (_body, ifMatch) => {
      bumps++
      return { status: 412, version: ifMatch + 1, body: new Uint8Array(), state: null }
    }
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    const s = await syncOnce(IDLE, { transport: server, store, key })
    expect(s.status).toBe('conflict')
    expect(bumps).toBe(MAX_RETRIES)
  })
})

describe('fail closed — the local library is untouched when anything goes wrong', () => {
  const cases: [string, (server: ReturnType<typeof fakeServer>) => void, string][] = [
    ['the network is down', (s) => { s.fail = 'network' }, 'error'],
    ['the server errors', (s) => { s.fail = 500 }, 'error'],
    ['the subscription has lapsed', (s) => { s.fail = 403 }, 'lapsed'],
    ['the push is refused', (s) => { s.failPut = 500 }, 'error'],
    ['the push is too large', (s) => { s.failPut = 413 }, 'error'],
  ]
  for (const [name, arrange, status] of cases) {
    it(name, async () => {
      const key = await freshKey()
      const server = fakeServer()
      arrange(server)
      const store = memoryStore(doc({ songs: [song('a', 1)] }))
      const before = store.snapshot()
      const s = await syncOnce(IDLE, { transport: server, store, key })
      expect(s.status).toBe(status)
      expect(store.writes).toEqual([])
      expect(store.snapshot()).toBe(before)
    })
  }

  it('an authenticated envelope with malformed records is refused and the library is untouched (L05)', async () => {
    const key = await freshKey()
    const bad = { format: 'harmony.library', version: 1, songs: [song('b', 9), { id: 'c', sheet: 42 }], notes: [], deleted: {} }
    const server = fakeServer({ version: 1, body: envelopeBytes(await seal(bad, key)) })
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    const before = store.snapshot()
    const s = await syncOnce(IDLE, { transport: server, store, key })
    expect(s.status).not.toBe('idle')
    expect(s.lastSynced).toBe(IDLE.lastSynced) // no new "synced" moment
    expect(store.writes).toEqual([])
    expect(store.snapshot()).toBe(before)
    expect(server.log).toEqual(['get'])
  })

  it('a local write that fails is a failure the state shows, never a synced success (L05)', async () => {
    const key = await freshKey()
    const server = fakeServer({ version: 1, body: envelopeBytes(await seal(doc({ songs: [song('b', 9)] }), key)) })
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    store.write = () => false
    const s = await syncOnce(IDLE, { transport: server, store, key })
    expect(s.status).toBe('error')
    expect(s.reason).toBe('storage')
    expect(s.lastSynced).toBe(IDLE.lastSynced)
    expect(server.log).toEqual(['get']) // and nothing was pushed as if it had landed
  })

  it('a blob this key cannot open changes nothing and asks the person', async () => {
    const mine = await freshKey()
    const theirs = await freshKey()
    const server = fakeServer({ version: 1, body: envelopeBytes(await seal(doc({ songs: [song('b', 9)] }), theirs)) })
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    const before = store.snapshot()
    const s = await syncOnce(IDLE, { transport: server, store, key: mine })
    expect(s).toMatchObject({ status: 'conflict', reason: 'tampered' })
    expect(store.writes).toEqual([])
    expect(store.snapshot()).toBe(before)
    expect(server.log).toEqual(['get']) // and nothing was pushed over it
  })

  it('garbage from the server is a conflict, not a crash, and not a write', async () => {
    const key = await freshKey()
    const server = fakeServer({ version: 1, body: new TextEncoder().encode('{"not":"an envelope"}') })
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    const before = store.snapshot()
    const s = await syncOnce(IDLE, { transport: server, store, key })
    expect(s.status).toBe('conflict')
    expect(store.snapshot()).toBe(before)
  })

  it('refuses to run at all while off', async () => {
    const key = await freshKey()
    const server = fakeServer()
    const store = memoryStore(doc({ songs: [song('a', 1)] }))
    const s = await syncOnce(OFF, { transport: server, store, key })
    expect(s.status).toBe('off')
    expect(server.log).toEqual([])
  })
})
