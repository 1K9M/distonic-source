/**
 * A chord chip and its card (phase 77, template §4 and Appendix A): the
 * chip shows name, numeral and quality word; hovering or tapping it opens
 * the card — the notes, each note's interval from the root in frets and
 * name, and the role word. All computed for the key on screen.
 */

import { useId, useState } from 'react'
import { FUNCTION_COLOURS } from '../lib/colour'
import { fill, learnStrings } from '../lib/i18n/learn'
import { noteName } from '../lib/i18n/notes'
import { useLocale } from '../lib/i18n/useLocale'
import type { Role } from '../lib/learn/concepts'
import { pretty } from '../lib/learn/pretty'
import { intervalsOf, type Quality } from '../lib/learn/theory'

export function ChordCard({ symbol, numeral, quality, notes, role, outside }: { symbol: string; numeral: string; quality: Quality; notes: string[]; role?: Role | null; outside?: boolean }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const facts = intervalsOf(notes)
  return (
    <div className="w-[240px] rounded-lg border border-[#2b3243] bg-[#0d0f14] p-3 text-[12px] shadow-xl" role="dialog" data-chord-card={symbol}>
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[18px] text-[#e6ebf5]">{pretty(symbol)}</span>
        <span className="font-mono text-[12px]" style={{ color: outside ? FUNCTION_COLOURS.modal.hex : '#8b93a6' }}>{numeral}</span>
        <span className="text-[#6b7488]">{s.quality[quality]}</span>
      </div>
      <div className="mt-2 text-[10px] tracking-[.14em] text-[#6b7488] uppercase">
        {s.cardNotes} · {s.cardFromRoot}
      </div>
      <ul className="mt-1 space-y-0.5">
        {facts.map((f) => (
          <li key={f.note} className="flex justify-between gap-3">
            <span className="font-mono text-[#e6ebf5]">{pretty(noteName(f.note, locale))}</span>
            <span className="text-[#8b93a6]">
              {s.interval[f.name as keyof typeof s.interval] ?? f.name}
              {f.frets > 0 && <span className="ml-1 text-[#4c5567]">({fill(s.fretsAbbr, { n: f.frets })})</span>}
            </span>
          </li>
        ))}
      </ul>
      {role && (
        <p className="mt-2 text-[11px]" style={{ color: FUNCTION_COLOURS.modal.hex }}>
          {s.role[role]}
        </p>
      )}
    </div>
  )
}

export function ChordChip({
  symbol, numeral, quality, notes, role, lit = true, outside = false, small = false, playing = false, marked = false, ...rest
}: {
  symbol: string; numeral: string; quality: Quality; notes: string[]; role?: Role | null; lit?: boolean; outside?: boolean; small?: boolean; playing?: boolean; marked?: boolean; 'data-chip-key'?: string; 'data-chip'?: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const accent = FUNCTION_COLOURS.modal.hex
  const colour = outside ? accent : '#e6ebf5'
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className={`flex cursor-pointer flex-col items-start rounded-md border text-left leading-none transition-[box-shadow,background] duration-100 ${small ? 'min-h-[36px] px-2 py-1' : 'min-h-[44px] px-2.5 py-1.5'}`}
        style={{
          borderColor: marked ? accent : outside ? accent : lit ? '#3a4152' : '#1e232e',
          background: playing ? (outside ? FUNCTION_COLOURS.modal.fill : 'rgba(230,235,245,0.08)') : 'transparent',
          boxShadow: playing ? `0 0 0 1px ${outside ? accent : '#8b93a6'}` : undefined,
          opacity: lit ? 1 : 0.45,
          color: colour,
        }}
        {...rest}
      >
        <span className={`font-mono ${small ? 'text-[13px]' : 'text-[15px]'}`}>{pretty(symbol)}</span>
        <span className={`mt-0.5 flex gap-1.5 ${small ? 'text-[9.5px]' : 'text-[10px]'} text-[#8b93a6]`}>
          <span className="font-mono">{numeral}</span>
          {!small && <span>{s.quality[quality]}</span>}
          {!small && role && <span style={{ color: accent }}>· {s.role[role]}</span>}
        </span>
      </button>
      {open && (
        <span id={id} className="absolute top-full left-0 z-20 mt-1">
          <ChordCard symbol={symbol} numeral={numeral} quality={quality} notes={notes} role={role} outside={outside} />
        </span>
      )}
    </span>
  )
}
