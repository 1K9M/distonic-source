/**
 * One concept page (phase 77, the template in docs/learn-pages-redo.md
 * §0), top to bottom: header with the technical line, key picker, key
 * box, the A/B example with chord cards, listen for, what changes, the
 * fretboard pair, why, going further, real songs, what to practise, the
 * quiz, the sandbox, where next, the stats line. The music on it is
 * computed for the key on screen (lib/learn/page.ts); the prose avoids
 * literal note names so it needs no recomputation.
 */

import { useEffect, useMemo, useState } from 'react'
import { Glossed } from '../components/Glossed'
import { FUNCTION_COLOURS } from '../lib/colour'
import { conceptSongs, entryLink, type ConceptSongs } from '../lib/gallery'
import { fill, learnStrings } from '../lib/i18n/learn'
import { noteName } from '../lib/i18n/notes'
import { useLocale } from '../lib/i18n/useLocale'
import { DEFAULT_KEY } from '../lib/learn/ab'
import { analyseSheet } from '../lib/learn/analyse'
import type { Concept } from '../lib/learn/concepts'
import { pageData } from '../lib/learn/page'
import { bestScore } from '../lib/learn/progress'
import { pretty } from '../lib/learn/pretty'
import { loadSongs } from '../lib/storage'
import { ABPlayer, type Version } from './ABPlayer'
import { KeyBox } from './KeyBox'
import { MiniBoards } from './MiniBoards'
import { Quiz } from './Quiz'
import { Sandbox } from './Sandbox'
import { WhatChanges } from './WhatChanges'

const KEYS = ['C', 'G', 'D', 'A', 'E', 'F'] as const

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="mt-8 first:mt-0">
      <h2 className="mb-3 text-[11px] font-normal tracking-[.18em] text-[#6b7488] uppercase">{title}</h2>
      {children}
    </section>
  )
}

/** Which board of the pair is sounding: the chord at `at` matches the pair's from or to by position. */
function litOf(pair: { from: { symbol: string }; to: { symbol: string } }, chords: ({ symbol: string } | null)[], at: number | null): 'from' | 'to' | null {
  if (at === null) return null
  const sym = chords[at]?.symbol
  if (sym === pair.to.symbol) return 'to'
  if (sym === pair.from.symbol) return 'from'
  return null
}

