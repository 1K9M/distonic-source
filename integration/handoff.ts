/**
 * "Open in Distonic" (integration I6): a link that opens this exact chart in
 * the app, written in the app's own long share format (`#s=1.<payload>`,
 * `src/lib/share/fragment.ts`) so the app's decoder reads it as it reads a
 * link from its Share button. Separate from analysis schema 1.0: its own
 * version, its own tool (`prepare_chart_handoff`), never part of an
 * analysis result.
 *
 * Made only when someone asks for it. The payload is compressed and
 * encoded, not encrypted: anyone who has the link (the host included) can
 * read the chart, which is what the disclosure says. No storage, no short
 * link, nothing in a query string; the chart travels in the fragment, which
 * a browser does not send to distonic.app's server.
 *
 * The link has a ceiling, `MAX_URL_BYTES`, on the complete URL, counted as
 * UTF-8 bytes of the serialised string (every character is ASCII, so bytes
 * equal characters). Above it there is no link: the chart is never cut,
 * and no other analysis is offered in its place. The caller gets the plain
 * destination and what to paste instead.
 */

import { z } from 'zod'
import { encodeShare, FRAGMENT_PARAM, type Shared } from '../src/lib/share/fragment.ts'
import { admitChart, centreOut, normaliseOverride } from './analyse.ts'
import { LIMITS, MODE_INPUT, TONIC_PATTERN, type Centre, type Outcome, type ToolError } from './public-schema.ts'

export const HANDOFF_VERSION = '1' as const

/**
 * Proposed compatibility budget for the whole link (D526): well inside what
 * the hosts' link opening, the browsers and messengers carry (all measured
 * at or above it, `bench/reports/integration-i5-i6/`), and far below the
 * app's own 64 KiB payload limit.
 */
export const MAX_URL_BYTES = 8192 as const

/** Where a link may point: HTTPS Distonic, nothing else, whatever the configuration says. */
export const HANDOFF_ORIGINS = ['https://distonic.app'] as const
export const DEFAULT_HANDOFF_ORIGIN = HANDOFF_ORIGINS[0]

export const DISCLOSURE = 'This link contains your chart. Anyone with it can open it.'

const NOTE =
  'Distonic reads the chart again when the link opens. Only the chart, the title and an assumed key travel; nothing said in this conversation goes with it.'

/** Field descriptions left out on purpose: the analysis tool's schema already explains each field (discovery, D527). */
export const HandoffInput = z
  .object({
    chart: z.string().max(LIMITS.chartBytes),
    title: z.string().max(LIMITS.titleChars).optional(),
    /** Accepted, because a host will pass what it passed to the analysis; not carried (the share format has no artist). */
    artist: z.string().max(LIMITS.titleChars).optional(),
    key_override: z.object({ tonic: z.string().regex(new RegExp(TONIC_PATTERN)), mode: z.enum(MODE_INPUT) }).strict().optional(),
  })
  .strict()
export type HandoffInput = z.input<typeof HandoffInput>

export interface HandoffResult {
  handoff_version: typeof HANDOFF_VERSION
  engine_version: string
  request_id: string
  /** `link`: `url` opens the chart. `too_long`: no link; `fallback` says what to paste. */
  status: 'link' | 'too_long'
  /** Distonic itself, no chart: `https://distonic.app/`. */
  destination: string
  url: string | null
  /** The complete link's size, measured even when it is over the limit. */
  url_bytes: number
  limit_bytes: typeof MAX_URL_BYTES
  byte_counting: 'utf8_bytes_of_complete_url'
  /** With a link, always: `DISCLOSURE`. */
  disclosure: string | null
  carries: { chart: 'exact'; title: string | null; key_override: Centre | null; not_carried: string[] }
  fallback: null | {
    /** Lines to put above the chart when pasting it: ChordPro directives Distonic reads (title) or ignores (key). */
    header_lines: string[]
    steps: string[]
  }
  note: string
}

const fail = (code: ToolError['code'], message: string, retry: ToolError['retry'], details?: Record<string, unknown>): { ok: false; error: ToolError } => ({
  ok: false,
  error: details ? { code, message, retry, details } : { code, message, retry },
})

export const utf8Bytes = (s: string) => new TextEncoder().encode(s).length

/** The app's long link to a fragment. `origin` must be allow-listed. */
export function handoffUrl(origin: string, fragment: string): string {
  return `${origin}/#${FRAGMENT_PARAM}=${fragment}`
}

/** A directive value: ChordPro ends at `}` and a line ends at a newline, so those become spaces. Export only. */
const directiveValue = (s: string) => s.replace(/[{}\r\n]+/g, ' ').trim()

export interface HandoffOptions {
  engineVersion?: string
  requestId?: string
  /** Configured destination; must be one of `HANDOFF_ORIGINS`. */
  origin?: string
  /** Tests only: a different ceiling, to probe the boundary. */
  maxUrlBytes?: number
}

