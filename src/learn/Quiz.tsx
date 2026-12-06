/**
 * The quick quiz (phase 75, §7): three generated questions that test the
 * ear. A wrong answer is not a banner — it replays both versions back to
 * back with the changed chord marked, and moves on. The best score lives
 * in this browser's localStorage only.
 */

import { useEffect, useRef, useState } from 'react'
import { AudioEngine } from '../lib/audio'
import { FUNCTION_COLOURS } from '../lib/colour'
import { fill, learnStrings } from '../lib/i18n/learn'
import { useLocale } from '../lib/i18n/useLocale'
import { SectionLoop } from '../lib/loop'
import type { Concept } from '../lib/learn/concepts'
import { bestScore, recordScore } from '../lib/learn/progress'
import type { Spelled } from '../lib/learn/progression'
import { questionsFor, type Question } from '../lib/learn/quiz'
import { AB_BPM } from '../lib/learn/ab'
import { pretty } from '../lib/learn/pretty'

const engine = new AudioEngine()

/**
 * The chips of one question. Chord names stay hidden until the question
 * is answered (phase 76, 3g) — the quiz tests the ear, not the reading —
 * and a tappable row shows numbered slots instead.
 */
function Row({ chords, at, mark, onTap, label, reveal }: { chords: (Spelled | null)[]; at: number | null; mark?: number | null; onTap?: (i: number) => void; label?: string; reveal: boolean }) {
  const accent = FUNCTION_COLOURS.modal.hex
  const name = (c: Spelled, i: number) => (reveal ? pretty(c.symbol) : String(chords.slice(0, i + 1).filter(Boolean).length))
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {label && <span className="mr-1 w-4 text-[12px] text-[#6b7488]">{label}</span>}
      {chords.map((c, i) =>
        c === null ? (
          <span key={i} aria-hidden className="mx-1 text-[#4c5567]">|</span>
        ) : onTap ? (
          <button
            key={i}
            type="button"
            onClick={() => onTap(i)}
            className="min-h-[44px] cursor-pointer rounded-md border px-3 font-mono text-[15px] hover:bg-[#12151c]"
            style={{ borderColor: mark === i ? accent : at === i ? '#8b93a6' : '#1e232e', color: mark === i ? accent : '#e6ebf5' }}
            data-slot={i}
          >
            {name(c, i)}
          </button>
        ) : (
          <span key={i} className="rounded-md border px-2.5 py-1.5 font-mono text-[14px]" style={{ borderColor: mark === i ? accent : at === i ? '#8b93a6' : '#1e232e', color: mark === i ? accent : '#e6ebf5' }} data-slot={i}>
            {name(c, i)}
          </span>
        ),
      )}
    </div>
  )
}

