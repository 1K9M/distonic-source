import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { acquireWorld, drawFlight, fitCanvas, prefersReducedMotion, releaseWorld } from '../lib/flight/engine'
import { FlightClock } from '../lib/flight/clock'
import { FLIGHT_SPEED } from '../lib/flight/geometry'
import type { Labels } from '../lib/flight/render2d'
import { flightLabels } from '../lib/flight/labels'
import { chordIndexAt, DEMO_BPMS, seedOf, timelineFromSymbols } from '../lib/flight/timeline'
import type { FlightWorld } from '../lib/flight/world3d'
import { fill } from '../lib/i18n/chrome'
import { flightStrings } from '../lib/i18n/flight'
import { useChordName, useLocale } from '../lib/i18n/useLocale'

/**
 * The section loop as the flight sees it (App.tsx): one value per loop step.
 * `run` changes when Play starts the loop, `step` on every bar — even when
 * the chord does not change (a one-chord section repeating, a restart on the
 * chord already shown) — `index` is the chord sounding, `next` the one the
 * loop plays after it (null: the loop stops after this bar).
 */
export interface FlightTransport {
  run: number
  step: number
  index: number
  next: number | null
}

/**
 * Chord flight (flag `flight`): the song as a flight through glass chord
 * gates, a display beside Map, Stack and Sheet.
 *
 * Silent. A chord sheet has no timing, so the song is laid out one bar per
 * chord at a demonstration pace, and the panel says so in words. One clock
 * drives the picture, the slider and the chord strip; the picture is drawn
 * only while it plays and is on screen, and once after anything changes.
 *
 * Who drives the clock is explicit. The flight itself: the chord it is on is
 * the app's selected chord — flying selects (silently, no sound), selecting
 * elsewhere moves the flight. Or the section loop (`transport`), while it
 * plays: each of its steps puts the flight at the start of that bar's chord
 * and plays; its next chord is the one previewed; the flight never runs past
 * the bar or selects anything (the loop does); and when the loop stops — by
 * Stop, or by finishing — so does the flight. The reader's own Pause or seek
 * hands the clock back to the flight until the loop is started again.
 */
