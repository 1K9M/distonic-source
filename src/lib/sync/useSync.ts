/**
 * Sync, as the app sees it: one state, two verbs, and no timers.
 *
 * The real cookie is HttpOnly, so this hook cannot see it. It sees the marker
 * the server sets beside it (app.mjs) and takes that as "try": the server
 * still decides on every request, and a marker the server has stopped
 * honouring is cleared on the next page load.
 *
 * Signing in happened on a server page, by email link (ADR-012). By the time
 * this hook runs, the only question is whether this device already holds the
 * data key. If it does, sync. If not, ask the server for it once — it hands
 * the key to a browser with a valid sync cookie — keep it in IndexedDB as a
 * non-extractable CryptoKey, and sync. Nothing is ever typed here.
 *
 * Three triggers and nothing else: mount, a library change (push, debounced),
 * and the sync-now button. Everything that touches the network or the key
 * store is injectable so the tests hand in fakes; the defaults are the real
 * ones.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { SyncCryptoError, importDataKey } from './crypto'
import { OFF, type SyncState, reduce, syncOnce } from './client'
import { type KeyStore, idbKeyStore } from './keystore'
import { localStore } from './store'
import { type SyncTransport, httpTransport } from './transport'

export const MARKER = 'distonic_sync_on'
/** Set by /sync/open for a minute, so the app knows it has just been signed in. */
export const LANDED = 'distonic_sync_landed'
/** Set by the server while sync is on offer — that is, once billing is configured. */
export const OPEN = 'distonic_sync_open'
/** Fired by storage.ts for every committed write — once per bulk operation (L04). */
import { LIBRARY_CHANGED } from '../storage'
export { LIBRARY_CHANGED }
export const PUSH_DEBOUNCE_MS = 3000

const hasCookie = (name: string): boolean => {
  try {
    return document.cookie.split(';').some((c) => c.trim().startsWith(`${name}=`))
  } catch {
    return false
  }
}

export function markerPresent(): boolean {
  return hasCookie(MARKER)
}

/**
 * Whether the free tier can turn sync on. Until the owner opens sales the
 * panel shows sync greyed out as under development; a browser that is
 * already signed in is unaffected by this — the server decides that.
 */
export function syncOpen(): boolean {
  return hasCookie(OPEN)
}

/**
 * True once, right after the sign-in link brought this browser back. The
 * library panel uses it to open itself so the person sees their songs
 * arriving rather than an empty paste box.
 */
export function justLanded(): boolean {
  if (!hasCookie(LANDED)) return false
  try {
    document.cookie = `${LANDED}=; Path=/; Max-Age=0`
  } catch {
    /* fine */
  }
  return true
}

/*
  Read once, before anyone clears the cookie: the library panel consumes it
  with justLanded() and this hook needs the same fact (L01). Tests reset it.
*/
let landedAtLoad = hasCookie(LANDED)
export function resetLanding(): void {
  landedAtLoad = hasCookie(LANDED)
}

export interface SyncDeps {
  transport?: SyncTransport
  keystore?: KeyStore
  /** Called after a pull wrote the local library, so the UI reloads it. */
  onLibraryChanged?: () => void
}

export interface Sync {
  state: SyncState
  syncNow(): Promise<void>
}

