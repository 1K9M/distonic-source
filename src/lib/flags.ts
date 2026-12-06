/**
 * Build-time and run-time switches.
 *
 * Sync (ADR-010/012) is built, tested and hidden: set `VITE_SYNC=1` at build
 * time (the tests do) and the library panel grows its Sync section again; the
 * server needs `HARMONY_SYNC=1` for the routes to answer. Neither is set in
 * production.
 *
 * Phase 82's blocks are run-time flags: the server writes the list it is
 * running with into `<meta name="distonic-flags">` on every page it serves
 * (server/flags.mjs), so the page and the server always agree and a block
 * is switched off by a config change, not a rebuild. Where no server wrote
 * one — `vite dev`, a test — `VITE_FLAGS` stands in.
 */
export const SYNC_ENABLED = import.meta.env.VITE_SYNC === '1'

export type Flag = 'ui.toolbar' | 'ui.save-dialog' | 'ui.share' | 'inventory' | 'votes' | 'growth' | 'home' | 'home.hero' | 'readings' | 'readings.r1' | 'readings.r2' | 'readings.r3' | 'overview' | 'stage.compact' | 'ui.accent-new-song' | 'feedback' | 'strip.outside' | 'thumbs.inline' | 'liner' | 'notes' | 'notes.i18n' | 'stack_view' | 'ui.map-views' | 'ui.mobile' | 'flight' | 'flight.video' | 'gallery.cards'

let flags: Set<string> | null = null

function read(): Set<string> {
  let raw = ''
  try {
    raw = document.querySelector('meta[name="distonic-flags"]')?.getAttribute('content') ?? ''
  } catch {
    raw = ''
  }
  if (!raw) raw = String(import.meta.env.VITE_FLAGS ?? '')
  return new Set(raw.split(',').map((x) => x.trim()).filter(Boolean))
}

export function flag(name: Flag): boolean {
  if (flags === null) flags = read()
  return flags.has(name)
}

/** Tests only: set the list, or pass null to read it again from the page. */
export function setFlagsForTest(list: Flag[] | null): void {
  flags = list === null ? null : new Set(list)
}
