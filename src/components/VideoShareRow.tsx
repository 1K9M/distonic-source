import { useEffect, useRef, useState } from 'react'
import { fill } from '../lib/i18n/chrome'
import { useLocale } from '../lib/i18n/useLocale'
import type { ReelShareOutcome } from '../lib/share/video'

/** A made reel, or why there is none. */
export type MadeReel = { ok: true; file: File; seconds: number } | { ok: false; reason: 'unsupported' | 'cancelled' | 'failed' }

/** What the app hands a share dialog to make and send a reel (flag `flight.video`). */
export interface ReelHooks {
  make: (onProgress: (done: number) => void, signal: AbortSignal) => Promise<MadeReel>
  share: (file: File, url: string) => Promise<ReelShareOutcome>
}

type State =
  | { state: 'idle' }
  | { state: 'making'; done: number }
  | { state: 'ready'; file: File; url: string; seconds: number }
  | { state: 'saved' | 'unsupported' | 'failed' | 'too-long' }

/**
 * Video + link (D493): one line in a share dialog. The first tap makes the
 * reel here, with progress and Cancel; the second shares it — a share sheet
 * needs a fresh tap, and making takes longer than a tap stays fresh. The
 * link it carries comes from the dialog: a private link (made only once the
 * reel is, so a cancelled reel leaves nothing on the server) or the gallery
 * page's address.
 */
export function VideoShareRow({ hooks, link, onShared }: { hooks: ReelHooks; link: () => Promise<string | null>; onShared?: () => void }) {
  const { t } = useLocale()
  const [reel, setReel] = useState<State>({ state: 'idle' })
  const making = useRef<AbortController | null>(null)

  // Leaving the dialog stops a reel being made.
  useEffect(() => () => making.current?.abort(), [])

  const make = async () => {
    if (reel.state === 'making') return
    const abort = new AbortController()
    making.current = abort
    setReel({ state: 'making', done: 0 })
    const r = await hooks.make((done) => setReel((was) => (was.state === 'making' ? { state: 'making', done } : was)), abort.signal)
    const url = r.ok && !abort.signal.aborted ? await link() : null
    if (making.current === abort) making.current = null
    if (abort.signal.aborted) return
    if (!r.ok) setReel(r.reason === 'cancelled' ? { state: 'idle' } : { state: r.reason })
    else setReel(url ? { state: 'ready', file: r.file, url, seconds: r.seconds } : { state: 'too-long' })
  }
  const cancel = () => {
    making.current?.abort()
    making.current = null
    setReel({ state: 'idle' })
  }
  const share = async () => {
    if (reel.state !== 'ready') return
    const r = await hooks.share(reel.file, reel.url)
    if (r === 'shared') return onShared?.()
    setReel(r === 'saved' ? { state: 'saved' } : { state: 'failed' })
  }

  return (
    <div className="mb-2" data-share-video={reel.state}>
      {reel.state === 'making' ? (
        <div className="flex w-full items-center gap-3 rounded border border-[#3ddc97] px-3 py-2.5">
          <span className="flex-1 text-[13.5px] text-[#e6ebf5]" role="status" aria-live="polite">
            {fill(t.shareVideoMaking, { pct: String(Math.floor(reel.done * 100)) })}
          </span>
          <span className="h-1 w-20 overflow-hidden rounded bg-[#1e232e]" aria-hidden="true">
            <span className="block h-full bg-[#3ddc97]" style={{ width: `${Math.round(reel.done * 100)}%` }} />
          </span>
          <button type="button" onClick={cancel} className="min-h-[36px] cursor-pointer text-[12px] text-[#9aa4b8] hover:text-[#e6ebf5]">
            {t.shareVideoCancel}
          </button>
        </div>
      ) : reel.state === 'ready' ? (
        <button
          type="button"
          onClick={() => void share()}
          autoFocus
          className="flex w-full cursor-pointer items-baseline justify-between gap-3 rounded border border-[#3ddc97] bg-[#3ddc97]/10 px-3 py-2.5 text-left transition-colors hover:bg-[#3ddc97]/20"
        >
          <span className="text-[13.5px] text-[#3ddc97]">{t.shareVideoReady}</span>
          <span className="text-[12px] text-[#9aa4b8]">{fill(t.shareVideoReadySub, { seconds: String(Math.round(reel.seconds)) })}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void make()}
          disabled={reel.state === 'unsupported'}
          className="flex w-full cursor-pointer items-baseline justify-between gap-3 rounded border border-[#1e232e] px-3 py-2.5 text-left transition-colors hover:border-[#3ddc97] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="text-[13.5px] text-[#e6ebf5]">
            {reel.state === 'saved' ? t.shareVideoSaved
              : reel.state === 'unsupported' ? t.shareVideoUnsupported
              : reel.state === 'failed' ? t.shareVideoFailed
              : reel.state === 'too-long' ? t.shareTooLong
              : t.shareVideo}
          </span>
          <span className="text-[12px] text-[#6b7488]">{t.shareVideoSub}</span>
        </button>
      )}
    </div>
  )
}
