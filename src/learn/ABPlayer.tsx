/**
 * The A/B toggle with its play button (phase 75 §3, phase 77 §4): "A ·
 * Plain" and "B · With the move", same key, same voicing. The page opens
 * on A. Chips show chord name, numeral, quality word and a role word, and
 * open their chord card on hover or tap. Audio starts on a gesture only;
 * the chord names are always there for the sound-off case. The loop is
 * the app's own SectionLoop at 160 bpm.
 *
 * Which version is shown and which chord is sounding are the parent's
 * state, so the fretboard below can follow.
 */

import { useEffect, useRef, useState } from 'react'
import { AudioEngine } from '../lib/audio'
import { useLocale } from '../lib/i18n/useLocale'
import { learnStrings } from '../lib/i18n/learn'
import { SectionLoop } from '../lib/loop'
import { AB_BPM } from '../lib/learn/ab'
import type { Chip } from '../lib/learn/page'
import { ChordChip } from './ChordCard'

const engine = new AudioEngine()

export type Version = 'plain' | 'withMove'

export function ABPlayer({ A, B, which, onWhich, at, onAt }: { A: (Chip | null)[]; B: (Chip | null)[]; which: Version; onWhich: (v: Version) => void; at: number | null; onAt: (i: number | null) => void }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const [playing, setPlaying] = useState(false)
  const loop = useRef<SectionLoop>(null)
  const onAtRef = useRef(onAt)
  useEffect(() => {
    onAtRef.current = onAt
  }, [onAt])

  useEffect(() => {
    const l = new SectionLoop({ play: (p) => engine.play(p) })
    l.onStep = (i) => onAtRef.current(i)
    l.onStop = () => {
      setPlaying(false)
      onAtRef.current(null)
    }
    loop.current = l
    return () => l.stop()
  }, [])

  const chords = which === 'plain' ? A : B
  const play = (target: Version = which) => {
    engine.enable()
    const list = target === 'plain' ? A : B
    loop.current?.start(list.map((c) => c?.pitches ?? []), { bpm: AB_BPM })
    setPlaying(true)
  }
  const stop = () => loop.current?.stop()
  const choose = (target: Version) => {
    onWhich(target)
    // Flipping while it plays restarts on the other version, so the comparison is instant.
    if (playing) play(target)
  }

  return (
    <div className="rounded-lg border border-[#1e232e] bg-[#0d0f14] p-3 sm:p-4" data-ab={which}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => (playing ? stop() : play())}
          aria-pressed={playing}
          className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded bg-[#3ddc97] px-4 text-[14px] font-semibold text-[#07080b] transition-colors hover:bg-[#5fe5ab]"
        >
          <span aria-hidden>{playing ? '■' : '▶'}</span>
          {playing ? s.stop : s.play}
        </button>
        <div role="radiogroup" aria-label={s.abHint} className="flex overflow-hidden rounded border border-[#1e232e]">
          {(['plain', 'withMove'] as const).map((w) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={which === w}
              onClick={() => choose(w)}
              className={`min-h-[44px] cursor-pointer px-3 text-[13px] transition-colors sm:min-h-[36px] ${which === w ? 'bg-[#1e232e] text-[#e6ebf5]' : 'text-[#8b93a6] hover:text-[#e6ebf5]'}`}
            >
              {w === 'plain' ? s.abPlain : s.abWithMove}
            </button>
          ))}
        </div>
        <span className="text-[12px] text-[#6b7488]">{s.abHint}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-start gap-1.5" data-ab-chips>
        {chords.map((c, i) =>
          c === null ? (
            <span key={i} aria-hidden className="mx-1 self-center text-[#4c5567]">|</span>
          ) : (
            <ChordChip key={i} symbol={c.symbol} numeral={c.numeral} quality={c.quality} notes={c.notes} role={c.role} outside={c.outside} playing={at === i} data-chip={c.symbol} />
          ),
        )}
      </div>
    </div>
  )
}
