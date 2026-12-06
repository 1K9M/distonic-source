/**
 * The one file in this app that opens a network connection.
 *
 * `guardrails.test.ts` bans `fetch(` everywhere in `src/` except this
 * directory, and asserts that the only URLs this file ever names are `/sync`
 * and `/sync/key`. Same origin, two paths. There is nothing else to call.
 *
 * Everything is returned as data — status, headers, bytes — and nothing is
 * thrown for an HTTP status. Only a failure to get an answer at all rejects,
 * and the caller treats that as a state, never as an exception that escapes.
 */

export interface SyncResponse {
  status: number
  /** The version, parsed out of the ETag, or null. */
  version: number | null
  body: Uint8Array
  /** `{ state: '...' }` from the server, when it sent one. */
  state: string | null
}

export interface SyncTransport {
  get(): Promise<SyncResponse>
  put(envelope: Uint8Array, ifMatch: number): Promise<SyncResponse>
  /** The data key, for a browser that has signed in. ADR-012. */
  key(): Promise<SyncResponse>
}

async function toResponse(r: Response): Promise<SyncResponse> {
  const etag = r.headers.get('etag')
  const m = etag && /^"(\d+)"$/.exec(etag)
  const body = new Uint8Array(await r.arrayBuffer())
  let state: string | null = null
  if ((r.headers.get('content-type') ?? '').startsWith('application/json')) {
    try {
      state = String((JSON.parse(new TextDecoder().decode(body)) as { state?: unknown }).state ?? '')
    } catch {
      state = null
    }
  }
  return { status: r.status, version: m ? Number(m[1]) : null, body, state }
}

/** Talks to `/sync` on this origin, with the cookie the browser already has. */
export function httpTransport(): SyncTransport {
  return {
    async get() {
      return toResponse(await fetch('/sync', { method: 'GET', cache: 'no-store', credentials: 'same-origin' }))
    },
    async key() {
      return toResponse(await fetch('/sync/key', { method: 'GET', cache: 'no-store', credentials: 'same-origin' }))
    },
    async put(envelope, ifMatch) {
      return toResponse(
        await fetch('/sync', {
          method: 'PUT',
          cache: 'no-store',
          credentials: 'same-origin',
          headers: {
            'content-type': 'application/octet-stream',
            'if-match': `"${ifMatch}"`,
            // The CSRF defence: a cross-site form cannot set this.
            'x-distonic-sync': '1',
          },
          // A plain ArrayBuffer copy: the fetch body type will not take a view
          // that might sit on shared memory.
          body: envelope.buffer.slice(envelope.byteOffset, envelope.byteOffset + envelope.byteLength) as ArrayBuffer,
        }),
      )
    },
  }
}
