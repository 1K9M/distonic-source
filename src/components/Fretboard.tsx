import { Note } from 'tonal'
import { NON_KEY, type Swatch } from '../lib/colour'
import { FRET_COUNT, INLAYS, fretPositions, type Tuning } from '../lib/fretboard'
import { pretty } from '../lib/learn/pretty'

/**
 * Full-neck fretboard, 15 frets, low string at the bottom.
 *
 * Four visual weights, in descending order of "look here":
 *   non-key note  cyan, ringed, largest — the note that makes the chord interesting
 *   chord tone    filled in the function colour
 *   chord root    filled, squared off, so you can find your anchor
 *   scale tone    dim grey — available, not the point
 */

const LEFT = 34
const RIGHT = 14
const TOP = 20
const BOTTOM = 32
const STRING_GAP = 28
const FRET_W = 54

const W = LEFT + FRET_W * (FRET_COUNT + 1) + RIGHT
const H = TOP + STRING_GAP * 5 + BOTTOM

export interface FretboardProps {
  tuning: Tuning
  /** Notes of the selected chord-scale. */
  scaleNotes: string[]
  /**
   * The scale is the subject, not the background.
   *
   * Scale tones are drawn nearly into the board on purpose: against a chord
   * they are context, and context that competes with the shape is noise. In
   * the key layer there is no shape to compete with — the scale *is* what was
   * asked for — and the same dimming makes it look like only the root is lit.
   */
  scaleProminent?: boolean
  /** Notes of the chord itself. */
  chordNotes: string[]
  /** Chord tones that fall outside the song's key. */
  nonKeyNotes: string[]
  root: string
  swatch: Swatch
  /** Fret per string of the shape being sounded, low to high. */
  voicing?: (number | null)[]
  /**
   * Phase 91: on a phone the neck runs down the screen — strings as columns,
   * the nut at the top, the low string on the left. Labels stay upright.
   */
  vertical?: boolean
}

const chromaSet = (notes: string[]) =>
  new Set(notes.map((n) => Note.chroma(n)).filter((n): n is number => n !== undefined))

