import { useEffect, useRef, useState } from 'react'

import { publishStrings } from '../lib/i18n/publish'
import { useLocale } from '../lib/i18n/useLocale'
import type { PublishResult } from '../lib/publishing'
import { withFlight } from '../lib/share'
import { reportEvent } from '../lib/telemetry/report'
import { useShareExtras } from './shareExtras'
import { Suggest } from './Suggest'
import { VideoShareRow } from './VideoShareRow'

/**
 * Save and Share (phase 82, blocks 1 and 2), one dialog in two modes.
 *
 * Save: title, artist, and "Add to the gallery" — ticked by default, and
 * unticking is remembered for this browser only. The button says what will
 * happen. Share: the same fields, artist required ("Unknown artist" counts),
 * and one button, Publish. Both show the same outcome panel, which says in
 * plain words what happened — saved here and not published, live, updated,
 * already there — and offers the one next step that makes sense.
 */

const TICK_KEY = 'harmony.publishDefault.v1'
export function publishDefault(): boolean {
  try {
    return localStorage.getItem(TICK_KEY) !== '0'
  } catch {
    return true
  }
}
function rememberTick(on: boolean): void {
  try {
    if (on) localStorage.removeItem(TICK_KEY)
    else localStorage.setItem(TICK_KEY, '0')
  } catch {
    /* private mode: the default simply stays ticked */
  }
}

export interface Fields {
  title: string
  artist: string
  publish: boolean
}

export interface PublishDialogProps {
  mode: 'save' | 'share'
  initialTitle: string
  initialArtist: string
  onClose: () => void
  /** Save (and publish when asked). Resolves with the publishing outcome, or null when only saved. */
  onSubmit: (f: Fields) => Promise<PublishResult | null>
  /** Retry after a failure, or "publish as another version": the song is already saved. */
  onPublishAgain: (f: Fields, asNewVersion: boolean) => Promise<PublishResult>
  /** This browser holds the edit token for the entry: Undo takes the page down (the song stays saved). */
  onUnpublish?: () => Promise<boolean>
  /** Share with a title and artist already known: publish at once, no form (owner, 2026-09-28). */
  autoSubmit?: boolean
}