export function ConceptPage({ concept }: { concept: Concept }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const text = s.concepts[concept.id]
  const [key, setKey] = useState<string>(DEFAULT_KEY)
  const [which, setWhich] = useState<Version>('plain')
  const [at, setAt] = useState<number | null>(null)
  const [whole, setWhole] = useState(false)
  // Keyed by concept and attempt so a new page starts as "loading" without a setState inside the effect.
  const [answered, setAnswered] = useState<{ key: string; answer: ConceptSongs | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const answerKey = `${concept.id}:${attempt}`
  const answer: ConceptSongs | null | undefined = answered && answered.key === answerKey ? answered.answer : undefined
  const accent = FUNCTION_COLOURS.modal.hex

  const data = useMemo(() => pageData(concept, key), [concept, key])
  const keyName = noteName(key, locale)
  const relName = data.relative ? noteName(data.relative, locale) : ''
  const vars = { key: keyName, rel: relName, shared: data.lifted?.shared.map(pretty).join(', ') ?? '' }

  useEffect(() => {
    document.title = `${text.metaTitle} — Distonic`
  }, [text.metaTitle])

  // Real songs and the stats line come from one gallery answer, so they agree.
  useEffect(() => {
    let cancelled = false
    void conceptSongs(concept.id).then((a) => !cancelled && setAnswered({ key: answerKey, answer: a }))
    return () => {
      cancelled = true
    }
  }, [concept.id, answerKey])

  // "In your library": the reader's own songs, read here, counted here, kept here.
  const inLibrary = useMemo(() => {
    try {
      let n = 0
      for (const song of loadSongs()) if (analyseSheet(song.sheet, song.centre).detections.some((d) => d.concept === concept.id)) n++
      return n
    } catch {
      return 0
    }
  }, [concept.id])

  const score = bestScore(concept.id)
  const pairs = which === 'plain' ? data.boards.A : data.boards.B
  const chords = which === 'plain' ? data.A : data.B

  return (
    <article className="mx-auto w-full min-w-0 max-w-[760px] px-4 pb-16 sm:px-6" data-concept={concept.id}>
      <header className="pt-6 sm:pt-8">
        <p className="text-[11px] tracking-[.18em] text-[#6b7488] uppercase">
          <a href="/learn" className="hover:text-[#e6ebf5]" data-back-to-learn>← {s.mapTitle}</a> · {s.mapTier[concept.tier]}
        </p>
        <h1 className="mt-2 text-[26px] leading-tight font-semibold tracking-tight text-[#e6ebf5] sm:text-[32px]">{text.title}</h1>
        <p className="mt-2 text-[17px] leading-snug text-[#c3cad8]" data-hook>{text.hook}</p>
        <p className="mt-1.5 font-mono text-[12.5px] text-[#8b93a6]" data-tech>{fill(text.tech, vars)}</p>
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-[12px] text-[#6b7488]">
        <span>{fill(s.inKey, { key: keyName })}</span>
        <div role="radiogroup" aria-label={s.inKey.replace('{key}', '')} className="flex gap-1">
          {KEYS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={key === k} onClick={() => setKey(k)} className={`min-h-[32px] min-w-[32px] cursor-pointer rounded border px-2 font-mono text-[12px] ${key === k ? 'border-[#8b93a6] text-[#e6ebf5]' : 'border-[#1e232e] text-[#8b93a6] hover:text-[#e6ebf5]'}`}>
              {k}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3">
        <KeyBox concept={concept} data={data} />
      </div>

      <div className="mt-3">
        <ABPlayer A={data.A} B={data.B} which={which} onWhich={setWhich} at={at} onAt={setAt} />
        <p className="mt-2 text-[13px] text-[#8b93a6]" data-listen>{text.listenFor}</p>
      </div>

      <Section title={s.changesTitle}>
        <WhatChanges concept={concept} data={data} />
      </Section>

      <Section title={s.boardsTitle}>
        <div className="mb-2 flex items-center gap-1">
          {([false, true] as const).map((w) => (
            <button key={String(w)} type="button" role="radio" aria-checked={whole === w} onClick={() => setWhole(w)} className={`min-h-[32px] cursor-pointer rounded border px-2 text-[11px] ${whole === w ? 'border-[#8b93a6] text-[#e6ebf5]' : 'border-[#1e232e] text-[#8b93a6] hover:text-[#e6ebf5]'}`} data-neck={w ? 'whole' : 'low'}>
              {w ? s.boardsWhole : s.boardsLow}
            </button>
          ))}
          <span className="ml-2 text-[11px] text-[#4c5567]">{which === 'plain' ? s.quizA : s.quizB}</span>
        </div>
        <div className="space-y-3">
          {pairs.map((p, i) => (
            <MiniBoards key={`${which}-${i}`} pair={p} whole={whole} lit={litOf(p, chords, at)} />
          ))}
          {concept.liftBy && data.lifted && (
            <p className="text-[12px] text-[#8b93a6]" data-lift-shift>
              {fill(s.boardsShift, { n: concept.liftBy })}: {data.A.slice(0, 4).map((c) => (c ? pretty(c.symbol) : '')).join(' ')} → {data.B.slice(5).map((c) => (c ? pretty(c.symbol) : '')).join(' ')}
            </p>
          )}
        </div>
      </Section>

      <Section title={s.whyTitle}>
        <div className="text-[15px] leading-relaxed text-[#c3cad8]" data-why>
          <Glossed text={text.why} accent={accent} />
        </div>
      </Section>

      <Section title={s.advancedTitle}>
        <p className="text-[13.5px] leading-relaxed text-[#8b93a6]" data-further>{fill(text.further, vars)}</p>
      </Section>

      <Section title={s.songsTitle} id="songs">
        {answer === undefined ? (
          <p className="text-[13px] text-[#4c5567]" data-songs-loading>…</p>
        ) : answer === null ? (
          <p className="text-[13px] text-[#8b93a6]" data-songs-failed>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="min-h-[44px] cursor-pointer underline decoration-dotted hover:text-[#e6ebf5]">
              {s.songsRetry}
            </button>
          </p>
        ) : answer.songs.length > 0 ? (
          <ul className="divide-y divide-[#12151c] rounded-lg border border-[#1e232e]" data-songs>
            {answer.songs.map((song) => (
              <li key={song.id}>
                <a href={entryLink(song)} className="flex min-h-[44px] items-center justify-between gap-3 px-3 py-2 hover:bg-[#12151c]">
                  <span>
                    <span className="text-[14px] text-[#e6ebf5]">{song.title}</span>
                    {song.artist && <span className="ml-2 text-[13px] text-[#6b7488]">{song.artist}</span>}
                  </span>
                  <span className="shrink-0 text-[12px] text-[#8b93a6]">
                    <span className="mr-2 font-mono text-[13px]" style={{ color: accent }}>{pretty(song.symbol)}</span>
                    {s.songsOpen} →
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[#6b7488]" data-songs-none>{s.songsFew}</p>
        )}
        {answer && answer.songs.length > 0 && answer.songs.length < 3 && <p className="mt-2 text-[12px] text-[#6b7488]">{s.songsFew}</p>}
      </Section>

      <Section title={s.practiseTitle}>
        <p className="text-[15px] leading-relaxed text-[#c3cad8]">{text.practise}</p>
      </Section>

      <Section title={s.quizTitle} id="quiz">
        <Quiz concept={concept} />
      </Section>

      <Section title={s.sandboxTitle}>
        <Sandbox concept={concept} keyName={key} />
      </Section>

      <Section title={s.nextTitle}>
        <ul className="space-y-2" data-next>
          {concept.neighbours.map((n) => (
            <li key={n.id}>
              <a href={`/learn/${n.id}`} className="block rounded-lg border border-[#1e232e] px-3 py-2.5 hover:bg-[#12151c]">
                <span className="text-[14px] text-[#e6ebf5]">{s.concepts[n.id].title}</span>
                <span className="ml-2 text-[11px] tracking-[.12em] text-[#4c5567] uppercase">{n.kind}</span>
                <span className="mt-0.5 block text-[13px] text-[#8b93a6]">{text.neighbours[n.id]}</span>
              </a>
            </li>
          ))}
          <li>
            <a href={`/?learn=${concept.id}`} className="block rounded-lg border border-[#1e232e] px-3 py-2.5 text-[13px] text-[#c3cad8] hover:bg-[#12151c]">
              {s.nextTryOwn}
            </a>
          </li>
          {inLibrary > 0 && (
            <li className="px-3 text-[13px] text-[#8b93a6]" data-in-library>
              {fill(s.nextLibrary, { n: inLibrary })}
            </li>
          )}
        </ul>
      </Section>

      {((answer && answer.songs.length > 0 && answer.pct !== null) || score !== null) && (
        <p className="mt-8 text-[12px] text-[#4c5567]" data-stats>
          {answer && answer.songs.length > 0 && answer.pct !== null && fill(s.statsLine, { pct: answer.pct, section: answer.section ?? '—' })}
          {score !== null && <span className="ml-2">{score}/3 {score === 3 ? '✓' : ''}</span>}
        </p>
      )}
    </article>
  )
}
