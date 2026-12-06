/**
 * The map (phase 75, §4): one picture, four tiers, a tile per concept —
 * hook, play, and a small tick once the quiz has been aced here. No
 * progress bars, no "next lesson".
 */

import { useEffect, useRef, useState } from 'react'
import { AudioEngine } from '../lib/audio'
import { learnStrings } from '../lib/i18n/learn'
import { useLocale } from '../lib/i18n/useLocale'
import { SectionLoop } from '../lib/loop'
import { TIERS, conceptsInTier, type Concept } from '../lib/learn/concepts'
import { aced } from '../lib/learn/progress'
import { AB_BPM, DEFAULT_KEY, progressions } from '../lib/learn/ab'

const engine = new AudioEngine()

export function LearnMap() {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const [playing, setPlaying] = useState<string | null>(null)
  const loop = useRef<SectionLoop>(null)

  useEffect(() => {
    document.title = `${s.mapMetaTitle} — Distonic`
    const l = new SectionLoop({ play: (p) => engine.play(p) })
    l.onStop = () => setPlaying(null)
    loop.current = l
    return () => l.stop()
  }, [s.mapMetaTitle])

  const play = (c: Concept) => {
    if (playing === c.id) return loop.current?.stop()
    engine.enable()
    loop.current?.start(progressions(c, DEFAULT_KEY).withMove.map((x) => x?.pitches ?? []), { bpm: AB_BPM })
    setPlaying(c.id)
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[960px] px-4 pb-16 sm:px-6" data-learn-map>
      <header className="pt-6 sm:pt-8">
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-[#e6ebf5] sm:text-[32px]">{s.mapTitle}</h1>
        <p className="mt-2 text-[15px] text-[#8b93a6]">{s.mapSub}</p>
      </header>
      {TIERS.map((tier) => (
        <section key={tier} className="mt-8" data-tier={tier}>
          <h2 className="mb-3 text-[11px] tracking-[.18em] text-[#6b7488] uppercase">
            <span className="mr-2 text-[#4c5567]">{tier}</span>
            {s.mapTier[tier]}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {conceptsInTier(tier).map((c) => (
              <li key={c.id} className="flex rounded-lg border border-[#1e232e] bg-[#0d0f14]" data-concept-tile={c.id}>
                <button type="button" onClick={() => play(c)} aria-pressed={playing === c.id} aria-label={`${s.play}: ${s.concepts[c.id].title}`} className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-l-lg border-r border-[#1e232e] text-[#3ddc97] hover:bg-[#12151c]">
                  <span aria-hidden>{playing === c.id ? '■' : '▶'}</span>
                </button>
                <a href={`/learn/${c.id}`} className="flex flex-1 flex-col px-3 py-2.5 hover:bg-[#12151c]">
                  <span className="flex items-center gap-2 text-[15px] font-medium text-[#e6ebf5]">
                    {s.concepts[c.id].title}
                    {aced(c.id) && <span className="text-[11px] text-[#3ddc97]" title="3/3">3/3 ✓</span>}
                  </span>
                  <span className="mt-0.5 text-[13px] text-[#8b93a6]">{s.concepts[c.id].hook}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