export function Quiz({ concept }: { concept: Concept }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [answered, setAnswered] = useState<null | { right: boolean }>(null)
  const [at, setAt] = useState<{ row: number; index: number } | null>(null)
  const loop = useRef<SectionLoop>(null)

  useEffect(() => {
    const l = new SectionLoop({ play: (p) => engine.play(p) })
    l.onStop = () => setAt(null)
    loop.current = l
    return () => l.stop()
  }, [])

  const play = (chords: (Spelled | null)[], row: number) => {
    engine.enable()
    const l = loop.current
    if (!l) return
    l.onStep = (index) => setAt({ row, index })
    l.start(chords.map((c) => c?.pitches ?? []), { bpm: AB_BPM })
  }

  const start = () => {
    setQuestions(questionsFor(concept))
    setI(0)
    setScore(0)
    setAnswered(null)
  }

  const answer = (right: boolean) => {
    if (answered) return
    setAnswered({ right })
    const total = score + (right ? 1 : 0)
    setScore(total)
    if (questions && i === questions.length - 1) recordScore(concept.id, total)
  }

  const next = () => {
    loop.current?.stop()
    setAnswered(null)
    setI(i + 1)
  }

  if (!questions) {
    const best = bestScore(concept.id)
    return (
      <div className="rounded-lg border border-[#1e232e] bg-[#0d0f14] p-3 sm:p-4" data-quiz="idle">
        <p className="text-[13px] text-[#8b93a6]">{s.quizSub}</p>
        <div className="mt-2 flex items-center gap-3">
          <button type="button" onClick={start} className="min-h-[44px] cursor-pointer rounded bg-[#3ddc97] px-4 text-[14px] font-semibold text-[#07080b] hover:bg-[#5fe5ab]">
            {s.quizStart}
          </button>
          {best !== null && <span className="text-[12px] text-[#6b7488]">{best}/3{best === 3 ? ' ✓' : ''}</span>}
        </div>
      </div>
    )
  }

  if (i >= questions.length) {
    return (
      <div className="rounded-lg border border-[#1e232e] bg-[#0d0f14] p-3 sm:p-4" data-quiz="done" data-score={score}>
        <p className="text-[15px] text-[#e6ebf5]">{score === 3 ? s.quizDone3 : fill(s.quizDoneLess, { n: score })}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={start} className="min-h-[44px] cursor-pointer rounded border border-[#1e232e] px-4 text-[13px] text-[#c3cad8] hover:bg-[#12151c]">
            {s.quizAgain}
          </button>
          {score === 3 && <Share concept={concept} />}
        </div>
      </div>
    )
  }

  const q = questions[i]
  const prompt = q.type === 'which' ? s.quizWhich : q.type === 'spot' ? s.quizSpot : s.quizName
  return (
    <div className="rounded-lg border border-[#1e232e] bg-[#0d0f14] p-3 sm:p-4" data-quiz={q.type} data-question={i}>
      <p className="text-[11px] tracking-[.18em] text-[#6b7488] uppercase">
        {i + 1} / {questions.length} · {fill(s.inKey, { key: q.key })}
      </p>
      <p className="mt-1 text-[15px] text-[#e6ebf5]">{prompt}</p>

      {q.type === 'which' && (
        <div className="mt-3 space-y-2">
          {q.options.map((chords, row) => (
            <div key={row} className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => play(chords, row)} className="min-h-[44px] min-w-[44px] cursor-pointer rounded border border-[#1e232e] px-3 font-semibold text-[#e6ebf5] hover:bg-[#12151c]" aria-label={`${s.play} ${row === 0 ? s.quizA : s.quizB}`}>
                ▶ {row === 0 ? s.quizA : s.quizB}
              </button>
              <Row reveal={answered !== null} chords={chords} at={at?.row === row ? at.index : null} mark={answered && row === q.answer ? [...chords.keys()].find((k) => chords[k] && chords[k]!.symbol !== q.options[1 - q.answer][k]?.symbol) ?? null : null} />
              {!answered && (
                <button type="button" onClick={() => answer(row === q.answer)} className="min-h-[44px] cursor-pointer rounded bg-[#1e232e] px-3 text-[13px] text-[#e6ebf5] hover:bg-[#2a3040]">
                  {row === 0 ? s.quizA : s.quizB}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {q.type === 'spot' && (
        <div className="mt-3 space-y-2">
          <button type="button" onClick={() => play(q.chords, 0)} className="min-h-[44px] cursor-pointer rounded border border-[#1e232e] px-3 font-semibold text-[#e6ebf5] hover:bg-[#12151c]">
            ▶ {s.play}
          </button>
          <Row reveal={answered !== null} chords={q.chords} at={at?.row === 0 ? at.index : null} mark={answered ? q.answer : null} onTap={answered ? undefined : (k) => answer(k === q.answer)} />
        </div>
      )}

      {q.type === 'name' && (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => play(q.chords, 0)} className="min-h-[44px] cursor-pointer rounded border border-[#1e232e] px-3 font-semibold text-[#e6ebf5] hover:bg-[#12151c]">
              ▶ {s.play}
            </button>
            <Row reveal={answered !== null} chords={q.chords} at={at?.row === 0 ? at.index : null} />
          </div>
          <div className="flex flex-wrap gap-2">
            {q.options.map((id, k) => (
              <button
                key={id}
                type="button"
                disabled={answered !== null}
                onClick={() => answer(k === q.answer)}
                className="min-h-[44px] cursor-pointer rounded border px-3 text-[13px] hover:bg-[#12151c] disabled:cursor-default"
                style={{ borderColor: answered && k === q.answer ? FUNCTION_COLOURS.modal.hex : '#1e232e', color: answered && k === q.answer ? FUNCTION_COLOURS.modal.hex : '#e6ebf5' }}
              >
                {s.concepts[id].title}
              </button>
            ))}
          </div>
        </div>
      )}

      {answered && (
        <div className="mt-3 flex flex-wrap items-center gap-3" data-answered={answered.right ? 'right' : 'wrong'}>
          <p className="text-[13px] text-[#c3cad8]">{answered.right ? s.quizRight : s.quizWrong}</p>
          {!answered.right && q.type === 'which' && (
            <button type="button" onClick={() => playBoth(q.options[1 - q.answer], q.options[q.answer], play)} className="min-h-[44px] cursor-pointer rounded border border-[#1e232e] px-3 text-[13px] text-[#e6ebf5] hover:bg-[#12151c]">
              ▶ {s.quizA} → {s.quizB}
            </button>
          )}
          <button type="button" onClick={next} className="min-h-[44px] cursor-pointer rounded bg-[#3ddc97] px-4 text-[13px] font-semibold text-[#07080b] hover:bg-[#5fe5ab]">
            →
          </button>
        </div>
      )}
    </div>
  )
}

/** The lesson after a miss: A, a rest, then B. */
function playBoth(a: (Spelled | null)[], b: (Spelled | null)[], play: (chords: (Spelled | null)[], row: number) => void) {
  play([...a, null, ...b], 2)
}

/** A 3/3 result copies one sentence and the page's address — nothing personal in either (block 5). */
function Share({ concept }: { concept: Concept }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const [done, setDone] = useState(false)
  const text = `${fill(s.quizShare, { concept: s.concepts[concept.id].title })} ${location.origin}/learn/${concept.id}`
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ text })
      else await navigator.clipboard.writeText(text)
      setDone(true)
    } catch {
      // A dismissed share sheet is not a failure.
    }
  }
  return (
    <button type="button" onClick={share} className="min-h-[44px] cursor-pointer rounded border border-[#1e232e] px-4 text-[13px] text-[#c3cad8] hover:bg-[#12151c]" data-share>
      {done ? s.copied : fill(s.quizShare, { concept: s.concepts[concept.id].title })}
    </button>
  )
}
