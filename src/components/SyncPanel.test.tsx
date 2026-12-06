import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLocale } from '../lib/i18n/useLocale'
import { envelopeBytes, importDataKey, open, parseEnvelope, seal } from '../lib/sync/crypto'
import { memoryKeyStore } from '../lib/sync/keystore'
import { emptyLibrary } from '../lib/sync/merge'
import { LANDED, MARKER, PUSH_DEBOUNCE_MS, justLanded, resetLanding, useSync } from '../lib/sync/useSync'
import type { SyncResponse, SyncTransport } from '../lib/sync/transport'
import { SyncPanelView } from './SyncPanel'
import { importLibrary } from '../lib/backup'
import { forgetEverything, notifyLibraryChanged } from '../lib/storage'

/*
  The free tier is the case that matters most: one sentence, one link, and
  nothing else — no dialog, no network, no state. With sync on there is
  nothing to type: the key comes from the server and the loop runs.
*/

const RAW = crypto.getRandomValues(new Uint8Array(32))
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))

/** A server holding one envelope and one key, with the real precondition rule. */
function fakeServer({ keyStatus = 200, raw = RAW, kid = 'kid-a' }: { keyStatus?: number; raw?: Uint8Array; kid?: string } = {}) {
  let held: { version: number; body: Uint8Array } | null = null
  const log: string[] = []
  const t: SyncTransport & { held: () => typeof held; log: string[]; seedWith?: Uint8Array } = {
    held: () => held,
    log,
    async get(): Promise<SyncResponse> {
      log.push('get')
      if (!held && t.seedWith) {
        held = { version: 1, body: envelopeBytes(await seal(emptyLibrary(), await importDataKey(t.seedWith))) }
      }
      if (!held) return { status: 204, version: 0, body: new Uint8Array(), state: null }
      return { status: 200, version: held.version, body: held.body, state: null }
    },
    async put(body, ifMatch): Promise<SyncResponse> {
      log.push(`put@${ifMatch}`)
      const current = held?.version ?? 0
      if (ifMatch !== current) return { status: 412, version: current, body: new Uint8Array(), state: null }
      held = { version: current + 1, body }
      return { status: 204, version: current + 1, body: new Uint8Array(), state: null }
    },
    async key(): Promise<SyncResponse> {
      log.push('key')
      if (keyStatus !== 200) return { status: keyStatus, version: null, body: new Uint8Array(), state: keyStatus === 403 ? 'no-token' : null }
      return { status: 200, version: null, body: new TextEncoder().encode(JSON.stringify({ key: b64(raw), kid })), state: null }
    },
  }
  return t
}

function Harness({ transport, keystore, open = true }: { transport: SyncTransport; keystore: ReturnType<typeof memoryKeyStore>; open?: boolean }) {
  const sync = useSync({ transport, keystore, onLibraryChanged: () => {} })
  return <SyncPanelView sync={sync} open={open} />
}

beforeEach(() => {
  localStorage.clear()
  document.cookie = `${MARKER}=; Max-Age=0`
  document.cookie = `${LANDED}=; Max-Age=0`
  setLocale('en')
})
afterEach(cleanup)