/** Tool C, `prepare_chart_handoff`. Async: CompressionStream is. */
export async function prepareHandoff(raw: unknown, options: HandoffOptions = {}): Promise<Outcome<HandoffResult>> {
  const origin = options.origin ?? DEFAULT_HANDOFF_ORIGIN
  if (!(HANDOFF_ORIGINS as readonly string[]).includes(origin)) throw new Error('handoff destination not allow-listed')
  const limit = options.maxUrlBytes ?? MAX_URL_BYTES

  const r = HandoffInput.safeParse(raw)
  if (!r.success) {
    const issues = r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    if (r.error.issues.some((i) => i.path[0] === 'chart' && i.code === 'too_big'))
      return fail('INPUT_TOO_LARGE', `The chart is longer than ${LIMITS.chartBytes} bytes, more than Distonic accepts.`, 'shorten_chart', { limit_bytes: LIMITS.chartBytes })
    return fail('INVALID_INPUT', `Invalid arguments: ${issues.map((i) => `${i.path || '(root)'}: ${i.message}`).join('; ')}`, 'correct_arguments', { issues })
  }
  const input = r.data
  const bytes = utf8Bytes(input.chart)
  if (bytes > LIMITS.chartBytes)
    return fail('INPUT_TOO_LARGE', `The chart is ${bytes} bytes; Distonic accepts ${LIMITS.chartBytes}.`, 'shorten_chart', { bytes, limit_bytes: LIMITS.chartBytes })
  const admitted = admitChart(input.chart)
  if (!admitted.ok) return admitted

  const override = normaliseOverride(input.key_override)
  // The app's decoder drops a blank title; say so rather than promise it.
  const title = input.title && input.title.trim() ? input.title : null
  const shared: Shared = { sheet: input.chart }
  if (title) shared.title = title
  if (override) shared.centre = override
  const fragment = await encodeShare(shared)
  const url = fragment ? handoffUrl(origin, fragment) : null
  const size = url ? utf8Bytes(url) : Infinity
  const fits = url !== null && size <= limit
  const centre = override ? centreOut(override) : null
  const destination = `${origin}/`
  const notCarried = input.artist ? ['artist'] : []

  const base = {
    handoff_version: HANDOFF_VERSION,
    engine_version: options.engineVersion ?? 'unversioned',
    request_id: options.requestId ?? crypto.randomUUID(),
    destination,
    url_bytes: Number.isFinite(size) ? size : 0,
    limit_bytes: MAX_URL_BYTES as typeof MAX_URL_BYTES,
    byte_counting: 'utf8_bytes_of_complete_url' as const,
    carries: { chart: 'exact' as const, title, key_override: centre, not_carried: notCarried },
    note: NOTE,
  }
  if (fits) return { ok: true, value: { ...base, status: 'link', url, disclosure: DISCLOSURE, fallback: null } }

  const header = [...(title ? [`{title: ${directiveValue(title)}}`] : []), ...(centre ? [`{key: ${centre.name}}`] : [])]
  const steps = [
    `Open ${destination}`,
    `Paste the whole chart${header.length ? ', with the header lines above it' : ''}, unchanged, and press Analyse.`,
    ...(centre ? [`Set the key to ${centre.name} with the key picker: Distonic does not read the {key} line.`] : []),
  ]
  return { ok: true, value: { ...base, status: 'too_long', url: null, disclosure: null, fallback: { header_lines: header, steps } } }
}

export function handoffText(r: HandoffResult): string {
  const carried = [
    'the chart exactly as supplied',
    ...(r.carries.title ? [`the title "${r.carries.title}"`] : []),
    ...(r.carries.key_override ? [`the assumed key, ${r.carries.key_override.name}`] : ['no assumed key (Distonic detects the key itself)']),
  ]
  if (r.status === 'link')
    return [
      `Open in Distonic: ${r.url}`,
      r.disclosure!,
      `It carries ${carried.join(', ')}.${r.carries.not_carried.length ? ` Not carried: ${r.carries.not_carried.join(', ')}.` : ''}`,
      r.note,
    ].join('\n')
  return [
    `This chart is too long for a Distonic link: the link would be ${r.url_bytes.toLocaleString('en')} bytes, and the limit is ${r.limit_bytes.toLocaleString('en')}. Nothing was shortened, and no link was made.`,
    ...r.fallback!.steps.map((s, i) => `${i + 1}. ${s}`),
    ...(r.fallback!.header_lines.length ? ['Header lines:', ...r.fallback!.header_lines] : []),
  ].join('\n')
}

const CentreSchema = z.object({ tonic: z.string(), mode: z.string(), name: z.string() }).strict()

/** Checked on every answer before it is sent, as the analysis schemas are. Not advertised (discovery budget, D527). */
export const HandoffResultSchema = z
  .object({
    handoff_version: z.literal(HANDOFF_VERSION),
    engine_version: z.string(),
    request_id: z.string(),
    status: z.enum(['link', 'too_long']),
    destination: z.string().refine((d) => HANDOFF_ORIGINS.some((o) => d === `${o}/`)),
    url: z.string().nullable(),
    url_bytes: z.number().int().min(0),
    limit_bytes: z.literal(MAX_URL_BYTES),
    byte_counting: z.literal('utf8_bytes_of_complete_url'),
    disclosure: z.literal(DISCLOSURE).nullable(),
    carries: z.object({ chart: z.literal('exact'), title: z.string().nullable(), key_override: CentreSchema.nullable(), not_carried: z.array(z.string()) }).strict(),
    fallback: z.object({ header_lines: z.array(z.string()), steps: z.array(z.string()) }).strict().nullable(),
    note: z.string(),
  })
  .strict()
  .refine((r) =>
    r.status === 'link'
      ? r.url !== null && r.disclosure === DISCLOSURE && r.fallback === null && utf8Bytes(r.url) === r.url_bytes && r.url_bytes <= MAX_URL_BYTES && r.url.startsWith(`${r.destination}#s=1.`)
      : r.url === null && r.disclosure === null && r.fallback !== null,
  )
