/**
 * Before → after on the fretboard (phase 77, template §7): two small
 * boards, frets 0–5 by default or the whole neck, chord tones only, root
 * marked, each moving note an arrow with its label ("B → C · up 1 fret"),
 * shared notes in a "stays" style. Drawn from the same voice-leading data
 * as the What-changes table.
 */

import { Note } from 'tonal'
import { useLocale } from '../lib/i18n/useLocale'
import { fill, learnStrings } from '../lib/i18n/learn'
import { pretty } from '../lib/learn/pretty'
import type { Pair } from '../lib/learn/page'
import { moveLabel } from '../lib/learn/moves'
import { FUNCTION_COLOURS } from '../lib/colour'

const TUNING = ['E', 'A', 'D', 'G', 'B', 'E']
const STRING_GAP = 16
const FRET_W = 34
const PAD_L = 22
const PAD_T = 10

const chroma = (n: string) => Note.chroma(n) ?? 0

/** Positions of a chord's tones on the first `frets` frets of each string. */
function positions(notes: string[], frets: number): { string: number; fret: number; note: string }[] {
  const out: { string: number; fret: number; note: string }[] = []
  TUNING.forEach((open, s) => {
    for (let f = 0; f <= frets; f++) {
      const c = (chroma(open) + f) % 12
      const hit = notes.find((n) => chroma(n) === c)
      if (hit) out.push({ string: s, fret: f, note: hit })
    }
  })
  return out
}


function Board({ notes, root, moving, stays, frets, label, lit }: { notes: string[]; root: string; moving: Map<string, number>; stays: Set<string>; frets: number; label: string; lit: boolean }) {
  const pos = positions(notes, frets)
  const W = PAD_L + (frets + 1) * FRET_W
  const H = PAD_T * 2 + 5 * STRING_GAP
  const accent = FUNCTION_COLOURS.modal.hex
  return (
    <svg viewBox={`0 0 ${W} ${H + 14}`} width={W} height={H + 14} role="img" aria-label={label} className="shrink-0" data-board={label} data-lit={lit ? '1' : '0'}>
      {TUNING.map((_, s) => (
        <line key={s} x1={PAD_L} x2={W - 4} y1={PAD_T + (5 - s) * STRING_GAP} y2={PAD_T + (5 - s) * STRING_GAP} stroke={lit ? '#3a4152' : '#232838'} strokeWidth={1} />
      ))}
      {Array.from({ length: frets + 1 }, (_, f) => (
        <line key={f} x1={PAD_L + f * FRET_W} x2={PAD_L + f * FRET_W} y1={PAD_T} y2={PAD_T + 5 * STRING_GAP} stroke={f === 0 ? '#8b93a6' : '#232838'} strokeWidth={f === 0 ? 3 : 1} />
      ))}
      {Array.from({ length: frets }, (_, f) => (
        <text key={f} x={PAD_L + (f + 0.5) * FRET_W} y={H + 10} textAnchor="middle" fontSize={8} fill="#4c5567" fontFamily="var(--font-mono)">
          {f + 1}
        </text>
      ))}
      {pos.map((p, i) => {
        const cx = p.fret === 0 ? PAD_L - 9 : PAD_L + (p.fret - 0.5) * FRET_W
        const cy = PAD_T + (5 - p.string) * STRING_GAP
        const isRoot = chroma(p.note) === chroma(root)
        const stay = stays.has(p.note)
        const move = moving.get(p.note)
        const colour = move !== undefined ? accent : stay ? '#6b7488' : '#3ddc97'
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={6.5} fill={isRoot ? colour : '#0d0f14'} stroke={colour} strokeWidth={isRoot ? 2 : 1.4} opacity={lit ? 1 : 0.85} />
            <text x={cx} y={cy + 3} textAnchor="middle" fontSize={7} fontWeight={700} fill={isRoot ? '#07080b' : colour} fontFamily="var(--font-mono)">
              {pretty(p.note)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function MiniBoards({ pair, whole, lit }: { pair: Pair; whole: boolean; lit: 'from' | 'to' | null }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const frets = whole ? 12 : 5
  const moving = new Map(pair.leading.moves.filter((m) => m.frets !== 0).map((m) => [m.from, m.frets]))
  const arriving = new Map(pair.leading.moves.filter((m) => m.frets !== 0).map((m) => [m.to, m.frets]))
  const stays = new Set(pair.leading.moves.filter((m) => m.frets === 0).map((m) => m.from))
  const nothing = moving.size === 0 && pair.leading.added.length === 0 && pair.from.symbol === pair.to.symbol
  return (
    <div className="rounded-lg border border-[#1e232e] bg-[#0d0f14] p-3" data-boards={`${pair.from.symbol}→${pair.to.symbol}`}>
      <div className="mb-1 flex flex-wrap items-baseline gap-x-3 text-[12px] text-[#8b93a6]">
        <span>
          <span className="text-[10px] tracking-[.16em] uppercase">{s.boardsBefore}</span> <span className="font-mono text-[14px] text-[#e6ebf5]">{pretty(pair.from.symbol)}</span>
        </span>
        <span aria-hidden>→</span>
        <span>
          <span className="text-[10px] tracking-[.16em] uppercase">{s.boardsAfter}</span> <span className="font-mono text-[14px] text-[#e6ebf5]">{pretty(pair.to.symbol)}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-start gap-3 overflow-x-auto">
        <Board notes={pair.from.notes} root={pair.from.root} moving={moving} stays={stays} frets={frets} label={pair.from.symbol} lit={lit === 'from'} />
        <Board notes={pair.to.notes} root={pair.to.root} moving={arriving} stays={stays} frets={frets} label={pair.to.symbol} lit={lit === 'to'} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px]" data-arrows>
        {nothing && <li className="text-[#6b7488]">{s.changesNothing}</li>}
        {!nothing &&
          pair.leading.moves.map((m) => (
            <li key={`${m.from}${m.to}`} style={{ color: m.frets === 0 ? '#6b7488' : FUNCTION_COLOURS.modal.hex }} className="font-mono">
              {m.frets === 0 ? `${pretty(m.from)} · ${s.stays}` : `${pretty(m.from)} → ${pretty(m.to)} · ${moveLabel(m.frets, s)}`}
            </li>
          ))}
        {pair.leading.added.map((n) => (
          <li key={`+${n}`} className="font-mono text-[#3ddc97]">
            {fill(s.changesAdded, { note: pretty(n) })}
          </li>
        ))}
      </ul>
    </div>
  )
}
