import { useEffect, useState } from 'react'
import { api, type HomeStrip } from '../lib/api/transport'
import { EXAMPLES, type Example } from '../lib/examples'
import { fill } from '../lib/i18n/learn'
import { publishStrings } from '../lib/i18n/publish'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * The front page, above the worked example (phase 82, block 6): Paste is
 * the one obvious thing to do, three example cards open without a request,
 * and the gallery strip shows other people publishing — "N songs analysed ·
 * M this week" and up to eight cards, from one cached answer. When the
 * strip cannot be had (offline, the flag off on the server) it is simply
 * not drawn: the page never waits for it.
 */
export function HomeBand({ onPaste, onExample, newcomer = true }: { onPaste: () => void; onExample: (e: Example) => void; newcomer?: boolean }) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const [strip, setStrip] = useState<HomeStrip | null>(null)

  useEffect(() => {
    let live = true
    void api()
      .home()
      .then((r) => {
        if (live && r.status === 200 && r.body && Array.isArray(r.body.cards)) setStrip(r.body)
      })
    return () => {
      live = false
    }
  }, [])

  const card = 'flex min-h-[44px] cursor-pointer flex-col justify-center rounded border border-[#1e232e] px-3 py-1.5 text-left transition-colors hover:border-[#3ddc97]/50'
  return (
    <section className="shrink-0 border-b border-[#1e2530] bg-[#0d1117] px-3 py-3 sm:px-5" data-home-band>
      <HomeIntro newcomer={newcomer} className="mb-2.5" />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onPaste} className="min-h-[44px] cursor-pointer rounded bg-[#7ad898] px-4 text-[14px] font-semibold text-[#0b0e12] hover:bg-[#8be0a4]" data-home-paste>
          {w.pasteSheet}
        </button>
        <span className="text-[12.5px] text-[#6b7488]">{w.orExample}</span>
        {EXAMPLES.map((e) => (
          <button key={e.id} type="button" onClick={() => onExample(e)} className={card} data-example={e.id}>
            <span className="text-[13px] text-[#e6ebf5]">{e.title}</span>
            <span className="text-[11.5px] text-[#6b7488]">{e.artist}</span>
          </button>
        ))}
      </div>
      {strip && (
        <div className="mt-3" data-gallery-strip>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-mono text-[11px] tracking-wide text-[#6b7488]" data-strip-count>
              {fill(w.stripCount, { n: strip.songs, m: strip.week })}
            </span>
            <a href="/g" className="text-[12.5px] text-[#7ad898] hover:underline">
              {w.browseGallery} →
            </a>
          </div>
          {strip.cards.length > 0 ? (
            <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {strip.cards.map((c) => (
                <li key={c.id} className="shrink-0">
                  <a href={`/g/${c.id}`} className={`${card} w-[10.5rem]`}>
                    <span className="truncate text-[13px] text-[#e6ebf5]">{c.title}</span>
                    <span className="truncate text-[11.5px] text-[#6b7488]">
                      {c.artist ?? ''}
                      {c.up > 0 ? ` · 👍 ${c.up}` : ''}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[12.5px] text-[#6b7488]">{w.galleryEmpty}</p>
          )}
        </div>
      )}
    </section>
  )
}

/**
 * What this is (D494): the front page's heading, and for someone who has not
 * analysed a song of their own yet, one line on what to paste and what comes
 * back — and that it reads chords, not recordings. Above the home band on a
 * computer; alone above the worked example on a phone, where the band is not.
 */
export function HomeIntro({ newcomer, className = '' }: { newcomer: boolean; className?: string }) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  return (
    <div className={`max-w-[72ch] ${className}`} data-home-intro>
      <h1 className="text-[15px] leading-snug font-semibold text-[#e6ebf5]">{w.homeTitle}</h1>
      {newcomer && <p className="mt-0.5 text-[12.5px] leading-snug text-[#8b93a6]">{w.homeLead}</p>}
    </div>
  )
}
