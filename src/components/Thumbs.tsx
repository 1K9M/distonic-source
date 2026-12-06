import { useEffect, useState } from 'react'
import { api } from '../lib/api/transport'
import { flag } from '../lib/flags'
import { fill } from '../lib/i18n/learn'
import { publishStrings } from '../lib/i18n/publish'
import { useLocale } from '../lib/i18n/useLocale'
import { reportEvent } from '../lib/telemetry/report'

/**
 * 👍 / 👎 on a published song (phase 82, block 4) — small, and right under
 * the overview, where the reader has just been told what the song is
 * (2026-09-28). The count shown is the thumbs up only; a thumbs down is kept
 * for the control page. A thumbs down opens one box and Send: whatever the
 * person chooses to write goes to the control page with the page it is
 * about (flag `feedback`). Pressing your own vote again takes it back.
 */
export function Thumbs({ entryId, initial, inline = false }: { entryId: string; initial?: { up: number; mine: number }; inline?: boolean }) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const [state, setState] = useState<{ up: number; mine: number } | null>(initial ?? null)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [text, setText] = useState('')
  const [sent, setSent] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  useEffect(() => {
    if (initial) return
    let live = true
    void api()
      .votes(entryId)
      .then((r) => {
        if (live && r.status === 200 && r.body) setState({ up: Number(r.body.up) || 0, mine: Number(r.body.mine) || 0 })
      })
    return () => {
      live = false
    }
  }, [entryId, initial])

  const cast = async (value: 1 | -1) => {
    if (busy) return
    const next = state?.mine === value ? 0 : value
    setBusy(true)
    const r = await api().vote(entryId, next)
    setBusy(false)
    if (r.status === 200 && r.body) {
      setState({ up: Number(r.body.up) || 0, mine: Number(r.body.mine) || 0 })
      reportEvent('vote', next === 1 ? 'up' : next === -1 ? 'down' : 'clear')
      setAsking(next === -1 && flag('feedback') && sent !== 'sent')
    }
  }

  const send = async () => {
    const t = text.trim()
    if (!t || sent === 'sending') return
    setSent('sending')
    const r = await api().feedback(entryId, t.slice(0, 1000))
    setSent(r.status === 201 ? 'sent' : 'failed')
    if (r.status === 201) {
      setText('')
      setAsking(false)
    }
  }

  const btn = (on: boolean) =>
    `flex h-8 min-w-[40px] cursor-pointer items-center justify-center gap-1 rounded-full border px-2.5 text-[13px] transition-colors ${on ? 'border-[#7ad898] bg-[#7ad898]/10 text-[#e6ebf5]' : 'border-[#2b3243] text-[#9aa4b8] hover:border-[#7ad898]/60'}`
  return (
    <div className={inline ? 'relative' : 'mb-5'} data-thumbs data-inline={inline ? '1' : undefined}>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-pressed={state?.mine === 1} aria-label={w.like} title={w.like} disabled={busy} onClick={() => void cast(1)} className={btn(state?.mine === 1)}>
          <span aria-hidden>👍</span>
          {state && state.up > 0 && <span className="font-mono text-[11.5px]" data-thumbs-up>{state.up}</span>}
        </button>
        <button type="button" aria-pressed={state?.mine === -1} aria-label={w.dislike} title={w.dislike} disabled={busy} onClick={() => void cast(-1)} className={btn(state?.mine === -1)}>
          <span aria-hidden>👎</span>
        </button>
        {state && state.up > 0 && <span className="sr-only">{fill(w.likes, { n: state.up })}</span>}
        {sent === 'sent' && (
          <span role="status" className={`ml-1 text-[12px] text-[#7b8593] ${inline ? 'hidden sm:inline' : ''}`} data-feedback-sent>
            {w.feedbackSent}
          </span>
        )}
      </div>
      {asking && (
        <form
          className={inline ? 'absolute top-full right-0 z-30 mt-1 flex w-[min(360px,86vw)] flex-col gap-2 rounded border border-[#2b3243] bg-[#0d0f14] p-2 shadow-lg' : 'mt-2 flex max-w-[560px] flex-col gap-2 sm:flex-row sm:items-start'}
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
          data-feedback
        >
          <textarea
            autoFocus
            rows={2}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={w.feedbackPrompt}
            placeholder={w.feedbackPrompt}
            className="min-h-[44px] w-full flex-1 resize-y rounded border border-[#1e232e] bg-[#0a0c10] px-2.5 py-1.5 text-[13px] text-[#e6ebf5] outline-none focus:border-[#3ddc97]/60"
          />
          <button type="submit" disabled={!text.trim() || sent === 'sending'} className="h-9 shrink-0 cursor-pointer rounded bg-[#7ad898] px-3 text-[12.5px] font-semibold text-[#0b0e12] disabled:cursor-default disabled:opacity-50">
            {w.feedbackSend}
          </button>
          {sent === 'failed' && (
            <p role="alert" className="text-[12px] text-[#ffb020] sm:self-center">
              {w.feedbackFailed}
            </p>
          )}
        </form>
      )}
    </div>
  )
}