describe('before sales open', () => {
  it('shows sync greyed out as under development, with nothing to click', () => {
    const server = fakeServer()
    render(<Harness transport={server} keystore={memoryKeyStore()} open={false} />)
    expect(screen.getByText(/under development/i)).toBeTruthy()
    expect(screen.getByText(/lives in this browser only/i)).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(document.querySelector('[data-sync="soon"]')?.getAttribute('aria-disabled')).toBe('true')
    expect(server.log).toEqual([])
  })

  it('says it in the chosen language', () => {
    setLocale('fr')
    render(<Harness transport={fakeServer()} keystore={memoryKeyStore()} open={false} />)
    expect(screen.getByText(/en développement/i)).toBeTruthy()
  })

  it('a browser already signed in still syncs', async () => {
    document.cookie = `${MARKER}=1`
    render(<Harness transport={fakeServer()} keystore={memoryKeyStore()} open={false} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
  })
})

describe('the free tier, once sales are open', () => {
  it('shows one sentence and a link to turn sync on, and nothing else', () => {
    const server = fakeServer()
    render(<Harness transport={server} keystore={memoryKeyStore()} />)
    expect(screen.getByText(/lives in this browser only/i)).toBeTruthy()
    const link = screen.getByRole('link', { name: /turn on sync/i })
    expect(link.getAttribute('href')).toBe('/sync/enable')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(server.log).toEqual([])
  })

  it('says it in the chosen language', () => {
    setLocale('fr')
    render(<Harness transport={fakeServer()} keystore={memoryKeyStore()} />)
    expect(screen.getByText(/n’existe que dans ce navigateur/i)).toBeTruthy()
  })
})

describe('signed in by the email link', () => {
  it('fetches the key, keeps it, pushes the library, and says synced — with nothing typed', async () => {
    document.cookie = `${MARKER}=1`
    const server = fakeServer()
    const keystore = memoryKeyStore()
    localStorage.setItem('harmony.songs.v1', JSON.stringify([{ id: 's1', title: 'x', sheet: '[V]\nAm  F', savedAt: 5, updatedAt: 5 }]))
    render(<Harness transport={server} keystore={keystore} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect(server.log[0]).toBe('key')
    expect(server.held()?.version).toBe(1)
    expect(await keystore.load()).not.toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('uses the key this device already holds without asking the server for it again', async () => {
    document.cookie = `${MARKER}=1`
    const server = fakeServer()
    const keystore = memoryKeyStore()
    await keystore.save(await importDataKey(RAW), 'kid-a')
    render(<Harness transport={server} keystore={keystore} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect(server.log).not.toContain('key')
  })

  it('a second browser opens what the first one pushed, from the same server-held key', async () => {
    document.cookie = `${MARKER}=1`
    const server = fakeServer()
    server.seedWith = RAW
    render(<Harness transport={server} keystore={memoryKeyStore()} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect(server.held()?.version).toBe(1)
  })

  it('falls back to off when the server no longer knows this browser', async () => {
    document.cookie = `${MARKER}=1`
    const server = fakeServer({ keyStatus: 403 })
    render(<Harness transport={server} keystore={memoryKeyStore()} />)
    await waitFor(() => expect(screen.getByRole('link', { name: /turn on sync/i })).toBeTruthy())
    expect(server.log).toEqual(['key'])
  })

  it('reports an error, not a crash, when the key cannot be fetched', async () => {
    document.cookie = `${MARKER}=1`
    const server = fakeServer({ keyStatus: 500 })
    render(<Harness transport={server} keystore={memoryKeyStore()} />)
    await waitFor(() => expect(screen.getByText(/not synced/i)).toBeTruthy())
  })

  it('offers sync now and turn off, and nothing that asks for a secret', async () => {
    document.cookie = `${MARKER}=1`
    render(<Harness transport={fakeServer()} keystore={memoryKeyStore()} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect(screen.getByRole('button', { name: /sync now/i })).toBeTruthy()
    expect(screen.getByRole('link', { name: /turn off sync/i }).getAttribute('href')).toBe('/sync/disable')
    expect(document.body.textContent).not.toMatch(/passphrase|recovery/i)
  })
})

describe('landing', () => {
  it('reads the landing cookie once and clears it', () => {
    document.cookie = `${LANDED}=1`
    expect(justLanded()).toBe(true)
    expect(justLanded()).toBe(false)
  })
})

describe('the cached key belongs to one account (L01)', () => {
  const RAW_B = crypto.getRandomValues(new Uint8Array(32))

  it('sign-out purges the cached key; signing in as B — with a remote library — uses B\'s key, and local songs merge in', async () => {
    // A signs in and syncs.
    document.cookie = `${MARKER}=1`
    const keystore = memoryKeyStore()
    localStorage.setItem('harmony.songs.v1', JSON.stringify([{ id: 'mine', title: 'mine', sheet: '[V]\nAm  F', savedAt: 5, updatedAt: 5 }]))
    const { unmount } = render(<Harness transport={fakeServer()} keystore={keystore} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect((await keystore.load())?.kid).toBe('kid-a')
    unmount()
    // Sign out: the marker is gone on the next load, and so must the key be.
    document.cookie = `${MARKER}=; Max-Age=0`
    const { unmount: u2 } = render(<Harness transport={fakeServer()} keystore={keystore} />)
    await waitFor(async () => expect(await keystore.load()).toBeNull())
    u2()
    // B signs in on this browser (the link lands with the marker and the landing cookie).
    document.cookie = `${MARKER}=1`
    document.cookie = `${LANDED}=1`
    resetLanding()
    const serverB = fakeServer({ raw: RAW_B, kid: 'kid-b' })
    serverB.seedWith = RAW_B
    render(<Harness transport={serverB} keystore={keystore} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect((await keystore.load())?.kid).toBe('kid-b')
    // B's library was pushed back at version 2 — under B's key, carrying this browser's songs: local data is the device's.
    expect(serverB.held()?.version).toBe(2)
    document.cookie = `${LANDED}=; Max-Age=0`
  })

  it('a cached key from A is replaced when B signs in without a remote library', async () => {
    const keystore = memoryKeyStore()
    await keystore.save(await importDataKey(RAW), 'kid-a')
    document.cookie = `${MARKER}=1`
    document.cookie = `${LANDED}=1`
    resetLanding()
    const serverB = fakeServer({ raw: RAW_B, kid: 'kid-b' })
    render(<Harness transport={serverB} keystore={keystore} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect(serverB.log[0]).toBe('key') // asked, because this is a fresh sign-in
    expect((await keystore.load())?.kid).toBe('kid-b')
    document.cookie = `${LANDED}=; Max-Age=0`
  })
})

describe('bulk writes reach the other device (L04)', () => {
  const NOTE = { id: 'n1', songKey: 'k', songTitle: 'A song', anchor: { kind: 'chord', symbol: 'Am', section: 'Verse', before: [], after: [], ordinal: 0 }, text: 'x', createdAt: 1, updatedAt: 1 }
  const remote = async (server: ReturnType<typeof fakeServer>) =>
    (await open(parseEnvelope(server.held()!.body), await importDataKey(RAW))) as { songs: { id: string }[]; notes: { id: string }[]; deleted: Record<string, number> }

  it('forgetting everything pushes the tombstones without a reload', async () => {
    document.cookie = `${MARKER}=1`
    const server = fakeServer()
    localStorage.setItem('harmony.songs.v1', JSON.stringify([{ id: 's1', title: 'x', sheet: '[V]\nAm  F', savedAt: 5, updatedAt: 5 }]))
    render(<Harness transport={server} keystore={memoryKeyStore()} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    expect((await remote(server)).songs.map((s) => s.id)).toEqual(['s1'])
    const puts = server.log.filter((l) => l.startsWith('put')).length
    forgetEverything()
    await waitFor(() => expect(server.held()?.version).toBe(2), { timeout: 15_000 })
    expect(server.log.filter((l) => l.startsWith('put')).length).toBe(puts + 1)
    const doc = await remote(server)
    expect(doc.songs).toEqual([])
    expect(Object.keys(doc.deleted)).toEqual(['s1'])
  })

  it('importing notes pushes them without a reload', async () => {
    document.cookie = `${MARKER}=1`
    const server = fakeServer()
    render(<Harness transport={server} keystore={memoryKeyStore()} />)
    await waitFor(() => expect(screen.getByText(/synced\./i)).toBeTruthy())
    const puts = server.log.filter((l) => l.startsWith('put')).length
    expect(server.held()).toBeNull() // nothing local, nothing pushed
    importLibrary({ format: 'harmony.library', version: 1, songs: [], notes: [NOTE] })
    await waitFor(() => expect(server.held()?.version).toBe(1), { timeout: 15_000 })
    expect(server.log.filter((l) => l.startsWith('put')).length).toBe(puts + 1)
    expect((await remote(server)).notes.map((n) => n.id)).toEqual(['n1'])
  })
})

/*
  The race behind 99f8e79, pinned without relying on load: the first push is
  held open, so a sync is provably in flight when the library changes. The
  old listener was re-subscribed on every status change, so the timer it
  armed was cleared when the run settled (syncing → idle), and a timer that
  fired mid-run was ignored. Either way the change never left the device.
*/
describe('a library change while a sync is in flight is still pushed', () => {
  const NOTE = { id: 'n1', songKey: 'k', songTitle: 'A song', anchor: { kind: 'chord', symbol: 'Am', section: 'Verse', before: [], after: [], ordinal: 0 }, text: 'x', createdAt: 1, updatedAt: 1 }
  const remote = async (server: ReturnType<typeof fakeServer>) =>
    (await open(parseEnvelope(server.held()!.body), await importDataKey(RAW))) as { songs: { id: string }[]; notes: { id: string }[] }

  /** The first put waits until the test releases it; later ones go straight through. */
  function holdFirstPut(server: ReturnType<typeof fakeServer>) {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const put = server.put.bind(server)
    let first = true
    server.put = async (body, ifMatch) => {
      if (first) {
        first = false
        server.log.push('put-held')
        await gate
      }
      return put(body, ifMatch)
    }
    return release
  }

  async function startHeld() {
    document.cookie = `${MARKER}=1`
    localStorage.setItem('harmony.songs.v1', JSON.stringify([{ id: 's1', title: 'x', sheet: '[V]\nAm  F', savedAt: 5, updatedAt: 5 }]))
    const server = fakeServer()
    const release = holdFirstPut(server)
    render(<Harness transport={server} keystore={memoryKeyStore()} />)
    await waitFor(() => expect(server.log).toContain('put-held'))
    expect(document.querySelector('[data-sync]')?.getAttribute('data-sync')).toBe('syncing')
    expect(server.held()).toBeNull()
    return { server, release }
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('the debounce comes due after the run settles (syncing → idle)', async () => {
    const { server, release } = await startHeld()
    importLibrary({ format: 'harmony.library', version: 1, songs: [], notes: [NOTE] })
    release()
    await waitFor(() => expect(document.querySelector('[data-sync="idle"]')).toBeTruthy())
    expect(server.held()?.version).toBe(1)
    expect((await remote(server)).notes).toEqual([]) // the first run sealed before the import
    await act(async () => {
      vi.advanceTimersByTime(PUSH_DEBOUNCE_MS)
    })
    await waitFor(() => expect(server.held()?.version).toBe(2), { timeout: 2_000 })
    expect(server.log.filter((l) => l.startsWith('put@'))).toEqual(['put@0', 'put@1'])
    expect((await remote(server)).notes.map((n) => n.id)).toEqual(['n1'])
  })

  it('the debounce comes due while the run is still going', async () => {
    const { server, release } = await startHeld()
    importLibrary({ format: 'harmony.library', version: 1, songs: [], notes: [NOTE] })
    await act(async () => {
      vi.advanceTimersByTime(PUSH_DEBOUNCE_MS)
    })
    expect(server.held()).toBeNull() // still in flight: the change waits its turn
    release()
    await waitFor(() => expect(server.held()?.version).toBe(2), { timeout: 2_000 })
    expect(server.log.filter((l) => l.startsWith('put@'))).toEqual(['put@0', 'put@1'])
    expect((await remote(server)).notes.map((n) => n.id)).toEqual(['n1'])
    await waitFor(() => expect(document.querySelector('[data-sync="idle"]')).toBeTruthy())
  })

  it('a bare change notice is pushed too', async () => {
    const { server, release } = await startHeld()
    localStorage.setItem('harmony.songs.v1', JSON.stringify([
      { id: 's1', title: 'x', sheet: '[V]\nAm  F', savedAt: 5, updatedAt: 5 },
      { id: 's2', title: 'y', sheet: '[V]\nC  G', savedAt: 6, updatedAt: 6 },
    ]))
    notifyLibraryChanged()
    release()
    await waitFor(() => expect(document.querySelector('[data-sync="idle"]')).toBeTruthy())
    await act(async () => {
      vi.advanceTimersByTime(PUSH_DEBOUNCE_MS)
    })
    await waitFor(() => expect(server.held()?.version).toBe(2), { timeout: 2_000 })
    expect((await remote(server)).songs.map((s) => s.id).sort()).toEqual(['s1', 's2'])
  })
})
