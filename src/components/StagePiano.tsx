import { useEffect, useRef, useState } from 'react'
import { Note } from 'tonal'
import { NON_KEY } from '../lib/colour'
import { noteName } from '../lib/i18n/notes'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * The keyboard, at the size it deserves (song-view remodel).
 *
 * `Piano` is an inset reference: a small two-octave picture that lived beside
 * a ribbon and was sized to that ribbon's lane. This is the stage — the full
 * width of the window and 220px tall, which is roughly the size at which the
 * gap between a third and a fourth is something you see rather than something
 * you measure. Real piano colours, too: light keys, dark accidentals. The
 * previous one drew a keyboard in the app's own greys, which is legible but
 * does not read as an instrument, and reading as an instrument is most of why
 * a beginner trusts it.
 *
 * It draws itself into whatever width it is given, so it is never narrower
 * than the stage and never shares the row with a panel.
 */

const WHITE = [
  { chroma: 0, name: 'C' },
  { chroma: 2, name: 'D' },
  { chroma: 4, name: 'E' },
  { chroma: 5, name: 'F' },
  { chroma: 7, name: 'G' },
  { chroma: 9, name: 'A' },
  { chroma: 11, name: 'B' },
]

/** Black keys sit on the boundary after these white-key indices. */
const BLACK = [
  { after: 0, chroma: 1, name: 'C#' },
  { after: 1, chroma: 3, name: 'D#' },
  { after: 3, chroma: 6, name: 'F#' },
  { after: 4, chroma: 8, name: 'G#' },
  { after: 5, chroma: 10, name: 'A#' },
]

const OCTAVES = 2

const chromaSet = (notes: string[]) =>
  new Set(notes.map((n) => Note.chroma(n)).filter((n): n is number => n !== undefined))

/** Spell a pitch class the way the chord asking for it spells it, then localise. */
function speller(pool: string[], locale: Parameters<typeof noteName>[1]) {
  const map = new Map<number, string>()
  for (const n of pool) {
    const c = Note.chroma(n)
    if (c !== undefined && !map.has(c)) map.set(c, Note.pitchClass(n))
  }
  return (chroma: number, fallback: string) => noteName(map.get(chroma) ?? fallback, locale)
}

export function StagePiano({
  chordNotes,
  nonKeyNotes = [],
  onNote,
  height = 220,
}: {
  /** Notes of the selected chord, or empty when nothing is selected. */
  chordNotes: string[]
  /** Those of them the key does not contain — the one thing worth a second colour. */
  nonKeyNotes?: string[]
  onNote?: (chroma: number) => void
  height?: number
}) {
  const { locale, t } = useLocale()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const chord = chromaSet(chordNotes)
  const foreign = chromaSet(nonKeyNotes)
  const spell = speller(chordNotes, locale)

  // jsdom reports 0 for every layout box, and a keyboard two pixels wide is
  // not a thing a test can assert against. A nominal width keeps the shape.
  const W = width || 980
  const H = height
  const whiteW = (W - 2) / (WHITE.length * OCTAVES)
  const blackW = whiteW * 0.6
  const blackH = Math.round(H * 0.62)
  const label = (chroma: number, name: string) => spell(chroma, name)
  const litFill = (chroma: number) => (foreign.has(chroma) ? NON_KEY.hex : '#7ad898')

  return (
    <div ref={box} className="w-full" data-stage-piano>
      <svg
        width="100%"
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role={onNote ? 'group' : 'img'}
        aria-label={t.keyboardRef}
        className="block"
      >
        <defs>
          <clipPath id="stage-piano-clip">
            <rect x="0.5" y="0.5" width={W - 1} height={H - 1} rx="6" />
          </clipPath>
        </defs>
        <g clipPath="url(#stage-piano-clip)">
          {Array.from({ length: OCTAVES }, (_, oct) =>
            WHITE.map((k, i) => {
              const x = 1 + (oct * WHITE.length + i) * whiteW
              const lit = chord.has(k.chroma)
              return (
                <g key={`w${oct}-${i}`}>
                  <rect
                    x={x}
                    y={0}
                    width={whiteW}
                    height={H}
                    fill={lit ? litFill(k.chroma) : '#f2f3f5'}
                    stroke="#2a3340"
                    strokeWidth={1}
                    data-white-key={k.name}
                    data-lit={lit ? '1' : undefined}
                    onClick={onNote ? () => onNote(k.chroma) : undefined}
                    style={onNote ? { cursor: 'pointer' } : undefined}
                  >
                    {onNote && <title>{label(k.chroma, k.name)}</title>}
                  </rect>
                  <text
                    x={x + whiteW / 2}
                    y={H - 12}
                    textAnchor="middle"
                    fontSize="13"
                    fontFamily="var(--font-mono)"
                    fontWeight={lit ? 700 : 400}
                    fill={lit ? '#0b0e12' : '#7b8593'}
                    pointerEvents="none"
                  >
                    {label(k.chroma, k.name)}
                  </text>
                </g>
              )
            }),
          )}
          {Array.from({ length: OCTAVES }, (_, oct) =>
            BLACK.map((k) => {
              const boundary = 1 + (oct * WHITE.length + k.after + 1) * whiteW
              const x = boundary - blackW / 2
              const lit = chord.has(k.chroma)
              return (
                <g key={`b${oct}-${k.chroma}`}>
                  <rect
                    x={x}
                    y={0}
                    width={blackW}
                    height={blackH}
                    rx="3"
                    fill={lit ? litFill(k.chroma) : '#1a1f26'}
                    stroke="#1a1f26"
                    data-black-key={k.name}
                    data-lit={lit ? '1' : undefined}
                    onClick={onNote ? () => onNote(k.chroma) : undefined}
                    style={onNote ? { cursor: 'pointer' } : undefined}
                  >
                    {onNote && <title>{label(k.chroma, k.name)}</title>}
                  </rect>
                  {/* A black key is labelled only when it is lit: twelve names
                      across two octaves is a diagram of a keyboard, not a
                      keyboard. */}
                  {lit && (
                    <text
                      x={x + blackW / 2}
                      y={blackH - 10}
                      textAnchor="middle"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                      fontWeight={700}
                      fill="#0b0e12"
                      pointerEvents="none"
                    >
                      {label(k.chroma, k.name)}
                    </text>
                  )}
                </g>
              )
            }),
          )}
        </g>
        <rect
          x="0.5"
          y="0.5"
          width={W - 1}
          height={H - 1}
          rx="6"
          fill="none"
          stroke="#2a3340"
          strokeWidth={1}
        />
      </svg>
    </div>
  )
}
