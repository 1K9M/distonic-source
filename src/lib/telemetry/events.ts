/**
 * Product events (phase 82, P5): one schema, read by the page that sends
 * them and by the server that stores them (server/pastes.mjs imports this
 * file). Enums only — a name and, for two of them, one word from a closed
 * list. No free text, no ids, no query strings: an event says that
 * something happened, never to what or by whom.
 */

export const EVENT_DETAILS = {
  save: null,
  publish: null,
  publish_duplicate: null,
  remix: null,
  request_add: null,
  vote: ['up', 'down', 'clear'],
  share_click: ['x', 'reddit', 'whatsapp', 'facebook', 'copy'],
  reading_shown: ['r1', 'r2', 'r3', 'alt'],
  // D494: a visit from outside, once per tab — the kind of place only (telemetry/arrival.ts).
  arrive: ['search', 'chatgpt', 'claude', 'perplexity', 'reddit', 'hn', 'youtube', 'producthunt', 'alternativeto', 'other'],
} as const

export type EventName = keyof typeof EVENT_DETAILS
export type EventDetail<N extends EventName> = (typeof EVENT_DETAILS)[N] extends readonly (infer D)[] ? D : null

export interface ProductEvent {
  kind: 'event'
  name: EventName
  detail: string | null
}

/** The event as the server stores it, or null for anything outside the schema. Exactly three keys. */
export function shapeEvent(body: unknown): { name: EventName; detail: string | null } | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  const b = body as Record<string, unknown>
  if (b.kind !== 'event') return null
  if (Object.keys(b).some((k) => k !== 'kind' && k !== 'name' && k !== 'detail')) return null
  if (typeof b.name !== 'string' || !Object.hasOwn(EVENT_DETAILS, b.name)) return null
  const name = b.name as EventName
  const allowed = EVENT_DETAILS[name] as readonly string[] | null
  if (allowed === null) return b.detail === undefined || b.detail === null ? { name, detail: null } : null
  return typeof b.detail === 'string' && allowed.includes(b.detail) ? { name, detail: b.detail } : null
}
