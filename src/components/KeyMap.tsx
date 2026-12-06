import { Note } from 'tonal'
import { useLocale } from '../lib/i18n/useLocale'
import type { AnalysedChord } from '../lib/analysis'
import { FIFTHS_ORDER, FUNCTION_COLOURS } from '../lib/colour'
import { centreNotes } from '../lib/key'
import type { TonalCentre } from '../lib/types'

/**
 * Circle of fifths, exploited for the one fact that makes it worth drawing:
 * the seven notes of any mode occupy seven *contiguous* positions on it. So
 * the key is a lit arc, and every chromatic chord in the song is visibly
 * outside it. No reading required.
 */

const SIZE = 152
const C = SIZE / 2
const R_OUT = 66
const R_IN = 47
const R_LABEL = 56.5
const R_FOREIGN = 73

const NAMES = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F']

export interface KeyMapProps {
  centre: TonalCentre
  chords: AnalysedChord[]
  selected: AnalysedChord | null
}

const angle = (i: number) => (i / 12) * Math.PI * 2 - Math.PI / 2
const pt = (i: number, r: number) => [C + Math.cos(angle(i)) * r, C + Math.sin(angle(i)) * r]

export function KeyMap({ centre, chords, selected }: KeyMapProps) {
  const { t } = useLocale()
  // The seven notes of any mode are contiguous on the circle of fifths, so the
  // key draws as one lit arc and everything chromatic sits visibly outside it.
  const scaleChromas = new Set(centreNotes(centre).map((n) => Note.chroma(n)!))
  const positions = FIFTHS_ORDER.map((chroma, i) => ({ chroma, i }))
  const lit = positions.filter((p) => scaleChromas.has(p.chroma)).map((p) => p.i)

  // Contiguous on the circle — find the run's start by walking backwards.
  const litSet = new Set(lit)
  let start = lit[0] ?? 0
  while (litSet.has((start + 11) % 12)) start = (start + 11) % 12
  const arc = Array.from({ length: 7 }, (_, k) => (start + k) % 12)

  const tonicIndex = FIFTHS_ORDER.indexOf(Note.chroma(centre.tonic)!)
  const selectedIndex = selected ? FIFTHS_ORDER.indexOf(Note.chroma(selected.root)!) : -1

  // Roots used by the song, by circle position, with their function colour.
  const used = new Map<number, AnalysedChord>()
  for (const c of chords) {
    const i = FIFTHS_ORDER.indexOf(Note.chroma(c.root)!)
    if (i >= 0 && !used.has(i)) used.set(i, c)
  }

  const [ax, ay] = pt(arc[0] - 0.5, R_OUT)
  const [bx, by] = pt(arc[6] + 0.5, R_OUT)
  const [cx2, cy2] = pt(arc[6] + 0.5, R_IN)
  const [dx, dy] = pt(arc[0] - 0.5, R_IN)

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={t.keyMap}>
      <defs>
        <radialGradient id="keyGlow">
          <stop offset="60%" stopColor="rgba(61,220,151,0.10)" />
          <stop offset="100%" stopColor="rgba(61,220,151,0)" />
        </radialGradient>
      </defs>

      <circle cx={C} cy={C} r={R_OUT + 10} fill="url(#keyGlow)" />
      <circle cx={C} cy={C} r={R_OUT} fill="none" stroke="#1e232e" />
      <circle cx={C} cy={C} r={R_IN} fill="none" stroke="#1e232e" />

      {/* the lit region: this mode's seven notes */}
      <path
        d={`M ${ax} ${ay} A ${R_OUT} ${R_OUT} 0 0 1 ${bx} ${by} L ${cx2} ${cy2} A ${R_IN} ${R_IN} 0 0 0 ${dx} ${dy} Z`}
        fill="rgba(61,220,151,0.09)"
        stroke="rgba(61,220,151,0.4)"
        strokeWidth="1"
      />

      {/* spokes */}
      {positions.map(({ i }) => {
        const [x1, y1] = pt(i - 0.5, R_IN)
        const [x2, y2] = pt(i - 0.5, R_OUT)
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1a1f29" />
      })}

      {/* note names */}
      {positions.map(({ i, chroma }) => {
        const [x, y] = pt(i, R_LABEL)
        const inKey = scaleChromas.has(chroma)
        const isTonic = i === tonicIndex
        const isSelected = i === selectedIndex
        return (
          <text
            key={i}
            x={x}
            y={y + 4}
            textAnchor="middle"
            fontSize={isTonic ? 11 : 9.5}
            fontWeight={isTonic || isSelected ? 700 : 500}
            fontFamily="var(--font-mono)"
            fill={isSelected ? '#ffffff' : isTonic ? '#3ddc97' : inKey ? '#9aa4b8' : '#454d5e'}
          >
            {NAMES[i]}
          </text>
        )
      })}

      {/* chords the song actually uses */}
      {[...used.entries()].map(([i, chord]) => {
        const inKey = scaleChromas.has(FIFTHS_ORDER[i])
        const [x, y] = pt(i, inKey ? R_IN - 10 : R_FOREIGN)
        const colour = FUNCTION_COLOURS[chord.function].hex
        const isSelected = i === selectedIndex
        return (
          <g key={`u${i}`}>
            <circle
              cx={x}
              cy={y}
              r={isSelected ? 5 : 3.2}
              fill={inKey ? colour : 'transparent'}
              stroke={colour}
              strokeWidth={inKey ? 0 : 1.6}
              strokeDasharray={inKey ? undefined : '2 2'}
            />
            {isSelected && (
              <circle cx={x} cy={y} r="8" fill="none" stroke="#ffffff" strokeWidth="1.1" />
            )}
          </g>
        )
      })}

      {/* tonic needle */}
      {(() => {
        const [x, y] = pt(tonicIndex, R_IN - 18)
        return (
          <>
            <line x1={C} y1={C} x2={x} y2={y} stroke="#3ddc97" strokeWidth="1.5" opacity="0.7" />
            <circle cx={C} cy={C} r="3" fill="#3ddc97" />
          </>
        )
      })()}

      <text
        x={C}
        y={C + 16}
        textAnchor="middle"
        fontSize="8.5"
        fontFamily="var(--font-mono)"
        fill="#6b7488"
        letterSpacing="1.5"
      >
        {centre.mode.slice(0, 3).toUpperCase()}
      </text>
    </svg>
  )
}
