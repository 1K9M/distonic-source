import { useEffect, useState } from 'react'
import { api, type RequestRow } from '../lib/api/transport'
import { fill } from '../lib/i18n/learn'
import { publishStrings } from '../lib/i18n/publish'
import { useLocale } from '../lib/i18n/useLocale'
import { reportEvent } from '../lib/telemetry/report'
import { Suggest } from './Suggest'
import { Mark } from './Mark'

/**
 * /g/requests (phase 82, block 5): songs people want published, most
 * wanted first. Asking is the first vote; "Me too" is another; publishing
 * the song answers it, and the row says where. Every string shown here
 * that someone typed is text, never markup — React escapes it.
 */
export function RequestsPage() {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const [rows, setRows] = useState<RequestRow[] | null>(null)
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [said, setSaid] = useState<string | null>(null)

  const load = async () => {
    const r = await api().requests()
    setRows(r.status === 200 && r.body ? r.body.requests : [])
  }
  useEffect(() => {
    void load()
  }, [])

  const ask = async (t: string, a: string | null) => {
    const r = await api().request(t, a)
    if (r.status === 200 || r.status === 201) {
      reportEvent('request_add')
      setSaid(r.body?.fulfilled ? w.published : w.requestSent)
      setTitle('')
      setArtist('')
      await load()
    } else setSaid(r.status === 429 ? '429' : w.refused)
  }

  const input = 'w-full rounded border border-[#1e232e] bg-[#0a0c10] px-2.5 py-2 text-[14px] text-[#e6ebf5] outline-none focus:border-[#3ddc97]/60'
  return (
    <main className="mx-auto w-full max-w-[44rem] flex-1 overflow-y-auto px-5 py-7" data-requests-page>
      {/* The way home, where every other page has it: the wordmark, top left. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <a href="/" className="flex items-baseline gap-2" aria-label="Distonic" data-home>
          <Mark />
          <span className="text-[15px] font-semibold tracking-tight text-[#e6ebf5]">Distonic.</span>
        </a>
        <a href="/g" className="text-[12.5px] text-[#7ad898] hover:underline">
          ← {w.browseGallery}
        </a>
      </div>
      <h1 className="mt-2 text-[22px] font-semibold text-[#e6ebf5]">{w.requestsHeading}</h1>
      <p className="mt-1 text-[13.5px] text-[#6b7488]">{w.requestsLead}</p>
      <form
        className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim()) void ask(title.trim(), artist.trim() || null)
        }}
      >
        <Suggest kind="title" label={w.fieldTitle} value={title} artist={artist} onChange={setTitle} onPick={(x) => x.artist && !artist && setArtist(x.artist)} placeholder={w.fieldTitle} className={input} />
        <Suggest kind="artist" label={w.fieldArtist} value={artist} onChange={setArtist} offerUnknown placeholder={w.fieldArtist} className={input} />
        <button type="submit" disabled={!title.trim()} className="min-h-[40px] cursor-pointer rounded bg-[#3ddc97] px-4 text-[13px] font-semibold text-[#07080b] disabled:opacity-50">
          {w.requestButton}
        </button>
      </form>
      {said && (
        <p role="status" className="mt-2 text-[12.5px] text-[#9aa4b8]">
          {said}
        </p>
      )}
      {rows === null ? null : rows.length === 0 ? (
        <p className="mt-6 text-[13px] text-[#6b7488]">{w.noRequests}</p>
      ) : (
        <ol className="mt-5">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-baseline gap-x-2 border-b border-[#1e232e] py-2.5" data-request>
              <span className="font-semibold text-[#e6ebf5]">{r.title}</span>
              {r.artist && <span className="text-[#6b7488]">— {r.artist}</span>}
              <span className="ml-auto font-mono text-[12px] text-[#6b7488]">{fill(w.wanted, { n: r.votes })}</span>
              {r.fulfilled ? (
                <a href={`/g/${r.fulfilled}`} className="text-[12.5px] text-[#7ad898] hover:underline">
                  {w.published} →
                </a>
              ) : (
                <button type="button" disabled={r.mine} onClick={() => void ask(r.title, r.artist)} className="min-h-[32px] cursor-pointer rounded border border-[#2b3243] px-2.5 text-[12px] text-[#e6ebf5] disabled:cursor-default disabled:opacity-50">
                  {w.meToo}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}
