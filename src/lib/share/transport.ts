/**
 * The two requests a short share link needs, and the only path this
 * directory may name (guardrails.test.ts): `/s`. Posting takes the
 * ciphertext and returns an id; fetching takes the id in a header — a
 * header rather than a path so the literal stays `'/s'` — and returns the
 * ciphertext. The key is never in either request.
 */

export interface ShareTransport {
  put(blob: Uint8Array): Promise<string | null>
  get(id: string): Promise<Uint8Array | null>
}

export function httpShareTransport(): ShareTransport {
  return {
    async put(blob) {
      try {
        const r = await fetch('/s', {
          method: 'POST',
          headers: { 'content-type': 'application/octet-stream' },
          body: blob as BodyInit,
          credentials: 'same-origin',
        })
        if (r.status !== 201) return null
        const { id } = (await r.json()) as { id?: unknown }
        return typeof id === 'string' ? id : null
      } catch {
        return null
      }
    },
    async get(id) {
      try {
        const r = await fetch('/s', { headers: { 'x-share': id }, credentials: 'same-origin' })
        if (r.status !== 200) return null
        return new Uint8Array(await r.arrayBuffer())
      } catch {
        return null
      }
    },
  }
}
