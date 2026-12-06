/**
 * A chord shape, drawn the way chord shapes are drawn.
 *
 * The fret patterns were correct and unreadable: a row of six-digit numbers
 * tells you nothing at a glance, and glancing is the entire job. This is the
 * grid every songbook uses — strings across, frets down, dots where the
 * fingers go, x and o above for muted and open.
 */

const STRINGS = 6
const FRETS = 4
const GAP_X = 8
const GAP_Y = 11
const TOP = 12
/** Room to the left for the fret number, which is where it is written. */
const LEFT = 14
const W = LEFT + GAP_X * (STRINGS - 1) + 5

/**
 * Which four frets to draw.
 *
 * The window has to contain the *highest* fret, not the lowest. Deciding it on
 * the lowest drew a shape at 2–5 from the nut and then had nowhere to put the
 * fifth-fret dots — they were laid out on a row that does not exist and
 * clipped off the bottom of the box.
 */
export function chordBoxWindow(frets: (number | null)[]): { base: number; atNut: boolean } {
  const played = frets.filter((f): f is number => f !== null && f > 0)
  if (played.length === 0) return { base: 1, atNut: true }
  const highest = Math.max(...played)
  if (highest <= FRETS) return { base: 1, atNut: true }
  return { base: Math.min(...played), atNut: false }
}

export function ChordBox({
  frets,
  colour,
  dim,
}: {
  /** Fret per string, low E first. null is a muted string. */
  frets: (number | null)[]
  colour: string
  dim?: boolean
}) {
  // Open shapes are drawn against the nut; anything higher is drawn as a
  // window with the fret number beside it, which is how it is written.
  const { base, atNut } = chordBoxWindow(frets)
  const height = TOP + GAP_Y * FRETS + 4

  const x = (s: number) => LEFT + s * GAP_X
  const y = (f: number) => TOP + (f - base + 0.5) * GAP_Y

  return (
    <svg
      width={W}
      height={height}
      viewBox={`0 0 ${W} ${height}`}
      aria-hidden
      style={{ opacity: dim ? 0.55 : 1 }}
    >
      {/* nut, or the top of the window */}
      <line
        x1={LEFT}
        x2={LEFT + GAP_X * (STRINGS - 1)}
        y1={TOP}
        y2={TOP}
        stroke={atNut ? '#8b93a6' : '#2b3243'}
        strokeWidth={atNut ? 2.5 : 1}
      />
      {Array.from({ length: FRETS }, (_, i) => (
        <line
          key={`f${i}`}
          x1={LEFT}
          x2={LEFT + GAP_X * (STRINGS - 1)}
          y1={TOP + GAP_Y * (i + 1)}
          y2={TOP + GAP_Y * (i + 1)}
          stroke="#2b3243"
          strokeWidth={1}
        />
      ))}
      {Array.from({ length: STRINGS }, (_, s) => (
        <line
          key={`s${s}`}
          x1={x(s)}
          x2={x(s)}
          y1={TOP}
          y2={TOP + GAP_Y * FRETS}
          stroke="#2b3243"
          strokeWidth={1}
        />
      ))}

      {!atNut && (
        <text x={LEFT - 3} y={TOP + GAP_Y - 3} fontSize="7.5" textAnchor="end" fill="#6b7488">
          {base}
        </text>
      )}

      {frets.map((f, s) => {
        if (f === null)
          return (
            <text
              key={`m${s}`}
              x={x(s)}
              y={TOP - 3}
              fontSize="7.5"
              textAnchor="middle"
              fill="#4c5567"
            >
              ×
            </text>
          )
        if (f === 0)
          return (
            <circle
              key={`o${s}`}
              cx={x(s)}
              cy={TOP - 5}
              r={2.4}
              fill="none"
              stroke={colour}
              strokeWidth={1}
            />
          )
        return <circle key={`d${s}`} cx={x(s)} cy={y(f)} r={3.1} fill={colour} />
      })}
    </svg>
  )
}
