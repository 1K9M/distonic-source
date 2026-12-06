import { FUNCTION_COLOURS, NON_KEY } from '../lib/colour'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * The notation, stated once, on the empty screen.
 *
 * This is a dense instrument with no tooltips by design, so the one place it
 * explains itself is here — before there is anything to read.
 */

const W = 520
const H = 372
const BLOCK_W = 84
const BLOCK_H = 42
const GAP = 8
const PAD_T = 30
const LANE = 300

// A miniature progression in C: I - V - vi - bVII - V/vi - vi
const DEMO = [
  { symbol: 'C', numeral: 'I', fn: 'tonic', tension: 0.0, chromatic: false, sure: true },
  { symbol: 'G', numeral: 'V', fn: 'dominant', tension: 0.22, chromatic: false, sure: true },
  { symbol: 'Am', numeral: 'vi', fn: 'tonic', tension: 0.18, chromatic: false, sure: true },
  { symbol: 'Bb', numeral: 'bVII', fn: 'modal', tension: 0.58, chromatic: true, sure: true },
  { symbol: 'E7', numeral: 'V/vi', fn: 'chromatic', tension: 0.86, chromatic: true, sure: true },
  { symbol: 'A5', numeral: 'vi', fn: 'tonic', tension: 0.18, chromatic: false, sure: false },
] as const

export function ReadingKey() {
  const { t } = useLocale()
  const span = LANE - BLOCK_W
  const x = (t: number) => t * span
  const y = (i: number) => PAD_T + i * (BLOCK_H + GAP)

  const contour = DEMO.map(
    (d, i) => `${x(d.tension) + BLOCK_W / 2},${y(i) + BLOCK_H / 2}`,
  ).join(' ')

  return (
    <div className="flex flex-col items-center gap-5">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ maxWidth: W }}
        role="img"
        aria-label={t.howToRead}
      >
        <defs>
          <filter id="rkGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id="rkHatch" width="7" height="7" patternTransform="rotate(-45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>

        {/* the two guides the real ribbon draws */}
        <line x1={x(0)} y1={PAD_T - 8} x2={x(0)} y2={H - 8} stroke="#1e232e" strokeDasharray="3 4" />
        <line x1={x(0.45)} y1={PAD_T - 8} x2={x(0.45)} y2={H - 8} stroke="#242b3a" strokeDasharray="3 4" />
        <text x={x(0)} y={PAD_T - 16} fontSize="9" fill="#39414f" fontFamily="var(--font-mono)" letterSpacing="1.4">{t.home}</text>
        <text x={x(0.45)} y={PAD_T - 16} fontSize="9" fill="#2f3746" fontFamily="var(--font-mono)" letterSpacing="1.4">{t.edgeOfKey}</text>

        <polyline points={contour} fill="none" stroke="#3c465c" strokeWidth="1.6" strokeLinejoin="round" filter="url(#rkGlow)" />

        {DEMO.map((d, i) => {
          const c = FUNCTION_COLOURS[d.fn]
          return (
            <g key={d.symbol} style={{ color: c.hex }}>
              <rect
                x={x(d.tension)}
                y={y(i)}
                width={BLOCK_W}
                height={BLOCK_H}
                rx="4"
                fill={d.chromatic ? 'transparent' : c.fill}
                stroke={c.hex}
                strokeWidth="1"
                strokeDasharray={d.chromatic ? '4 3' : undefined}
              />
              {d.chromatic && (
                <rect
                  x={x(d.tension)}
                  y={y(i)}
                  width={BLOCK_W}
                  height={BLOCK_H}
                  rx="4"
                  fill="url(#rkHatch)"
                  opacity="0.32"
                />
              )}
              {!d.sure && (
                <>
                  <circle cx={x(d.tension) + BLOCK_W - 10} cy={y(i) + 10} r="5.5" fill="none" stroke={c.hex} />
                  <text x={x(d.tension) + BLOCK_W - 10} y={y(i) + 13} textAnchor="middle" fontSize="8" fill={c.hex} fontFamily="var(--font-mono)">?</text>
                </>
              )}
              <text x={x(d.tension) + 8} y={y(i) + 19} fontSize="14" fontWeight="600" fill={c.hex}>
                {d.symbol}
              </text>
              <text x={x(d.tension) + 8} y={y(i) + 33} fontSize="10" fill={c.hex} opacity="0.75" fontFamily="var(--font-mono)">
                {d.numeral}
              </text>
            </g>
          )
        })}

        {/* what the horizontal channel means */}
        <line x1={x(0)} y1={H - 20} x2={LANE} y2={H - 20} stroke="#2b3243" />
        <polygon points={`${LANE},${H - 20} ${LANE - 6},${H - 23.5} ${LANE - 6},${H - 16.5}`} fill="#2b3243" />
        <text x={x(0)} y={H - 6} fontSize="9.5" fill="#6b7488" fontFamily="var(--font-mono)">
          further from the tonal centre
        </text>
        <text x={LANE + 16} y={PAD_T + 14} fontSize="9.5" fill="#6b7488" fontFamily="var(--font-mono)">
          the song
        </text>
        <text x={LANE + 16} y={PAD_T + 26} fontSize="9.5" fill="#6b7488" fontFamily="var(--font-mono)">
          reads down
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[10.5px] text-[#6b7488]">
        <Swatch colour={FUNCTION_COLOURS.tonic.hex}>{t.tonic}</Swatch>
        <Swatch colour={FUNCTION_COLOURS.subdominant.hex}>{t.subdominant}</Swatch>
        <Swatch colour={FUNCTION_COLOURS.dominant.hex}>{t.dominant}</Swatch>
        <Swatch colour={FUNCTION_COLOURS.modal.hex}>{t.borrowed}</Swatch>
        <Swatch colour={FUNCTION_COLOURS.chromatic.hex} outline>
          chromatic
        </Swatch>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: NON_KEY.hex }} />
          non-key note
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex h-3 w-3 items-center justify-center rounded-full border border-[#6b7488] text-[7px]">
            ?
          </span>
          no third heard
        </span>
      </div>
    </div>
  )
}

function Swatch({
  colour,
  outline,
  children,
}: {
  colour: string
  outline?: boolean
  children: React.ReactNode
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="h-2.5 w-2.5 rounded-sm"
        style={{
          background: outline ? 'transparent' : colour,
          border: `1px ${outline ? 'dashed' : 'solid'} ${colour}`,
        }}
      />
      {children}
    </span>
  )
}