export function useSync(deps: SyncDeps = {}): Sync {
  const transport = useRef(deps.transport ?? httpTransport()).current
  const keystore = useRef(deps.keystore ?? idbKeyStore()).current
  const onChanged = useRef(deps.onLibraryChanged)
  onChanged.current = deps.onLibraryChanged

  // With the marker present the device is signed in and the key is on its
  // way; "syncing" is the honest word for that moment.
  const [state, setState] = useState<SyncState>(() => (markerPresent() ? { ...OFF, status: 'syncing' } : OFF))
  const key = useRef<CryptoKey | null>(null)
  const running = useRef(false)
  const again = useRef(false)
  const stateRef = useRef(state)
  stateRef.current = state

  /**
   * The loop, serialised: a change during a run queues one more run. Takes
   * the state to start from and sets the ref synchronously, because a caller
   * that has just transitioned and runs in the same tick would otherwise
   * read the previous render's state (D337).
   */
  const run = useCallback(
    async (from?: SyncState) => {
      if (!key.current) return
      if (from) stateRef.current = from
      if (running.current) {
        again.current = true
        return
      }
      running.current = true
      try {
        do {
          again.current = false
          // Show "syncing" for the duration, not "synced" until the loop
          // finishes. Without this the dot sat green while the first push
          // was still in flight — the tests noticed before a person did.
          setState(reduce(stateRef.current, { type: 'started' }))
          const store = localStore()
          let wrote = false
          const observed = {
            read: () => store.read(),
            write: (d: Parameters<typeof store.write>[0]) => {
              // Only a write that landed is a change to tell the app about (L05).
              const ok = store.write(d)
              if (ok) wrote = true
              return ok
            },
          }
          const next = await syncOnce(stateRef.current, { transport, store: observed, key: key.current })
          stateRef.current = next
          setState(next)
          if (wrote) onChanged.current?.()
        } while (again.current)
      } finally {
        running.current = false
      }
    },
    [transport],
  )

  /*
    Mount: get the key — from this device if it has one, else from the
    server. Three rules bind the held key to an account (L01):
      - no marker means signed out: whatever this device holds is purged;
      - a fresh sign-in (the landing cookie) always asks the server and
        compares the key id, so a different person signing in on this
        browser gets their own key, not the last one's;
      - otherwise the held key is used without a round trip.
    Local songs belong to the browser, not to the account: whoever syncs
    next merges them into their library. That is documented on the sync
    page and is the same rule as export/import.
  */
  useEffect(() => {
    let cancelled = false
    if (!markerPresent()) {
      void keystore.clear()
      return
    }
    void (async () => {
      const stored = await keystore.load()
      if (cancelled) return
      if (stored && !landedAtLoad) {
        key.current = stored.key
        void run(reduce(stateRef.current, { type: 'ready' }))
        return
      }
      const fail = (e: Parameters<typeof reduce>[1]) => {
        const next = reduce(stateRef.current, e)
        stateRef.current = next
        setState(next)
      }
      try {
        const got = await transport.key()
        if (cancelled) return
        if (got.status === 403) return fail({ type: 'refused', reason: got.state ?? 'refused' })
        if (got.status !== 200) return fail({ type: 'failed', reason: `http-${got.status}` })
        let raw: Uint8Array
        let kid: string
        try {
          const body = JSON.parse(new TextDecoder().decode(got.body)) as { key?: string; kid?: string }
          raw = Uint8Array.from(atob(String(body.key)), (c) => c.charCodeAt(0))
          kid = String(body.kid ?? '')
          if (!kid) throw new Error('no kid')
        } catch {
          return fail({ type: 'failed', reason: 'bad-key' })
        }
        landedAtLoad = false
        if (stored && stored.kid === kid) {
          key.current = stored.key
        } else {
          const imported = await importDataKey(raw)
          if (cancelled) return
          key.current = imported
          await keystore.save(imported, kid)
        }
        void run(reduce(stateRef.current, { type: 'ready' }))
      } catch (e) {
        if (!cancelled) fail({ type: 'failed', reason: e instanceof SyncCryptoError ? e.kind : 'network' })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [keystore, transport, run])

  // A library change → one push, a few seconds after the last change. The
  // listener lives as long as sync is on, not per status: re-subscribing on
  // syncing → idle cleared a change that landed just as a run finished, and
  // it was never pushed. A run already going queues one more (`again`).
  const syncOn = state.status !== 'off'
  useEffect(() => {
    if (!syncOn) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const onChange = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        const st = stateRef.current.status
        if (st === 'idle' || st === 'error' || st === 'syncing') void run()
      }, PUSH_DEBOUNCE_MS)
    }
    window.addEventListener(LIBRARY_CHANGED, onChange)
    return () => {
      window.removeEventListener(LIBRARY_CHANGED, onChange)
      if (timer) clearTimeout(timer)
    }
  }, [syncOn, run])

  const syncNow = useCallback(async () => {
    const s = stateRef.current
    if (!key.current) return
    await run(s.status === 'conflict' || s.status === 'error' ? { ...s, status: 'idle', retries: 0 } : undefined)
  }, [run])

  return { state, syncNow }
}
