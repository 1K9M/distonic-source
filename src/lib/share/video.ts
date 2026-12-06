/**
 * The reel leaves the way the link does (D493): through the phone's share
 * sheet, with the link as its text — or, where a browser cannot share files,
 * as a download, with the link put on the clipboard.
 *
 * Sharing is a second tap on purpose. Making a reel takes seconds, and a
 * browser (iOS Safari first) lets `navigator.share` run only inside a fresh
 * tap; so the dialog makes the file, then offers "share the video", and the
 * share runs in that tap.
 */

export type ReelShareOutcome = 'shared' | 'saved' | 'failed'

/** Whether this browser can encode a reel at all: WebCodecs, both halves. Codecs are checked when one is made. */
export function reelSupported(): boolean {
  return typeof VideoEncoder === 'function' && typeof AudioEncoder === 'function' && typeof document !== 'undefined'
}

export async function shareReel(file: File, url: string, title: string): Promise<ReelShareOutcome> {
  const nav = navigator as Navigator & {
    share?: (d: ShareData) => Promise<void>
    canShare?: (d: ShareData) => boolean
  }
  const data: ShareData = { files: [file], title, text: url }
  if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
    try {
      await nav.share(data)
      return 'shared'
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'shared'
      /* refused here — save it instead */
    }
  }
  try {
    const href = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = href
    a.download = file.name
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(href), 60_000)
  } catch {
    return 'failed'
  }
  await navigator.clipboard?.writeText(url).catch(() => {})
  return 'saved'
}
