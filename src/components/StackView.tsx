import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, solfegeOn } from '../lib/i18n/useLocale'
import { chordName, keyLabel, noteName } from '../lib/i18n/notes'
import { functionName } from '../lib/i18n/chrome'
import type { Locale } from '../lib/i18n/locale'
import { NON_KEY } from '../lib/colour'
import { pitchOf, tones, type StackRow, type StackSection } from '../lib/stackRows'
import type { Voice } from '../lib/voicer'

/**
 * The stack view, step 1 (phase 89, flag `stack_view`): a keyboard across the
 * top as the pitch axis, one key per semitone, and one row per chord going
 * down — its notes as key-wide squares, the gaps between them in tones, and
 * where the key expected something else. Static picture; a row plays its
 * chord, a square plays its note.
 */

const LABEL = 110
const HEAD = 40
const VOICE: Record<Voice, string> = {
  bass: 'var(--color-stack-bass)',
  middle: 'var(--color-stack-middle)',
  fourth: 'var(--color-stack-fourth)',
  top: 'var(--color-stack-top)',
}
const BLACK = new Set([1, 3, 6, 8, 10])
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** "4th" in the reader's language; numbers only, no new words. */
function ordinal(n: number, locale: Locale): string {
  if (locale === 'en') return `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
  if (locale === 'fr') return n === 1 ? '1er' : `${n}e`
  if (locale === 'ja') return `${n}度`
  return `${n}º`
}

function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null)
  const [w, setW] = useState(720)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 720))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

export interface StackViewProps {
  sections: StackSection[]
  selected: number | null
  compact?: boolean
  onPlayRow: (index: number, pitches: string[]) => void
  onPlayNote: (pitch: string) => void
}

export function StackView({ sections, selected, compact = false, onPlayRow, onPlayNote }: StackViewProps) {
  const { t } = useLocale()
  const [voicing, setVoicing] = useState(false)
  return (
    <div data-stack-view className="flex flex-col gap-5">
      <label className="flex items-center gap-2 self-end text-[12px] text-[#a7b0bd]">
        <input type="checkbox" checked={voicing} onChange={(e) => setVoicing(e.target.checked)} />
        {t.stackVoicing}
      </label>
      {sections.map((s) => (
        <StackSectionView key={s.sectionIndex} section={s} selected={selected} compact={compact} voicing={voicing} onPlayRow={onPlayRow} onPlayNote={onPlayNote} />
      ))}
    </div>
  )
}

function StackSectionView({ section, selected, compact, voicing, onPlayRow, onPlayNote }: Omit<StackViewProps, 'sections'> & { section: StackSection; voicing: boolean }) {
  const { t, locale } = useLocale()
  const solfege = solfegeOn()
  const [wrap, width] = useWidth()
  const rowH = compact ? 64 : 80

  const [lo, hi] = useMemo(() => {
    const all = section.rows.flatMap((r) => [...r.played.map((n) => n.midi), ...r.expectedNotes.map((n) => n.midi)])
    let a = (all.length ? Math.min(...all) : 52) - 1
    let b = (all.length ? Math.max(...all) : 76) + 1
    for (let up = true; b - a + 1 < 25; up = !up) {
      if (up) b++
      else a--
    }
    return [a, b]
  }, [section.rows])

  const keys = hi - lo + 1
  const keyW = Math.max(12, Math.min(30, Math.floor((width - LABEL) / keys)))
  const svgW = LABEL + keys * keyW
  const svgH = HEAD + section.rows.length * rowH
  const x = (m: number) => LABEL + (m - lo) * keyW
  const inKey = new Set(section.rows[0]?.inKeyPcs ?? [])
  const name = (m: number) => noteName(SHARP_NAMES[m % 12], locale)

  return (
    <section data-stack-section={section.sectionIndex} className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span data-key-pill className="flex min-h-[30px] items-center rounded-full border border-[#7ad898]/40 bg-[#12261a] px-3 text-[13px] font-semibold text-[#8be0a4]">
          {t.key.charAt(0).toUpperCase() + t.key.slice(1)}: {keyLabel(section.centre.tonic, section.centre.mode, locale)}
        </span>
        <span className="text-[13px] text-[#a7b0bd]">{section.name}</span>
      </div>
      <div ref={wrap} className="overflow-x-auto">
        <svg width={svgW} height={svgH} role="img" aria-label={section.name} className="block select-none">
          {/* black-key columns, full height */}
          {Array.from({ length: keys }, (_, k) => lo + k)
            .filter((m) => BLACK.has(m % 12))
            .map((m) => <rect key={`col${m}`} x={x(m)} y={0} width={keyW} height={svgH} fill="#000" opacity={0.22} />)}
          {/* the keyboard */}
          {Array.from({ length: keys }, (_, k) => lo + k).map((m) => {
            const black = BLACK.has(m % 12)
            return (
              <g key={`k${m}`}>
                <rect x={x(m) + 0.5} y={0} width={keyW - 1} height={24} rx={2} fill={black ? '#3a4454' : '#c9ced8'} />
                {inKey.has(m % 12) && <circle data-in-key cx={x(m) + keyW / 2} cy={18} r={2.5} fill={black ? '#7ad898' : '#1d8a55'} />}
                {!black && (keyW >= 16 || m % 12 === 0) && (
                  <text x={x(m) + keyW / 2} y={35} textAnchor="middle" fontSize={9} fill="#7b8593">
                    {name(m)}
                  </text>
                )}
              </g>
            )
          })}
          {section.rows.map((r, i) => (
            <Row
              key={r.index}
              row={r}
              top={HEAD + i * rowH}
              rowH={rowH}
              width={svgW}
              keyW={keyW}
              x={x}
              selected={r.index === selected}
              voicing={voicing}
              label={[
                chordName(r.symbol, locale, solfege),
                r.expectedChord ? chordName(r.expectedChord, locale, solfege) : null,
                [r.label.roman, r.label.degree ? ordinal(r.label.degree, locale) : null].filter(Boolean).join(' · '),
                functionName(r.label.fn, t),
              ]}
              name={name}
              onPlayRow={onPlayRow}
              onPlayNote={onPlayNote}
            />
          ))}
        </svg>
      </div>
    </section>
  )
}

function Row({
  row,
  top,
  rowH,
  width,
  keyW,
  x,
  selected,
  voicing,
  label: [symbol, expected, second, third],
  name,
  onPlayRow,
  onPlayNote,
}: {
  row: StackRow
  top: number
  rowH: number
  width: number
  keyW: number
  x: (m: number) => number
  selected: boolean
  voicing: boolean
  label: [string, string | null, string, string]
  name: (m: number) => string
  onPlayRow: (index: number, pitches: string[]) => void
  onPlayNote: (pitch: string) => void
}) {
  const line = top + rowH / 2
  const foreign = row.atHome.foreign
  const play = () => onPlayRow(row.index, row.played.map((n) => pitchOf(n.midi)))
  const boxW = LABEL - 14
  return (
    <g
      data-stack-row={row.index}
      data-foreign={foreign || undefined}
      role="button"
      tabIndex={0}
      aria-label={symbol}
      className="cursor-pointer outline-none"
      onClick={play}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          play()
        }
      }}
    >
      <rect x={0} y={top} width={width} height={rowH} fill={selected ? '#1e2530' : 'transparent'} opacity={selected ? 0.8 : 1} />
      <line x1={LABEL} x2={width} y1={line} y2={line} stroke="#2a3340" strokeWidth={1} />
      {/* label */}
      <rect
        x={6}
        y={top + 8}
        width={boxW}
        height={rowH - 26}
        rx={6}
        fill={foreign ? `${NON_KEY.hex}1f` : '#12151c'}
        stroke={foreign ? `${NON_KEY.hex}66` : '#1e232e'}
      />
      <text x={14} y={top + 26} fontSize={14} fontWeight={700} fill="#e6e9ee">
        {symbol}
        {expected && (
          <tspan fontWeight={400} fill="#7b8593">
            {' '}· {expected}
          </tspan>
        )}
      </text>
      <text x={14} y={top + 40} fontSize={10} fill="#a7b0bd">
        {second}
      </text>
      <text x={14} y={top + 52} fontSize={9} fill="#7b8593">
        {third}
      </text>
      <rect x={6} y={top + rowH - 14} width={boxW} height={6} rx={3} fill="#1e2530" />
      <rect
        data-at-home={row.atHome.score}
        x={6}
        y={top + rowH - 14}
        width={boxW * row.atHome.score}
        height={6}
        rx={3}
        fill={foreign ? 'var(--color-stack-foreign)' : '#3ddc97'}
      />
      {/* gaps between neighbouring notes */}
      {row.played.slice(1).map((n, i) => {
        const a = row.played[i].midi
        const x0 = x(a) + keyW
        const w = x(n.midi) - x0
        if (w <= 0) return null
        const g = tones(row.gapsInTones[i])
        return (
          <g key={`gap${i}`}>
            <rect x={x0} y={line - 5} width={w} height={10} fill="#9aa4b8" opacity={0.18}>
              <title>{g}</title>
            </rect>
            {keyW >= 22 && w >= 16 && (
              <text x={x0 + w / 2} y={line + 3.5} textAnchor="middle" fontSize={10} fill="#a7b0bd">
                {g}
              </text>
            )}
          </g>
        )
      })}
      {/* where the key expected something else */}
      {row.expectedNotes.map((e, i) => {
        const isForeign = row.played.find((p) => p.voice === e.forVoice)?.marker === 'foreign'
        if (!isForeign && !voicing) return null
        return (
          <rect
            key={`exp${i}`}
            data-expected={isForeign ? 'foreign' : 'octave'}
            x={x(e.midi) + 1}
            y={line - 7}
            width={keyW - 2}
            height={14}
            rx={2}
            fill="none"
            stroke={isForeign ? 'var(--color-stack-foreign-ghost)' : '#7b8593'}
            strokeDasharray="3 2"
          >
            <title>{name(e.midi)}</title>
          </rect>
        )
      })}
      {/* the notes played */}
      {row.played.map((n) => (
        <rect
          key={`n${n.midi}`}
          data-note={n.midi}
          data-voice={n.voice}
          data-marker={n.marker}
          x={x(n.midi) + 1}
          y={line - 7}
          width={keyW - 2}
          height={14}
          rx={2}
          fill={n.marker === 'foreign' ? 'var(--color-stack-foreign)' : VOICE[n.voice]}
          stroke={n.marker === 'foreign' ? 'var(--color-stack-foreign-edge)' : 'none'}
          strokeWidth={1.5}
          onClick={(e) => {
            e.stopPropagation()
            onPlayNote(pitchOf(n.midi))
          }}
        >
          <title>{name(n.midi)}</title>
        </rect>
      ))}
    </g>
  )
}