export function Fretboard({
  tuning,
  scaleNotes,
  scaleProminent = false,
  chordNotes,
  nonKeyNotes,
  root,
  swatch,
  voicing,
  vertical = false,
}: FretboardProps) {
  /** Under the quarter turn, each label turns back about its own centre. */
  const upright = (x: number, y: number) => (vertical ? `rotate(-90 ${x} ${y - 3.5})` : undefined)
  const scale = chromaSet(scaleNotes)
  const chord = chromaSet(chordNotes)
  const foreign = chromaSet(nonKeyNotes)
  const rootChroma = Note.chroma(root)

  // Chord tones first so the scale's spelling never overrides the chord's.
  const positions = fretPositions(tuning, [...chordNotes, ...scaleNotes])

  const stringY = (s: number) => TOP + (5 - s) * STRING_GAP
  const fretX = (f: number) => LEFT + FRET_W * f + FRET_W / 2

  return (
    // Scales to the panel rather than scrolling, because the whole neck at once
    // is the point. Below a floor it stops scaling and starts scrolling: at
    // phone width, fitting 15 frets across means 26px each, and a neck you
    // cannot read is worse than one you have to pan.
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={vertical ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`}
        // Never larger than it was drawn. With the analysis panel now running
        // the full width of the window, `width: 100%` was stretching the neck
        // to half the screen height to say the same thing.
        width="100%"
        // Scaled down as a whole rather than by shrinking the gaps: the dot
        // radii and label sizes are absolute, so tightening the string spacing
        // would collide them. 620 puts the neck near 130px tall — a third less
        // than it was drawn at, and still readable at arm's length.
        style={vertical ? { maxWidth: 230, margin: '0 auto', display: 'block' } : { minWidth: 520, maxWidth: 620 }}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Fretboard in ${tuning.name}`}
      >
        <defs>
          <linearGradient id="neck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#161a22" />
            <stop offset="50%" stopColor="#11141b" />
            <stop offset="100%" stopColor="#0b0d12" />
          </linearGradient>
          <filter id="dotGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g transform={vertical ? `translate(${H} 0) rotate(90)` : undefined}>

        <rect
          x={LEFT}
          y={TOP - 12}
          width={W - LEFT - RIGHT}
          height={STRING_GAP * 5 + 24}
          rx="4"
          fill="url(#neck)"
          stroke="#232936"
        />

        {/* inlays */}
        {INLAYS.map((f) =>
          f === 12 ? (
            <g key={f} opacity="0.5">
              <circle cx={fretX(f)} cy={TOP + STRING_GAP * 1.5} r="4.5" fill="#2c3444" />
              <circle cx={fretX(f)} cy={TOP + STRING_GAP * 3.5} r="4.5" fill="#2c3444" />
            </g>
          ) : (
            <circle
              key={f}
              cx={fretX(f)}
              cy={TOP + STRING_GAP * 2.5}
              r="4.5"
              fill="#2c3444"
              opacity="0.5"
            />
          ),
        )}

        {/* frets */}
        {Array.from({ length: FRET_COUNT + 1 }, (_, i) => i).map((f) => (
          <line
            key={f}
            x1={LEFT + FRET_W * f}
            x2={LEFT + FRET_W * f}
            y1={TOP - 12}
            y2={TOP + STRING_GAP * 5 + 12}
            stroke={f === 1 ? '#8b93a6' : '#252b38'}
            strokeWidth={f === 1 ? 4 : 1.5}
          />
        ))}

        {/* strings */}
        {tuning.strings.map((open, s) => (
          <g key={s}>
            <line
              x1={LEFT}
              x2={W - RIGHT}
              y1={stringY(s)}
              y2={stringY(s)}
              stroke="#39414f"
              strokeWidth={0.8 + (5 - s) * 0.24}
            />
            <text
                transform={upright(LEFT - 12, stringY(s) + 4)}
              x={LEFT - 12}
              y={stringY(s) + 4}
              textAnchor="end"
              className="fill-[#6b7488] font-mono"
              fontSize="12"
            >
              {Note.pitchClass(open)}
            </text>
          </g>
        ))}

        {/* fret numbers */}
        {Array.from({ length: FRET_COUNT + 1 }, (_, f) => f).map((f) => (
          <text
                transform={upright(fretX(f), H - 11)}
            key={f}
            x={fretX(f)}
            y={H - 11}
            textAnchor="middle"
            className={INLAYS.includes(f) ? 'fill-[#8b93a6]' : 'fill-[#4c5567]'}
            fontSize="11"
            fontFamily="var(--font-mono)"
          >
            {f}
          </text>
        ))}

        {/* the shape being sounded, ringed so it reads on top of the scale */}
        {voicing?.map((f, stringIndex) =>
          f === null ? null : (
            <circle
              key={`v${stringIndex}`}
              cx={fretX(f)}
              cy={stringY(stringIndex)}
              r="15"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2"
              opacity="0.9"
            />
          ),
        )}
        {voicing?.map((f, stringIndex) =>
          f !== null ? null : (
            <text
                transform={upright(LEFT - 24, stringY(stringIndex) + 4)}
              key={`m${stringIndex}`}
              x={LEFT - 24}
              y={stringY(stringIndex) + 4}
              textAnchor="middle"
              fontSize="11"
              fill="#4c5567"
              fontFamily="var(--font-mono)"
            >
              ×
            </text>
          ),
        )}

        {/* notes */}
        {positions.map((p) => {
          const inScale = scale.has(p.chroma)
          const inChord = chord.has(p.chroma)
          if (!inScale && !inChord) return null

          const isForeign = foreign.has(p.chroma)
          const isRoot = p.chroma === rootChroma
          const cx = fretX(p.fret)
          const cy = stringY(p.string)

          if (isForeign) {
            return (
              <g key={`${p.string}-${p.fret}`} filter="url(#dotGlow)">
                <circle cx={cx} cy={cy} r="14" fill={NON_KEY.fill} />
                <circle
                  cx={cx}
                  cy={cy}
                  r="11"
                  fill={NON_KEY.hex}
                  stroke="#e8feff"
                  strokeWidth="1.6"
                />
                <text
                transform={upright(cx, cy + 3.5)}
                  x={cx}
                  y={cy + 3.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#04222a"
                  fontFamily="var(--font-mono)"
                >
                  {pretty(p.name)}
                </text>
              </g>
            )
          }

          if (inChord) {
            return (
              <g key={`${p.string}-${p.fret}`}>
                {isRoot ? (
                  <rect
                    x={cx - 11}
                    y={cy - 11}
                    width="22"
                    height="22"
                    rx="3"
                    fill={swatch.hex}
                    stroke="#0b0d12"
                    strokeWidth="1.5"
                  />
                ) : (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="11"
                    fill={swatch.hex}
                    stroke="#0b0d12"
                    strokeWidth="1.5"
                  />
                )}
                <text
                transform={upright(cx, cy + 3.5)}
                  x={cx}
                  y={cy + 3.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#07080b"
                  fontFamily="var(--font-mono)"
                >
                  {pretty(p.name)}
                </text>
              </g>
            )
          }

          return (
            <g key={`${p.string}-${p.fret}`}>
              <circle
                cx={cx}
                cy={cy}
                r={scaleProminent ? 10.5 : 9.5}
                fill={scaleProminent ? swatch.fill : '#1a1f29'}
                stroke={scaleProminent ? swatch.hex : '#333c4d'}
                strokeWidth={scaleProminent ? 1.6 : 1}
              />
              <text
                transform={upright(cx, cy + 3)}
                x={cx}
                y={cy + 3}
                textAnchor="middle"
                fontSize={scaleProminent ? 9.5 : 9}
                fontWeight={scaleProminent ? 600 : undefined}
                fill={scaleProminent ? '#e6ebf5' : '#7c8598'}
                fontFamily="var(--font-mono)"
              >
                {pretty(p.name)}
              </text>
            </g>
          )
        })}
        </g>
      </svg>
    </div>
  )
}
