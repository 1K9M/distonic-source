/**
 * The page's side of the JSON API (phase 82), and the only file under
 * src/lib/api/ that may name a path (guardrails.test.ts): every call is to
 * `/api/...` on this origin. What each one sends is decided by its caller —
 * the publish body is built by lib/gallery from chords and structure only,
 * suggestions send the letters typed into a title or artist field, a vote
 * an id and a number. Nothing here reads the answer's headers, retries on
 * its own, or throws: a failure is `{ status: 0 }`.
 */

export interface Answer<T> {
  status: number
  body: T | null
}

async function call<T>(send: () => Promise<Response>): Promise<Answer<T>> {
  try {
    const r = await send()
    const text = await r.text()
    let body: T | null = null
    try {
      body = text ? (JSON.parse(text) as T) : null
    } catch {
      body = null
    }
    return { status: r.status, body }
  } catch {
    return { status: 0, body: null }
  }
}

const JSON_HEADERS = { 'content-type': 'application/json' }
/** A publish or an update that has not answered in this long is reported as not published; the retry is idempotent. */
export const PUBLISH_TIMEOUT_MS = 10_000

function timeout(ms: number): AbortSignal | undefined {
  try {
    return AbortSignal.timeout(ms)
  } catch {
    return undefined
  }
}

export interface PublishAnswer {
  id?: string
  url?: string
  token?: string
  revision?: number
  version?: number
  existing?: boolean
  reason?: string
  line?: number
}

export interface Suggestion {
  title?: string
  artist?: string | null
  name?: string
}

export interface VoteAnswer {
  up: number
  mine: number
}

export interface RequestRow {
  id: number
  title: string
  artist: string | null
  votes: number
  fulfilled: string | null
  mine: boolean
}

export interface HomeCard {
  id: string
  title: string
  artist: string | null
  key: string | null
  up: number
}

export interface HomeStrip {
  songs: number
  week: number
  cards: HomeCard[]
}

export interface ApiTransport {
  publish(body: unknown): Promise<Answer<PublishAnswer>>
  update(id: string, token: string, body: unknown): Promise<Answer<PublishAnswer>>
  unpublish(id: string, token: string): Promise<Answer<PublishAnswer>>
  artists(qs: string, signal?: AbortSignal): Promise<Answer<{ results: Suggestion[] }>>
  songs(qs: string, signal?: AbortSignal): Promise<Answer<{ results: Suggestion[] }>>
  vote(id: string, value: 1 | -1 | 0): Promise<Answer<VoteAnswer>>
  votes(id: string): Promise<Answer<VoteAnswer>>
  requests(): Promise<Answer<{ requests: RequestRow[] }>>
  request(title: string, artist: string | null): Promise<Answer<{ votes: number; fulfilled: string | null; created: boolean; reason?: string }>>
  home(): Promise<Answer<HomeStrip>>
  /** A comment after a thumbs down: the page's id and the words typed, nothing else. */
  feedback(id: string, text: string): Promise<Answer<{ id: number }>>
}

export function httpApi(): ApiTransport {
  return {
    publish: (body) => call(() => fetch('/api/gallery', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body), credentials: 'same-origin', signal: timeout(PUBLISH_TIMEOUT_MS) })),
    update: (id, token, body) =>
      call(() => fetch(`/api/gallery/${id}`, { method: 'PUT', headers: { ...JSON_HEADERS, authorization: `Bearer ${token}` }, body: JSON.stringify(body), credentials: 'same-origin', signal: timeout(PUBLISH_TIMEOUT_MS) })),
    unpublish: (id, token) => call(() => fetch(`/api/gallery/${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` }, credentials: 'same-origin' })),
    artists: (qs, signal) => call(() => fetch(`/api/artists?${qs}`, { credentials: 'same-origin', signal })),
    songs: (qs, signal) => call(() => fetch(`/api/songs?${qs}`, { credentials: 'same-origin', signal })),
    vote: (id, value) => call(() => fetch('/api/votes', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ id, value }), credentials: 'same-origin' })),
    votes: (id) => call(() => fetch(`/api/votes/${id}`, { credentials: 'same-origin' })),
    requests: () => call(() => fetch('/api/requests', { credentials: 'same-origin' })),
    request: (title, artist) => call(() => fetch('/api/requests', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ title, artist }), credentials: 'same-origin' })),
    home: () => call(() => fetch('/api/home', { credentials: 'same-origin' })),
    feedback: (id, text) => call(() => fetch('/api/feedback', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ id, text }), credentials: 'same-origin' })),
  }
}

let current: ApiTransport | null = null
/** The transport the app uses; tests swap it. */
export function api(): ApiTransport {
  return (current ??= httpApi())
}
export function setApiForTest(t: ApiTransport | null): void {
  current = t
}
