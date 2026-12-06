/**
 * The sync loop, and the state it reports.
 *
 * The state machine is a pure reducer, so every transition is a test with no
 * network in it. The loop is one function, `syncOnce`, that takes the pieces
 * it needs as arguments — a transport, a key, a library store — so the tests
 * hand it fakes and assert the one property that matters more than any other:
 *
 *   **Nothing here writes the local library except after a successful decrypt,
 *   a successful validation and a successful merge.** A blob that fails to
 *   open, an envelope with one malformed record in it, a push that fails, a
 *   server that says no: each is a state the reader can see, and the library
 *   on this device is byte-for-byte what it was. And a local write that the
 *   browser refuses is a failure the state shows, never a synced success.
 *
 * Triggers are the caller's business (page load, a library change, a button).
 * There is no timer here and never will be.
 */

import { type Envelope, SyncCryptoError, envelopeBytes, open, parseEnvelope, seal } from './crypto'
import { type LibraryDoc, asLibrary, mergeLibraries } from './merge'
import type { SyncTransport } from './transport'

// ------------------------------------------------------------------ state ---

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'lapsed' | 'conflict'

export interface SyncState {
  status: SyncStatus
  /** The server's version of the blob this device last agreed with. */
  version: number
  lastSynced: number | null
  /** One short machine word: 'network', 'no-token', 'too-large', 'tampered'… */
  reason: string | null
  /** Consecutive precondition failures; three in a row is a conflict. */
  retries: number
}

export const OFF: SyncState = { status: 'off', version: 0, lastSynced: null, reason: null, retries: 0 }

export type SyncEvent =
  /** The key arrived; syncing can begin. */
  | { type: 'ready' }
  | { type: 'disabled' }
  | { type: 'started' }
  | { type: 'synced'; version: number; at: number }
  | { type: 'precondition-failed' }
  | { type: 'undecryptable'; reason: string }
  | { type: 'refused'; reason: string }
  | { type: 'failed'; reason: string }

export const MAX_RETRIES = 3

export function reduce(s: SyncState, e: SyncEvent): SyncState {
  switch (e.type) {
    case 'disabled':
      return OFF
    case 'ready':
      return { ...s, status: 'idle', reason: null, retries: 0 }
    case 'started':
      return s.status === 'off' ? s : { ...s, status: 'syncing' }
    case 'synced':
      return { ...s, status: 'idle', version: e.version, lastSynced: e.at, reason: null, retries: 0 }
    case 'precondition-failed': {
      const retries = s.retries + 1
      return retries >= MAX_RETRIES
        ? { ...s, status: 'conflict', reason: 'precondition', retries }
        : { ...s, status: 'syncing', retries }
    }
    case 'undecryptable':
      // This device's key does not open what the server holds. Nothing local
      // changes; the person has to decide, so it is a conflict, not an error.
      return { ...s, status: 'conflict', reason: e.reason, retries: 0 }
    case 'refused':
      if (e.reason === 'lapsed') return { ...s, status: 'lapsed', reason: e.reason, retries: 0 }
      if (e.reason === 'no-token') return { ...OFF, status: 'off', reason: e.reason }
      return { ...s, status: 'error', reason: e.reason, retries: 0 }
    case 'failed':
      return { ...s, status: 'error', reason: e.reason, retries: 0 }
  }
}

// ------------------------------------------------------------------ store ---

/** Where the library lives on this device. The real one is `localStore`. */
export interface LibraryStore {
  read(): LibraryDoc
  /** All or nothing; false when the browser refused and nothing changed. */
  write(doc: LibraryDoc): boolean
}

// ------------------------------------------------------------------- loop ---

export interface SyncDeps {
  transport: SyncTransport
  store: LibraryStore
  key: CryptoKey
  now?: () => number
}

/**
 * Pull, merge, push. Returns the state to show; the store is written at most
 * once, and only after a decrypt and a merge both succeeded.
 *
 * On `412` the server's copy moved under us: pull again, merge again, push
 * again, at most `MAX_RETRIES` times, then stop and say so. Never a blind
 * overwrite.
 */
export async function syncOnce(state: SyncState, deps: SyncDeps): Promise<SyncState> {
  if (state.status === 'off') return state
  const now = deps.now ?? Date.now
  let s = reduce(state, { type: 'started' })

  for (;;) {
    // ---- pull -------------------------------------------------------------
    let got
    try {
      got = await deps.transport.get()
    } catch {
      return reduce(s, { type: 'failed', reason: 'network' })
    }
    if (got.status === 403) return reduce(s, { type: 'refused', reason: got.state ?? 'refused' })
    if (got.status !== 200 && got.status !== 204) return reduce(s, { type: 'failed', reason: `http-${got.status}` })

    let remote: LibraryDoc | null = null
    let remoteVersion = 0
    if (got.status === 200) {
      remoteVersion = got.version ?? 0
      let envelope: Envelope
      try {
        envelope = parseEnvelope(got.body)
        const value = await open(envelope, deps.key)
        remote = asLibrary(value)
      } catch (e) {
        const reason = e instanceof SyncCryptoError ? e.kind : 'bad-envelope'
        return reduce(s, { type: 'undecryptable', reason })
      }
      if (remote === null) return reduce(s, { type: 'undecryptable', reason: 'bad-envelope' })
    }

    // ---- merge ------------------------------------------------------------
    const local = deps.store.read()
    const { merged, changedLocal, changedRemote } = mergeLibraries(local, remote, now())
    // The merged library lands here first, before the push (D375): the
    // merge is idempotent, so a push that then fails costs a retry, not a
    // record; and a push that landed first with a local write that failed
    // would leave the other device ahead of this one, which is the worse
    // of the two orders.
    if (changedLocal && !deps.store.write(merged)) return reduce(s, { type: 'failed', reason: 'storage' })
    if (!changedRemote) return reduce(s, { type: 'synced', version: remoteVersion, at: now() })

    // ---- push -------------------------------------------------------------
    let put
    try {
      const sealed = await seal(merged, deps.key)
      put = await deps.transport.put(envelopeBytes(sealed), remoteVersion)
    } catch {
      return reduce(s, { type: 'failed', reason: 'network' })
    }
    if (put.status === 204) return reduce(s, { type: 'synced', version: put.version ?? remoteVersion + 1, at: now() })
    if (put.status === 412) {
      s = reduce(s, { type: 'precondition-failed' })
      if (s.status === 'conflict') return s
      continue
    }
    if (put.status === 403) return reduce(s, { type: 'refused', reason: put.state ?? 'refused' })
    if (put.status === 413) return reduce(s, { type: 'failed', reason: 'too-large' })
    return reduce(s, { type: 'failed', reason: `http-${put.status}` })
  }
}
