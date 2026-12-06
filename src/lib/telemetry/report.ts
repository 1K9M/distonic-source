/**
 * What the page reports, for performance analysis (ADR-013, as amended for
 * Stage A: no sheet text, ever, on the automatic path).
 *
 * One request per analysis to `/telemetry` on this origin: a profile of the
 * sheet — counts, format, language — the stage timings and the detected key.
 * Never the sheet. An error goes to `/errors` with no message and no URL at
 * all (errors.ts, D533). A sheet leaves the browser by one explicit action
 * only: ticking "send this sheet with the report" in the Wrong? dialog,
 * which posts to `/report`. Those three are the only paths this directory
 * may name (guardrails.test.ts). Nothing here
 * waits for an answer, reads one, or can throw into the app: reporting is
 * fire and forget, and a person whose report was dropped notices nothing.
 *
 * `timed()` is how the analysis path reports how long each stage took
 * without the app carrying a stopwatch: each stage wraps itself, the last
 * reading per label is kept, and the report picks them up.
 */

import { isChordLine } from '../parser'
import type { EventDetail, EventName, ProductEvent } from './events'
import type { ClientErrorReport } from './errors'
import type { Song } from '../types'

export interface Profile {
  /** UTF-8 size of the sheet — the one thing about its text that is sent. */
  bytes: number
  lines: number
  chords: number
  distinct: number
  sections: number
  format: 'ug' | 'chordpro' | 'mixed' | 'unknown'
  hasLyrics: boolean
  warnings: number
}

export interface Timings {
  parse?: number
  detect?: number
  analyse?: number
}

export interface AnalysisReport {
  kind: 'analysis'
  profile: Profile
  timings: Timings
  key: string | null
  confidence: number | null
  locale: string
}

/** The Wrong? dialog's report: chords and the correction, plus the sheet only when asked. */
export interface WrongReport {
  kind: 'report'
  correction: string
  chords: string
  sheet: string
  profile: Profile
  key: string | null
  confidence: number | null
  locale: string
}

export type Report = AnalysisReport | ClientErrorReport | WrongReport | ProductEvent

/** The server refuses larger; do not send what will be dropped. */
export const MAX_SHEET_BYTES = 64 * 1024
/** What /report takes on the wire — the serialised JSON, escapes and all. */
export const MAX_REPORT_BYTES = 80 * 1024

