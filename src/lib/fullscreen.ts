/**
 * Full screen.
 *
 * The difference between something you read *about* music at a desk and
 * something that is open *while you play*. Three behaviours the browser has
 * to be asked for, each the difference between usable and not on a tablet
 * propped up in front of you:
 *
 *   - the browser's own chrome must go, which is `requestFullscreen` where it
 *     exists and, where it does not (an iPhone), hiding our own chrome and
 *     calling that full screen — the posture is the same
 *   - the screen must not sleep, because an analysis that goes black after
 *     thirty seconds is not on a stand, it is off
 *   - the scroll position must survive a reload, because you are mid-song and
 *     the connection dropped
 *
 * This was "music stand" until 2026-09-14, a switch buried in the view menu
 * that persisted across reloads. It is a button now, in the header, and does
 * not persist: a browser will not re-enter full screen without a gesture, so
 * a remembered preference could only ever come back half-honoured.
 */

const SCROLL_KEY = 'harmony.stand.scroll.v1'

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}
type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }

/** True where the browser will take the whole screen when asked. */
export function canGoFullscreen(): boolean {
  if (typeof document === 'undefined') return false
  const el = document.documentElement as FullscreenElement
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function'
}

export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false
  const d = document as FullscreenDocument
  return Boolean(d.fullscreenElement ?? d.webkitFullscreenElement)
}

/** Ask. Resolves true if the browser went full screen, false if it would not. */
export async function requestFullscreen(): Promise<boolean> {
  const el = document.documentElement as FullscreenElement
  try {
    if (typeof el.requestFullscreen === 'function') await el.requestFullscreen()
    else if (typeof el.webkitRequestFullscreen === 'function') await el.webkitRequestFullscreen()
    else return false
    return true
  } catch {
    return false
  }
}

export async function exitFullscreen(): Promise<void> {
  const d = document as FullscreenDocument
  try {
    if (d.fullscreenElement && typeof d.exitFullscreen === 'function') await d.exitFullscreen()
    else if (d.webkitFullscreenElement && typeof d.webkitExitFullscreen === 'function') await d.webkitExitFullscreen()
  } catch {
    /* already out */
  }
}

/** Both spellings of the event; the handler is told the current state. */
export function onFullscreenChange(fn: (full: boolean) => void): () => void {
  const h = () => fn(isFullscreen())
  document.addEventListener('fullscreenchange', h)
  document.addEventListener('webkitfullscreenchange', h)
  return () => {
    document.removeEventListener('fullscreenchange', h)
    document.removeEventListener('webkitfullscreenchange', h)
  }
}

/**
 * Keep the screen awake while full screen is on.
 *
 * The lock is dropped by the browser whenever the tab is hidden and has to be
 * taken again on return — that is the API working as designed, not a failure,
 * so the visibility listener is part of the feature rather than a workaround.
 * Returns a function that releases everything.
 */
export function keepAwake(): () => void {
  type Sentinel = { release: () => Promise<void>; addEventListener?: (t: 'release', f: () => void) => void }
  const nav = navigator as Navigator & {
    wakeLock?: { request: (t: 'screen') => Promise<Sentinel> }
  }
  if (!nav.wakeLock) return () => {}

  let sentinel: Sentinel | null = null
  let live = true
  let acquiring: Promise<void> | null = null

  const release = (s: Sentinel | null) => {
    if (s) void s.release().catch(() => {})
  }

  /*
    One acquisition at a time, and a sentinel that lands late — after
    cleanup, or after the page hid, or after another was granted — is
    released on arrival rather than kept (R10). The browser releases a
    lock itself when the tab hides; the 'release' event drops our reference
    so we do not later "release" a lock that is already gone and keep none.
  */
  const take = () => {
    if (!live || document.visibilityState !== 'visible' || acquiring) return
    acquiring = (async () => {
      let got: Sentinel | null = null
      try {
        got = (await nav.wakeLock!.request('screen')) ?? null
      } catch {
        /* denied, low battery, or not permitted — the app still works */
      }
      if (!got) return
      if (!live || document.visibilityState !== 'visible') {
        release(got)
        return
      }
      release(sentinel)
      sentinel = got
      got.addEventListener?.('release', () => {
        if (sentinel === got) sentinel = null
      })
    })().finally(() => {
      acquiring = null
    })
  }
  const onVisible = () => take()

  take()
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    live = false
    document.removeEventListener('visibilitychange', onVisible)
    release(sentinel)
    sentinel = null
  }
}

export function rememberScroll(top: number): void {
  try {
    sessionStorage.setItem(SCROLL_KEY, String(Math.round(top)))
  } catch {
    /* private mode */
  }
}

export function recallScroll(): number {
  try {
    return Number(sessionStorage.getItem(SCROLL_KEY) ?? 0) || 0
  } catch {
    return 0
  }
}
