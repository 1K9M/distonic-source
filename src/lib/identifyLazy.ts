import type { Identification } from './identify'

/**
 * `identify.ts` with its index loaded on demand.
 *
 * The song index is ~240 KB of JSON (92 KB gzip) and was most of the main
 * bundle's headroom. It now ships as a chunk of its own: the app starts
 * loading it on start-up and `identifySong` answers "no match" until it lands
 * — the outcome a miss already has (the sheet is saved unnamed), and in
 * practice nobody can paste and press Analyse before a same-origin chunk
 * arrives. The one path that runs before any user action, opening a shared
 * link, waits for `loadIdentify()` first.
 */
let lib: typeof import('./identify') | null = null
let loading: Promise<void> | null = null

export function loadIdentify(): Promise<void> {
  loading ??= import('./identify').then((m) => {
    lib = m
  })
  return loading
}

export function identifySong(symbols: string[]): Identification | null {
  return lib ? lib.identifySong(symbols) : null
}