export function PublishDialog(p: PublishDialogProps) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const [title, setTitle] = useState(p.initialTitle)
  const [artist, setArtist] = useState(p.initialArtist)
  const [tick, setTick] = useState(p.mode === 'share' ? true : publishDefault())
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<PublishResult | null | undefined>(undefined)
  const [gone, setGone] = useState(false)
  const [missingArtist, setMissingArtist] = useState(false)
  const box = useRef<HTMLFormElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') p.onClose()
    }
    window.addEventListener('keydown', onKey)
    // Focus stays inside while the dialog is open (Tab wraps).
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !box.current) return
      const f = [...box.current.querySelectorAll<HTMLElement>('input, button, a[href]')].filter((x) => !x.hasAttribute('disabled'))
      if (f.length === 0) return
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault()
        f[f.length - 1].focus()
      } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
        e.preventDefault()
        f[0].focus()
      }
    }
    window.addEventListener('keydown', trap)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', trap)
    }
  }, [p])

  const fields = (): Fields => ({ title: title.trim(), artist: artist.trim(), publish: tick })
  const run = async (fn: () => Promise<PublishResult | null>) => {
    setBusy(true)
    try {
      setResult(await fn())
    } finally {
      setBusy(false)
    }
  }
  const submit = async () => {
    if (busy || !title.trim()) return
    if (p.mode === 'share' && !artist.trim()) {
      setMissingArtist(true)
      return
    }
    if (p.mode === 'save') rememberTick(tick)
    const f = fields()
    await run(() => p.onSubmit(f))
  }

  // Saved and not published, nothing to say beyond it: close.
  useEffect(() => {
    if (result === null) p.onClose()
  }, [result, p])
  // Share of a song that already has its name: straight to publishing.
  const started = useRef(false)
  useEffect(() => {
    if (!p.autoSubmit || started.current) return
    started.current = true
    void submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const heading = p.mode === 'share' ? w.shareHeading : w.saveHeading
  const button = p.mode === 'share' ? (busy ? w.publishing : w.publish) : busy ? w.saving : tick ? w.saveAndPublish : w.saveOnly
  const inputClass = 'mt-1 w-full rounded border border-[#1e232e] bg-[#0a0c10] px-2.5 py-2 text-[14px] text-[#e6ebf5] outline-none focus:border-[#3ddc97]/60'

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onClick={p.onClose}>
      <form
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        className="w-full max-w-md rounded border border-[#2b3243] bg-[#0d0f14] p-4"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        data-publish-dialog={p.mode}
      >
        {/* Once published, the dialog is the link and nothing else (owner, 2026-09-28): no heading, no OK. */}
        {(result === undefined || result === null) && !(p.autoSubmit && busy) && <h2 className="text-[15px] font-semibold text-[#e6ebf5]">{heading}</h2>}
        {p.autoSubmit && busy && result === undefined ? (
          <p role="status" className="text-[13.5px] text-[#c3cad8]">
            {w.publishing}
          </p>
        ) : result === undefined || result === null ? (
          <>
            <label className="mt-3 block text-[12px] text-[#9aa4b8]" htmlFor="pd-title">
              {w.fieldTitle}
            </label>
            <Suggest
              id="pd-title"
              kind="title"
              label={w.fieldTitle}
              autoFocus
              value={title}
              artist={artist}
              onChange={setTitle}
              onPick={(x) => {
                if (x.artist && !artist.trim()) setArtist(x.artist)
              }}
              placeholder={w.titlePlaceholder}
              className={inputClass}
            />
            <label className="mt-3 block text-[12px] text-[#9aa4b8]" htmlFor="pd-artist">
              {w.fieldArtist}
            </label>
            <Suggest
              id="pd-artist"
              kind="artist"
              label={w.fieldArtist}
              value={artist}
              onChange={(v) => {
                setArtist(v)
                setMissingArtist(false)
              }}
              offerUnknown
              placeholder={w.artistPlaceholder}
              className={inputClass}
            />
            {missingArtist && (
              <p role="alert" className="mt-1 text-[12px] text-[#ffb020]">
                {w.artistRequired}
              </p>
            )}
            {p.mode === 'save' && (
              <label className="mt-4 flex cursor-pointer items-center gap-2 text-[13px] text-[#e6ebf5]">
                <input type="checkbox" checked={tick} onChange={(e) => setTick(e.target.checked)} className="h-4 w-4 accent-[#3ddc97]" />
                {w.addToGallery}
              </label>
            )}
            {(tick || p.mode === 'share') && <p className="mt-1.5 text-[12px] leading-snug text-[#6b7488]">{w.disclaimer}</p>}
            <div className="mt-4 flex items-center justify-end gap-2">
              <button type="button" onClick={p.onClose} className="min-h-[40px] cursor-pointer rounded border border-[#1e232e] px-3 text-[13px] text-[#9aa4b8] hover:text-[#e6ebf5]">
                {w.cancel}
              </button>
              <button type="submit" disabled={busy || !title.trim()} className="min-h-[40px] cursor-pointer rounded bg-[#3ddc97] px-4 text-[13px] font-semibold text-[#07080b] disabled:cursor-default disabled:opacity-50" data-publish-submit>
                {button}
              </button>
            </div>
          </>
        ) : (
          <Outcome
            result={result}
            busy={busy}
            gone={gone}
            title={title}
            onClose={p.onClose}
            onRetry={() => run(() => p.onPublishAgain(fields(), false))}
            onAnother={() => run(() => p.onPublishAgain(fields(), true))}
            onUnpublish={
              p.onUnpublish && result.kind === 'published'
                ? async () => {
                    if (await p.onUnpublish!()) {
                      setGone(true)
                      p.onClose()
                    }
                  }
                : undefined
            }
          />
        )}
      </form>
    </div>
  )
}

