/**
 * The sandbox strip (phase 75, block 5): four slots seeded with the
 * concept's B progression; tap a slot to cycle it through the key's
 * chords and the concept's own outside chord, and loop the result. A
 * generalisation of the A/B toggle, not an exercise.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioEngine } from '../lib/audio'
import { FUNCTION_COLOURS } from '../lib/colour'
import { learnStrings } from '../lib/i18n/learn'
import { useLocale } from '../lib/i18n/useLocale'
import { SectionLoop } from '../lib/loop'
import type { Concept } from '../lib/learn/concepts'
import { spell, spellDegree, type Spelled } from '../lib/learn/progression'
import { pretty } from '../lib/learn/pretty'
import { fill } from '../lib/i18n/learn'
import { AB_BPM } from '../lib/learn/ab'

const engine = new AudioEngine()
const DIATONIC = ['I', 'ii', 'iii', 'IV', 'V', 'vi']

export function Sandbox({ concept, keyName }: { concept: Concept; keyName: string }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  // The palette: the key's six usable chords plus whatever the concept brings in from outside.
  const palette = useMemo(() => {
    const extra = concept.withMove.filter((d) => d !== '|' && !DIATONIC.includes(d))
    return [...DIATONIC, ...extra].map((d) => spellDegree(d, keyName)!)
  }, [concept, keyName])
  const seed = useMemo(() => spell(concept.withMove.filter((d) => d !== '|').slice(0, 4), keyName).filter((c): c is Spelled => c !== null), [concept, keyName])
  // A new key or concept reseeds the slots; the reader's edits live on the seed they were made on.
  const [edited, setEdited] = useState<{ seed: Spelled[]; slots: Spelled[] } | null>(null)
  const slots = edited && edited.seed === seed ? edited.slots : seed
  const setSlots = (next: Spelled[]) => setEdited({ seed, slots: next })
  const [at, setAt] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const loop = useRef<SectionLoop>(null)

  useEffect(() => {
    const l = new SectionLoop({ play: (p) => engine.play(p) })
    l.onStep = setAt
    l.onStop = () => {
      setPlaying(false)
      setAt(null)
    }
    loop.current = l
    return () => l.stop()
  }, [])

  const cycle = (i: number) => {
    const k = palette.findIndex((p) => p.symbol === slots[i].symbol)
    const nextChord = palette[(k + 1) % palette.length]
    const next = slots.map((c, j) => (j === i ? nextChord : c))
    setSlots(next)
    if (playing) loop.current?.start(next.map((c) => c.pitches), { bpm: AB_BPM, loop: true })
  }
  const toggle = () => {
    if (playing) return loop.current?.stop()
    engine.enable()
    loop.current?.start(slots.map((c) => c.pitches), { bpm: AB_BPM, loop: true })
    setPlaying(true)
  }

  return (
    <div className="rounded-lg border border-[#1e232e] bg-[#0d0f14] p-3 sm:p-4" data-sandbox>
      <p className="text-[13px] text-[#8b93a6]">{fill(s.sandboxHint, { n: slots.length, unit: concept.tier === 2 ? s.unitPhrase : s.unitLoop })}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={toggle} aria-pressed={playing} className="min-h-[44px] min-w-[44px] cursor-pointer rounded bg-[#3ddc97] px-4 text-[14px] font-semibold text-[#07080b] hover:bg-[#5fe5ab]">
          {playing ? '■' : '▶'}
        </button>
        {slots.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => cycle(i)}
            className="min-h-[44px] min-w-[52px] cursor-pointer rounded-md border px-3 font-mono text-[15px] hover:bg-[#12151c]"
            style={{ borderColor: at === i ? '#8b93a6' : '#1e232e', color: DIATONIC.includes(c.degree) ? '#e6ebf5' : FUNCTION_COLOURS.modal.hex }}
            data-slot={i}
          >
            {pretty(c.symbol)}
          </button>
        ))}
      </div>
    </div>
  )
}
