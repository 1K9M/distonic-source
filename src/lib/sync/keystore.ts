/**
 * Where the data key lives between page loads.
 *
 * The server hands the key to a browser that has signed in (ADR-012); asking
 * for it on every load would work but would make every visit a network
 * round-trip before the first sync. So once fetched it is kept here as a
 * *non-extractable* `CryptoKey` in IndexedDB: the browser will use it and
 * will not hand it out. Anyone with this browser profile could use it — and
 * anyone with this browser profile already has the plaintext library in
 * `localStorage`, so this adds nothing to what the device exposes.
 *
 * The memory store exists for tests, where there is no IndexedDB, and for a
 * browser that has none: both degrade to "fetch the key on every load", which
 * is the safe direction to fail.
 */

/**
 * A held key is bound to the account it came from (L01): `kid` is the
 * server's identifier for that key generation, and a fresh sign-in
 * compares it before trusting what this device holds — a different person
 * signing in on the same browser gets their key, not the last one's.
 */
export interface HeldKey {
  key: CryptoKey
  kid: string
}

export interface KeyStore {
  load(): Promise<HeldKey | null>
  save(key: CryptoKey, kid: string): Promise<void>
  clear(): Promise<void>
}

export function memoryKeyStore(): KeyStore {
  let held: HeldKey | null = null
  return {
    async load() {
      return held
    },
    async save(key, kid) {
      held = { key, kid }
    },
    async clear() {
      held = null
    },
  }
}

/**
 * v2, not v1: a browser from before ADR-012 holds a key the server never had,
 * and a name bump orphans it rather than migrating it. The v1 entry is inert.
 */
const DB = 'harmony.sync.v2'
const OBJ = 'keys'
const ID = 'data-key'

function withStore(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(OBJ)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction(OBJ, mode)
      const r = fn(tx.objectStore(OBJ))
      r.onerror = () => reject(r.error)
      r.onsuccess = () => resolve(r.result)
      tx.oncomplete = () => db.close()
    }
  })
}

/** IndexedDB, or — where there is none — a store that never remembers. */
export function idbKeyStore(): KeyStore {
  if (typeof indexedDB === 'undefined') return memoryKeyStore()
  return {
    async load() {
      try {
        const v = (await withStore('readonly', (s) => s.get(ID))) as { key?: unknown; kid?: unknown } | null
        // A key stored before kids existed has no account it can be shown to belong to: treat it as absent.
        return v && v.key instanceof CryptoKey && typeof v.kid === 'string' ? { key: v.key, kid: v.kid } : null
      } catch {
        return null
      }
    },
    async save(key, kid) {
      try {
        await withStore('readwrite', (s) => s.put({ key, kid }, ID))
      } catch {
        /* private mode, quota — the next load fetches the key again */
      }
    },
    async clear() {
      try {
        await withStore('readwrite', (s) => s.delete(ID))
      } catch {
        /* nothing to clear, or nowhere to clear it from */
      }
    },
  }
}