function Outcome({ result, busy, gone, title, onClose, onRetry, onAnother, onUnpublish }: { result: PublishResult; busy: boolean; gone: boolean; title: string; onClose: () => void; onRetry: () => void; onAnother: () => void; onUnpublish?: () => void }) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const small = 'min-h-[40px] cursor-pointer rounded border border-[#2b3243] px-3 text-[13px] text-[#e6ebf5] hover:border-[#3ddc97]/60 disabled:opacity-50'
  const done = (
    <button type="button" onClick={onClose} className={small}>
      OK
    </button>
  )
  const open = (url: string) => (
    <a href={url.replace('https://distonic.app', '')} className={`${small} inline-flex items-center`}>
      {w.openIt}
    </a>
  )
  const say = (text: string) => (
    <p role="status" className="mt-3 text-[13.5px] leading-snug text-[#c3cad8]">
      {text}
    </p>
  )
  switch (result.kind) {
    case 'published':
    case 'updated':
      // The link, copy and share — and Undo right after a first publish, which takes the page down and keeps the song.
      return (
        <>
          {gone ? say(w.unpublished) : <LivePanel url={result.url} title={title} />}
          {onUnpublish && !gone && (
            <div className="mt-3 flex justify-end">
              <button type="button" disabled={busy} onClick={onUnpublish} className={small} data-publish-undo>
                {w.undo}
              </button>
            </div>
          )}
        </>
      )
    case 'existing':
      return (
        <>
          {say(w.existing)}
          <div className="mt-4 flex justify-end gap-2">
            {open(result.url)}
            {done}
          </div>
        </>
      )
    case 'group':
    case 'token-missing':
    case 'revision':
      return (
        <>
          {say(result.kind === 'group' ? w.group : result.kind === 'revision' ? w.revisionConflict : w.tokenMissing)}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {open(result.url)}
            <button type="button" disabled={busy} onClick={onAnother} className={small}>
              {w.publishAnother}
            </button>
          </div>
        </>
      )
    case 'failed':
      return (
        <>
          {say(w.savedNotPublished)}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={onRetry} className={small} data-publish-retry>
              {busy ? w.publishing : w.retry}
            </button>
            {done}
          </div>
        </>
      )
    case 'unavailable':
      return (
        <>
          {say(`${w.savedLocally} ${w.unavailable}`)}
          <div className="mt-4 flex justify-end">{done}</div>
        </>
      )
    case 'refused':
      return (
        <>
          {say(`${w.savedLocally} ${w.refused}${result.line ? ` (line ${result.line})` : ''}: ${result.reason}.`)}
          <div className="mt-4 flex justify-end">{done}</div>
        </>
      )
  }
}

/** The address, a copy button, and four share links — plain links, no SDK, nothing loaded from them. */
export function LivePanel({ url: page, title, heading }: { url: string; title: string; heading?: string }) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const [copied, setCopied] = useState(false)
  // D493: the link opens on the flight, and a reel of it can go with the link.
  const { flight, reel } = useShareExtras()
  const url = withFlight(page, flight)
  const text = `${title} — Distonic`
  const links: [string, 'x' | 'reddit' | 'whatsapp' | 'facebook', string][] = [
    ['X', 'x', `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`],
    ['Reddit', 'reddit', `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`],
    ['WhatsApp', 'whatsapp', `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`],
    ['Facebook', 'facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
  ]
  return (
    <div className="mt-3" data-live-panel>
      {heading && <p className="text-[14px] font-medium text-[#3ddc97]">{heading}</p>}
      <div className="mt-2 flex items-center gap-2">
        <input readOnly value={url} aria-label="URL" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded border border-[#1e232e] bg-[#0a0c10] px-2 py-1.5 font-mono text-[12px] text-[#e6ebf5]" />
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url)
              setCopied(true)
              reportEvent('share_click', 'copy')
              setTimeout(() => setCopied(false), 2000)
            } catch {
              /* the address is on screen to select */
            }
          }}
          className="min-h-[36px] cursor-pointer rounded border border-[#2b3243] px-3 text-[12.5px] text-[#e6ebf5]"
        >
          {copied ? w.copied : w.copyLink}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[#6b7488]">
        <span>{w.shareOn}</span>
        {links.map(([label, key, href]) => (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" onClick={() => reportEvent('share_click', key)} className="text-[#a7b0bd] underline decoration-dotted hover:text-[#e6ebf5]" data-share-intent={key}>
            {label}
          </a>
        ))}
      </div>
      {reel && (
        <div className="mt-3">
          <VideoShareRow hooks={reel} link={async () => url} />
        </div>
      )}
    </div>
  )
}


/** Share for a song that is already published: the link and the share buttons, nothing else. Escape or a click outside closes it. */
export function ShareOnly({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={w.share} className="w-full max-w-md rounded border border-[#2b3243] bg-[#0d0f14] p-4" onClick={(e) => e.stopPropagation()} data-share-only>
        <LivePanel url={url} title={title} />
      </div>
    </div>
  )
}
