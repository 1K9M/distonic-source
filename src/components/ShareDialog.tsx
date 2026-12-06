import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../lib/i18n/useLocale'
import type { PublishOutcome } from '../lib/gallery'
import type { ShareOutcome } from '../lib/share'
import { VideoShareRow, type ReelHooks } from './VideoShareRow'

/**
 * Share: two ways out, one of them public.
 *
 * Two lines, one choice each (the owner asked for it light): a private
 * link — chords + lyrics, what it always was (D366/D367), encrypted, the
 * key only in the link — or a public link — the chord progression only,
 * a gallery page anyone can find (phase 71). The public form opens only
 * when chosen: title (required, the page is named by it), artist, and one
 * sentence saying it is public and the words are never sent.
 *
 * With flag `flight.video`, a third line between them (D493): video + link —
 * the chord flight as a reel with its chords strummed, made here on the
 * device, then shared with a second tap (a share sheet needs a fresh one).
 */
export function ShareDialog({
  open,
  onClose,
  onPrivateLink,
  onPublish,
  initialTitle,
  initialArtist,
  video,
}: {
  open: boolean
  onClose: () => void
  onPrivateLink: () => Promise<ShareOutcome>
  onPublish: (title: string, artist: string) => Promise<PublishOutcome>
  initialTitle: string
  initialArtist: string
  /** Video + link (flag `flight.video`): the reel's hooks; its link is the private one, made once the reel is. */
  video?: ReelHooks & { link: () => Promise<string | null> }
}) {
  const { t } = useLocale()
  const [title, setTitle] = useState(initialTitle)
  const [artist, setArtist] = useState(initialArtist)
  const [privateState, setPrivateState] = useState<ShareOutcome | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [result, setResult] = useState<PublishOutcome | null>(null)
  const [copied, setCopied] = useState(false)
  const [publicOpen, setPublicOpen] = useState(false)
  /** D1: publishing needs an explicit acknowledgement that the chart becomes public. */
  const [confirmed, setConfirmed] = useState(false)
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const privateNow = async () => {
    const r = await onPrivateLink()
    if (r === 'shared') return onClose()
    setPrivateState(r)
    setTimeout(() => setPrivateState(null), 2000)
  }
  const publishNow = async () => {
    if (!title.trim() || publishing || !confirmed) return
    setPublishing(true)
    setResult(null)
    try {
      setResult(await onPublish(title, artist))
    } finally {
      setPublishing(false)
    }
  }
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* the link is on screen to select */
    }
  }
  const reasonText = (reason: string) =>
    reason === 'title' ? t.galleryReasonTitle
    : reason === 'artist' ? t.galleryReasonArtist
    : reason === 'quota' ? t.galleryReasonQuota
    : reason === 'network' ? t.galleryReasonNetwork
    : t.galleryReasonChords

  const field = 'w-full rounded border border-[#1e232e] bg-[#0b0d12] px-2.5 py-1.5 text-[13px] text-[#e6ebf5] outline-none focus:border-[#3ddc97]'
  const button = 'cursor-pointer rounded border px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        className="w-full max-w-[26rem] rounded-lg border border-[#1e232e] bg-[#0f1218] p-4 text-[#c3cad8] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="share-dialog-title" className="font-mono text-[11px] tracking-[0.2em] text-[#9aa4b8] uppercase">
            {t.shareDialogTitle}
          </h2>
          <button type="button" onClick={onClose} aria-label={t.close} className="cursor-pointer px-1 font-mono text-[12px] text-[#6b7488] hover:text-[#e6ebf5]">
            {'✕'}
          </button>
        </div>

        {/* Two choices, one line each; the public one opens its form on request. */}
        <button
          ref={first}
          type="button"
          onClick={() => void privateNow()}
          className="mb-2 flex w-full cursor-pointer items-baseline justify-between rounded border border-[#1e232e] px-3 py-2.5 text-left transition-colors hover:border-[#3ddc97]"
        >
          <span className="text-[13.5px] text-[#e6ebf5]">
            {privateState === 'copied' ? t.shareCopied : privateState === 'failed' ? t.shareFailed : privateState === 'too-long' ? t.shareTooLong : t.sharePrivate}
          </span>
          <span className="text-[12px] text-[#6b7488]">{t.sharePrivateSub}</span>
        </button>

        {video && <VideoShareRow hooks={video} link={video.link} onShared={onClose} />}

        <button
          type="button"
          onClick={() => setPublicOpen(true)}
          aria-expanded={publicOpen}
          className={`flex w-full cursor-pointer items-baseline justify-between rounded border px-3 py-2.5 text-left transition-colors hover:border-[#3ddc97] ${publicOpen ? 'border-[#3ddc97]' : 'border-[#1e232e]'}`}
        >
          <span className="text-[13.5px] text-[#e6ebf5]">{t.sharePublish}</span>
          <span className="text-[12px] text-[#6b7488]">{t.sharePublishSub}</span>
        </button>

        {publicOpen && (
          <section className="mt-3">
            {result?.ok ? (
              <div className="text-[12.5px]">
                <p className="mb-1.5">{result.existing ? t.galleryExisting : t.sharePublished}</p>
                <p className="mb-2 font-mono text-[12px] break-all text-[#3ddc97]">{result.url}</p>
                <button type="button" onClick={() => void copy(result.url)} className={`${button} border-[#3ddc97] text-[#3ddc97] hover:bg-[#3ddc97]/10`}>
                  {copied ? t.shareCopied : t.copyLink}
                </button>
              </div>
            ) : (
              <>
                <label className="mb-2 block text-[12px] text-[#9aa4b8]">
                  <span className="mb-1 block">{t.shareTitleLabel}</span>
                  <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} autoFocus />
                </label>
                <label className="mb-2 block text-[12px] text-[#9aa4b8]">
                  <span className="mb-1 block">{t.shareArtistLabel}</span>
                  <input className={field} value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={80} />
                </label>
                <p className="mb-2 text-[12px] leading-relaxed text-[#6b7488]">{t.sharePublishConsent}</p>
                <label className="mb-2.5 flex cursor-pointer items-center gap-2 text-[12.5px] text-[#c3cad8]">
                  <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="accent-[#3ddc97]" />
                  {t.sharePublishConfirm}
                </label>
                {result && !result.ok && (
                  <p role="alert" className="mb-2 text-[12px] text-[#ffb020]">{reasonText(result.reason)}</p>
                )}
                <button
                  type="button"
                  onClick={() => void publishNow()}
                  disabled={!title.trim() || publishing || !confirmed}
                  className={`${button} border-[#3ddc97] text-[#3ddc97] hover:bg-[#3ddc97]/10`}
                >
                  {publishing ? t.sharePublishing : t.sharePublishButton}
                </button>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