export function ChordFlight({
  songId,
  symbols,
  selected,
  onSelect,
  format,
  onFormat,
  bpm,
  onBpm,
  transport = null,
}: {
  songId: string
  /** The song's chords in playing order (the app's chord ordinals). */
  symbols: string[]
  selected: number | null
  onSelect: (i: number) => void
  format: 'portrait' | 'square'
  onFormat: (f: 'portrait' | 'square') => void
  /** The app's transport tempo (the section loop's): one tempo for the song, wherever it is set. */
  bpm: number
  onBpm: (bpm: number) => void
  /** The section loop's current step while it plays; null when it is not playing. */
  transport?: FlightTransport | null
}) {
  const { locale } = useLocale()
  const s = flightStrings(locale)
  const chordName = useChordName()
  const timeline = useMemo(() => timelineFromSymbols(songId, symbols, { bpm }), [songId, symbols, bpm])
  const [reduced, setReduced] = useState(prefersReducedMotion)
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(-1)
  const [announce, setAnnounce] = useState('')

  const canvas = useRef<HTMLCanvasElement | null>(null)
  const slider = useRef<HTMLInputElement | null>(null)
  const clockText = useRef<HTMLSpanElement | null>(null)
  const strip = useRef<HTMLDivElement | null>(null)
  const clock = useRef<FlightClock | null>(null)
  const world = useRef<FlightWorld | null>(null)
  const travel = useRef(seedOf(songId) % 900)
  const shown = useRef(-1)
  const visible = useRef(true)
  const raf = useRef(0)
  const last = useRef(0)
  const dirty = useRef(true)

  const labels: Labels = useMemo(() => flightLabels(locale, chordName, s.unknown), [locale, chordName, s.unknown])

  const timelineOf = useRef(timeline)
  const song = useRef(songId)
  const report = useRef(onSelect)
  report.current = onSelect
  const lastReported = useRef<number | null>(null)
  const playingRef = useRef(false)
  playingRef.current = playing
  /** Who drives the clock: the flight, or the section loop (see the component's comment). */
  const owner = useRef<'flight' | 'transport'>('flight')
  /** The loop run the flight has followed or let go of; a new run takes it again. */
  const run = useRef<number | null>(null)
  const step = useRef<FlightTransport | null>(null)
  // Everything a frame reads, current as of the last render: a frame already queued never draws with old settings.
  const settings = useRef({ reduced, labels })
  settings.current = { reduced, labels }

  const redraw = useCallback(() => {
    dirty.current = true
    if (!raf.current && typeof requestAnimationFrame === 'function') raf.current = requestAnimationFrame((n) => frame.current(n))
  }, [])

  // The clock is made once and kept: a new pace keeps the place in the song; a new song starts at its top.
  if (clock.current === null) clock.current = new FlightClock(timeline.durationSeconds)
  useEffect(() => {
    const c = clock.current!
    const before = timelineOf.current
    const at = c.time()
    const was = chordIndexAt(before, at)
    const prev = before.chords[was]
    const fraction = prev ? Math.min(1, (at - prev.startSeconds) / prev.durationSeconds) : 0
    c.duration = timeline.durationSeconds
    const now = song.current === songId ? timeline.chords[was] : undefined
    c.seek(now ? now.startSeconds + fraction * now.durationSeconds : 0)
    if (song.current !== songId) {
      song.current = songId
      lastReported.current = null
      shown.current = -1
    }
    timelineOf.current = timeline
    if (slider.current) slider.current.max = String(Math.max(0.01, timeline.durationSeconds))
    redraw()
  }, [timeline, songId, redraw])

  const describe = useCallback(
    (i: number) => {
      const c = timeline.chords[i]
      if (!c) return s.canvasIdle
      return fill(s.canvas, { chord: chordName(c.symbol), notes: c.known ? c.tones.map((pc) => labels.note(pc, c)).join(', ') : s.unknown })
    },
    [timeline, s, chordName, labels],
  )

  /** Song time for this frame. Following the loop, it holds at the end of the bar until the loop's next step. */
  const now = () => {
    const t = clock.current!.time()
    const at = owner.current === 'transport' && step.current ? timelineOf.current.chords[step.current.index] : undefined
    return at ? Math.min(t, at.startSeconds + at.durationSeconds - 1e-4) : t
  }

  const draw = () => {
    const el = canvas.current
    const ctx = el?.getContext('2d') ?? null
    const c = clock.current!
    const t = now()
    const following = owner.current === 'transport' && step.current !== null
    if (el && ctx) {
      const size = fitCanvas(el, ctx)
      if (size) {
        try {
          const { reduced: r, labels: l } = settings.current
          const view = { timeline: timelineOf.current, t, travel: travel.current, reduced: r, labels: l, wordmark: true, still: !c.playing, ...(following ? { after: step.current!.next } : {}) }
          const { kind } = drawFlight(ctx, size.w, size.h, view, world.current)
          if (el.dataset.world !== kind) el.dataset.world = kind
        } catch {
          // A drawing error leaves the last frame; the controls keep working.
        }
      }
    }
    const i = chordIndexAt(timelineOf.current, t)
    if (i !== shown.current) {
      shown.current = i
      setIndex(i)
      const chord = timelineOf.current.chords[i]
      // The loop selects its own chords; the flight selects only when it is driving itself.
      if (chord && !following) {
        lastReported.current = chord.source
        report.current(chord.source)
      }
      // Follow the strip, inside its own scroller only: never scroll the page.
      const box = strip.current
      const chip = box?.querySelector<HTMLElement>(`[data-flight-chip="${i}"]`)
      if (box && chip) box.scrollLeft = chip.offsetLeft - box.clientWidth / 2 + chip.clientWidth / 2
    }
    if (slider.current && document.activeElement !== slider.current) slider.current.value = String(t)
    if (clockText.current) clockText.current.textContent = `${mmss(t)} / ${mmss(c.duration)}`
    if (!c.playing && playingRef.current) setPlaying(false)
  }

  // One frame function, replaced every render; requestAnimationFrame always calls the newest.
  const frame = useRef<(n: number) => void>(() => {})
  frame.current = (n: number) => {
    raf.current = 0
    const c = clock.current!
    const dt = last.current ? Math.min(0.1, (n - last.current) / 1000) : 0
    last.current = n
    if (c.playing && !settings.current.reduced) travel.current += dt * FLIGHT_SPEED
    if (visible.current && (c.playing || dirty.current)) {
      dirty.current = false
      draw()
    }
    if (c.playing && visible.current) raf.current = requestAnimationFrame((m) => frame.current(m))
    else last.current = 0
  }

  // The world: one per page, fetched when this view first shows.
  useEffect(() => {
    let live = true
    void acquireWorld().then((w) => {
      if (!live) return
      world.current = w
      redraw()
    })
    return () => {
      live = false
      world.current = null
      releaseWorld()
    }
  }, [redraw])

  // Size, visibility, page visibility, reduced motion.
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(redraw) : null
    ro?.observe(el)
    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([e]) => {
          visible.current = e.isIntersecting
          if (visible.current) redraw()
        })
      : null
    io?.observe(el)
    const onHidden = () => {
      if (document.hidden && clock.current?.playing) {
        clock.current.pause()
        setPlaying(false)
      }
    }
    document.addEventListener('visibilitychange', onHidden)
    let mq: MediaQueryList | null = null
    const onMotion = () => setReduced(!!mq?.matches)
    try {
      mq = matchMedia('(prefers-reduced-motion: reduce)')
      mq.addEventListener?.('change', onMotion)
    } catch {
      mq = null
    }
    return () => {
      ro?.disconnect()
      io?.disconnect()
      document.removeEventListener('visibilitychange', onHidden)
      mq?.removeEventListener?.('change', onMotion)
      if (raf.current) cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [redraw])

  useEffect(() => redraw(), [format, reduced, labels, redraw])

  // Selecting a chord elsewhere moves the flight there; its own selections are not echoed back, and the loop's are its own.
  useEffect(() => {
    if (owner.current === 'transport' || selected === null || selected === lastReported.current) return
    const k = timeline.chords.findIndex((c) => c.source === selected)
    if (k < 0) return
    lastReported.current = selected
    clock.current!.seek(timeline.chords[k].startSeconds)
    redraw()
  }, [selected, timeline, redraw])

  // Start where the song's selection is, and fly unless the reader asked for less motion.
  useEffect(() => {
    if (!prefersReducedMotion() && timeline.chords.length > 0 && owner.current === 'flight') {
      clock.current!.play()
      setPlaying(true)
    }
    redraw()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songId])

  // The section loop: a new run takes the clock; each step puts it at its chord and plays; the end stops it.
  const runId = transport?.run ?? null
  const stepId = transport?.step ?? null
  useEffect(() => {
    const c = clock.current!
    if (transport === null) {
      step.current = null
      if (owner.current === 'transport') {
        owner.current = 'flight'
        c.pause()
        setPlaying(false)
        // Hand selection back where the loop left it, without moving the flight.
        lastReported.current = selected
      }
      redraw()
      return
    }
    if (transport.run !== run.current) {
      run.current = transport.run
      owner.current = 'transport'
    }
    step.current = transport
    if (owner.current !== 'transport') return
    const chord = timelineOf.current.chords[transport.index]
    if (!chord) return
    c.seek(chord.startSeconds)
    c.play()
    setPlaying(true)
    redraw()
    // Only a new run or a new step re-anchors; the props object itself may be new on any render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, stepId, transport === null])

  /** The reader takes the clock: the loop keeps playing its notes, the flight is theirs until Play starts the loop again. */
  const takeOver = () => {
    if (owner.current === 'transport') owner.current = 'flight'
  }

  const toggle = useCallback(() => {
    takeOver()
    const c = clock.current!
    if (c.playing) c.pause()
    else c.play()
    setPlaying(c.playing)
    redraw()
  }, [redraw])

  const seekTo = useCallback(
    (t: number, say = false) => {
      takeOver()
      clock.current!.seek(t)
      redraw()
      if (say) setAnnounce(describe(chordIndexAt(timeline, clock.current!.time())))
    },
    [describe, timeline, redraw],
  )

  const stepBy = useCallback(
    (d: number) => {
      const n = timeline.chords.length
      if (n === 0) return
      const at = chordIndexAt(timeline, clock.current!.time())
      const k = Math.max(0, Math.min(n - 1, (at < 0 ? -1 : at) + d))
      seekTo(timeline.chords[k].startSeconds, true)
    },
    [timeline, seekTo],
  )

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault()
      toggle()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      stepBy(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      stepBy(-1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      seekTo(0, true)
    }
  }

  const empty = timeline.chords.length === 0
  const btn = 'flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded border border-[#2a3340] px-3 text-[13px] text-[#c3cad8] hover:border-[#3a4454] hover:text-[#e6ebf5] disabled:cursor-default disabled:opacity-40'
  const seg = (on: boolean) => `cursor-pointer px-3 min-h-[40px] text-[12px] ${on ? 'bg-[#1e2530] text-[#e6e9ee]' : 'text-[#7b8593] hover:text-[#e6e9ee]'}`
  const stageW = format === 'portrait' ? 'min(100%, 420px, calc((100dvh - 290px) * 9 / 16))' : 'min(100%, 600px, calc(100dvh - 290px))'

  return (
    <section aria-label={s.region} className="flex flex-col items-center gap-3" data-flight data-flight-format={format}>
      <div
        className="relative overflow-hidden rounded-xl bg-[#070c15] outline-none focus-visible:ring-2 focus-visible:ring-[#3ddc97]"
        style={{ width: stageW, minWidth: 220, aspectRatio: format === 'portrait' ? '9 / 16' : '1 / 1' }}
        tabIndex={0}
        onKeyDown={onKey}
        onClick={toggle}
        data-flight-stage
      >
        <canvas ref={canvas} role="img" aria-label={describe(index)} className="block h-full w-full" />
        {empty && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-[14px] text-[#9aa4b8]" data-flight-empty>{s.empty}</p>}
      </div>

      <div className="flex w-full max-w-[600px] flex-wrap items-center gap-2" data-flight-transport>
        <button type="button" className={btn} onClick={() => stepBy(-1)} disabled={empty} aria-label={s.prev} title={s.prev}>
          {'⏮'}
        </button>
        <button type="button" className={`${btn} min-w-[84px] font-semibold`} onClick={toggle} disabled={empty} aria-pressed={playing} data-flight-play>
          {playing ? s.pause : s.play}
        </button>
        <button type="button" className={btn} onClick={() => stepBy(1)} disabled={empty} aria-label={s.next} title={s.next}>
          {'⏭'}
        </button>
        <input
          ref={slider}
          type="range"
          min={0}
          max={Math.max(0.01, timeline.durationSeconds)}
          step={0.01}
          defaultValue={0}
          disabled={empty}
          aria-label={s.seek}
          aria-valuetext={describe(index)}
          onChange={(e) => seekTo(Number(e.currentTarget.value))}
          onPointerUp={() => setAnnounce(describe(chordIndexAt(timeline, clock.current!.time())))}
          className="min-w-[120px] flex-1 accent-[#3ddc97]"
          data-flight-seek
        />
        <span ref={clockText} className="font-mono text-[11px] text-[#7b8593] tabular-nums" data-flight-time>
          {`${mmss(0)} / ${mmss(timeline.durationSeconds)}`}
        </span>
      </div>

      <div className="flex w-full max-w-[600px] flex-wrap items-center gap-3 text-[12px] text-[#7b8593]">
        <div role="radiogroup" aria-label={s.frame} className="flex overflow-hidden rounded border border-[#1e2530]">
          <button type="button" role="radio" aria-checked={format === 'portrait'} className={seg(format === 'portrait')} onClick={() => onFormat('portrait')} data-flight-format-option="portrait">
            {s.portrait}
          </button>
          <button type="button" role="radio" aria-checked={format === 'square'} className={seg(format === 'square')} onClick={() => onFormat('square')} data-flight-format-option="square">
            {s.square}
          </button>
        </div>
        {timeline.timing === 'demo' && (
          <label className="flex items-center gap-2">
            {s.pace}
            <select value={bpm} onChange={(e) => onBpm(Number(e.currentTarget.value))} className="min-h-[40px] rounded border border-[#1e2530] bg-[#0d1117] px-2 text-[12px] text-[#c3cad8]" data-flight-pace>
              {(DEMO_BPMS.includes(bpm as (typeof DEMO_BPMS)[number]) ? [...DEMO_BPMS] : [...DEMO_BPMS, bpm].sort((a, b) => a - b)).map((b) => (
                <option key={b} value={b}>
                  {b === 60 ? `${s.slow} · ${b} BPM` : b === 90 ? `${s.medium} · ${b} BPM` : b === 120 ? `${s.fast} · ${b} BPM` : `${b} BPM`}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <p className="w-full max-w-[600px] rounded border border-[#2a3340] bg-[#0d1117] px-3 py-2 text-[12px] leading-snug text-[#9aa4b8]" data-flight-timing={timeline.timing}>
        {timeline.timing === 'demo' ? fill(s.demo, { bpm: String(timeline.bpm) }) : s.measured}
        {reduced && <span className="mt-1 block text-[#7b8593]">{s.reduced}</span>}
      </p>

      {!empty && (
        <div ref={strip} className="flex w-full max-w-[600px] gap-1 overflow-x-auto pb-1" role="group" aria-label={s.chords} data-flight-strip>
          {timeline.chords.map((c, i) => (
            <button
              key={i}
              type="button"
              onClick={() => seekTo(c.startSeconds, true)}
              aria-current={i === index ? 'true' : undefined}
              className={`min-h-[36px] shrink-0 cursor-pointer rounded px-2 font-mono text-[12px] ${i === index ? 'bg-[#e6ebf5] text-[#0b0e12]' : 'border border-[#1e2530] text-[#9aa4b8] hover:text-[#e6ebf5]'} ${c.known ? '' : 'italic'}`}
              data-flight-chip={i}
            >
              {chordName(c.symbol)}
            </button>
          ))}
        </div>
      )}

      <p className="flex w-full max-w-[600px] flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#6b7488]">
        <span>{s.solid}</span>
        <span>{s.hollow}</span>
      </p>
      <p className="sr-only" aria-live="polite" data-flight-announce>
        {announce}
      </p>
    </section>
  )
}


function mmss(t: number): string {
  const s = Math.max(0, Math.floor(t))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