/** What the profile can tell without the sheet: shape, not content. */
export function profile(sheet: string, song: Song, chordSymbols: string[]): Profile {
  const lines = song.sections.reduce((n, s) => n + s.lines.length, 0)
  // A bracketed chord, as distinct from a bracketed section name: [Am7/G] yes, [Bridge] no.
  const bracketed = /\[[A-G](?:[#b]|maj|min|dim|aug|sus|add|m|\d|\/[A-G][#b]?|\+|°|ø)*\]/.test(sheet)
  const chordLines = sheet.split('\n').some((l) => isChordLine(l.trim()))
  const format: Profile['format'] =
    bracketed && chordLines ? 'mixed' : bracketed ? 'chordpro' : chordLines ? 'ug' : 'unknown'
  return {
    bytes: new TextEncoder().encode(sheet).length,
    lines,
    chords: chordSymbols.length,
    distinct: new Set(chordSymbols).size,
    sections: song.sections.length,
    format,
    hasLyrics: song.sections.some((s) => s.lines.some((l) => l.lyric.trim().length > 0)),
    warnings: song.warnings.length,
  }
}

// ------------------------------------------------------------- timings ---

const readings = new Map<string, number>()

/** Run `fn`, remember how long it took under `label`, return its result. */
export function timed<T>(label: keyof Timings, fn: () => T): T {
  const t0 = performance.now()
  try {
    return fn()
  } finally {
    readings.set(label, performance.now() - t0)
  }
}

/** The last reading per stage, and forget them so a stale one is never reported. */
export function takeTimings(): Timings {
  const out: Timings = {}
  for (const k of ['parse', 'detect', 'analyse'] as const) {
    const v = readings.get(k)
    if (v !== undefined) out[k] = Math.round(v * 100) / 100
  }
  readings.clear()
  return out
}

// ---------------------------------------------------------------- send ---

export type Sender = (report: Report) => void

/**
 * `keepalive` so a report survives the tab closing behind it. The catch is
 * total on purpose: no fetch, no network, a 4xx, a 5xx — none of it is the
 * app's business. Three paths, spelled out as literals so the guardrail can
 * read them: the automatic two never carry a sheet, the explicit one may.
 */
const send = (path: '/telemetry' | '/report' | '/errors', report: Report) => {
  try {
    const init = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(report),
      keepalive: true,
      credentials: 'same-origin' as const,
    }
    void (path === '/report' ? fetch('/report', init) : path === '/errors' ? fetch('/errors', init) : fetch('/telemetry', init)).catch(() => {})
  } catch {
    /* no fetch here; that is fine */
  }
}
export const httpSender: Sender = (report) => send(report.kind === 'report' ? '/report' : report.kind === 'error' ? '/errors' : '/telemetry', report)

let sender: Sender = httpSender
/** Tests swap the sender; the app never does. */
export function setSender(s: Sender): void {
  sender = s
}

const fits = (sheet: string) => sheet.length <= MAX_SHEET_BYTES && new TextEncoder().encode(sheet).length <= MAX_SHEET_BYTES

export function reportAnalysis(r: Omit<AnalysisReport, 'kind'>): void {
  if (r.profile.chords === 0 && r.profile.lines === 0) return
  sender({ kind: 'analysis', ...r })
}

/**
 * The Wrong? dialog (R11). Somebody pressed a button, so this waits for the
 * answer and says what happened: `sent` only on a 204, `failed` otherwise —
 * offline, refused, a 5xx. The sheet goes only when `withSheet` is true —
 * the box the person ticked — and only if the *serialised* report fits what
 * the server takes on the wire, escapes and multi-byte characters counted;
 * when it does not, the report goes without it and `attached` says so. A
 * plain fetch, not keepalive: the dialog is open and waiting.
 */
export interface WrongOutcome {
  status: 'sent' | 'failed'
  attached: boolean
}

const bytes = (s: string) => new TextEncoder().encode(s).length

export async function sendWrongReport(r: Omit<WrongReport, 'kind' | 'sheet'>, sheet: string, withSheet: boolean): Promise<WrongOutcome> {
  let report: WrongReport = { kind: 'report', ...r, sheet: withSheet && fits(sheet) ? sheet : '' }
  let attached = report.sheet !== ''
  if (attached && bytes(JSON.stringify(report)) > MAX_REPORT_BYTES) {
    report = { ...report, sheet: '' }
    attached = false
  }
  try {
    const res = await fetch('/report', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(report),
      credentials: 'same-origin',
    })
    return { status: res.status === 204 ? 'sent' : 'failed', attached }
  } catch {
    return { status: 'failed', attached }
  }
}

/** Kept for the tests that swap the sender; the dialog uses sendWrongReport. */
export function reportWrong(r: Omit<WrongReport, 'kind' | 'sheet'>, sheet: string, withSheet: boolean): void {
  sender({ kind: 'report', ...r, sheet: withSheet && fits(sheet) ? sheet : '' })
}

// --------------------------------------------------------------- events ---

/** A product event (P5): a name from the schema and, for some, one word from its list. Fire and forget. */
export function reportEvent<N extends EventName>(name: N, ...detail: EventDetail<N> extends null ? [] : [EventDetail<N>]): void {
  sender({ kind: 'event', name, detail: (detail[0] as string | undefined) ?? null })
}

// --------------------------------------------------------------- errors ---

/**
 * A client error (D533): built by errors.ts with no message, no URL and no
 * content, sent fire and forget. Replaces the crash report, which carried the
 * message text — and a message can carry what was pasted.
 */
export function reportError(r: ClientErrorReport): void {
  sender(r)
}
