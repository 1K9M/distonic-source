import { useEffect, useState, type ReactNode } from 'react'
import type { AnalysedChord } from '../lib/analysis'
import { swatchFor, type ColourMode } from '../lib/colour'
import { chordName, keyLabel, noteName } from '../lib/i18n/notes'
import { solfegeOn, useLocale } from '../lib/i18n/useLocale'
import { pitchOf, tones, type StackSection } from '../lib/stackRows'

/**
 * Phase 90, flag `ui.map-views`: one piano, the compact map and the stack rows
 * that read against it. The piano's keys are the stack's x-axis, so all three
 * share a 160px gutter and one key width (`useKeyWidth`).
 *
 * Mocks: docs/plans/mocks/chord-map-views-{map,stack}.html.
 */

/** The piano: two octaves, C3–B4, one key per semitone. The stack is voiced inside it. */
export const PIANO = { lo: 48, hi: 71 }
export const GUTTER = 160
const KEYS = PIANO.hi - PIANO.lo + 1
const BLACK = new Set([1, 3, 6, 8, 10])
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const mod = (n: number) => ((n % 12) + 12) % 12

/**
 * One key's width, from the left column's content width: 22–40px (14–40
 * without the gutter); a fixed 28 on a phone. The column is watched from the
 * moment it exists, so a gallery song that arrives after the first render,
 * and a panel dragged wider, both resize the keys.
 */
export function useKeyWidth(narrow: boolean, gutter = GUTTER): [(el: HTMLDivElement | null) => void, number] {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const read = () => {
      const cs = getComputedStyle(el)
      setW(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  const width = (w > 0 ? w : 1024) - gutter
  return [setEl, narrow ? 28 : Math.max(gutter === 0 ? 14 : 22, Math.min(40, Math.floor(width / KEYS)))]
}

export function Piano({
  keyW,
  lit,
  inKey,
  onKey,
  gutter,
  height = 220,
  bare = false,
}: {
  keyW: number
  /** MIDI notes to light. */
  lit: number[]
  /** Pitch classes in the key: a dot on white keys, the name on black ones. */
  inKey: number[]
  onKey: (pitch: string) => void
  gutter: ReactNode
  height?: number
  /** Phase 91, 640–1023px: no 160px gutter — the keys take the width; the caption sits on a line above. */
  bare?: boolean
}) {
  const { locale } = useLocale()
  const on = new Set(lit)
  const keyed = new Set(inKey)
  return (
    <div className="overflow-x-auto" data-mv-piano-scroll>
      {bare && <div className="mb-2 flex min-h-[20px] flex-wrap items-baseline gap-x-3" data-mv-caption>{gutter}</div>}
      <div className="flex rounded-[10px] border border-[#1e2530] bg-[#10141a]" style={{ width: (bare ? 0 : GUTTER) + KEYS * keyW, height }} data-mv-piano>
        {!bare && (
          <div className="flex shrink-0 flex-col justify-end gap-1 px-4 pb-3" style={{ width: GUTTER }}>
            {gutter}
          </div>
        )}
        {Array.from({ length: KEYS }, (_, k) => PIANO.lo + k).map((m) => {
          const black = BLACK.has(mod(m))
          const isLit = on.has(m)
          const name = noteName(SHARP[mod(m)], locale)
          return (
            <button
              key={m}
              type="button"
              data-key={m}
              data-lit={isLit || undefined}
              aria-label={name}
              onClick={() => onKey(pitchOf(m))}
              className="relative flex cursor-pointer flex-col justify-end border-0 p-0"
              style={{ width: keyW, height: '100%', background: black ? '#2a3340' : isLit ? '#7ad898' : '#f2f3f5', borderRight: black ? 'none' : '1px solid #c9ced8' }}
            >
              {black ? (
                <span
                  className="absolute top-0 left-0 flex w-full items-end justify-center pb-1 font-mono text-[10px]"
                  style={{ height: '62%', background: isLit ? '#7ad898' : '#1e2530', color: isLit ? '#0b0e12' : '#7b8593' }}
                >
                  {keyed.has(mod(m)) || isLit ? name : ''}
                </span>
              ) : (
                <span className={`flex flex-col items-center pb-2 font-mono text-[10px] text-[#3a4454] ${height < 160 ? 'gap-1' : 'gap-2'}`}>
                  {keyed.has(mod(m)) && !isLit && <span data-in-key className="h-[6px] w-[6px] rounded-full bg-[#5cbf7c]" />}
                  {name}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** The gutter's text: the selected chord and its notes, and a hint. */
export function PianoGutter({ chord, hint }: { chord: AnalysedChord | null; hint: string }) {
  const { locale } = useLocale()
  const solfege = solfegeOn()
  return (
    <>
      {chord && (
        <div className="font-mono text-[13px]" data-mv-gutter-chord>
          <span className="text-[15px] font-semibold text-[#8be0a4]">{chordName(chord.symbol, locale, solfege)}</span>{' '}
          <span className="text-[#a7b0bd]">{chord.notes.map((n) => noteName(n, locale)).join(' · ')}</span>
        </div>
      )}
      <div className="font-mono text-[11px] leading-snug text-[#6b7488]">{hint}</div>
    </>
  )
}

interface Line {
  section: number
  number: number
  first: boolean
  indexes: number[]
}

/** Chart lines, in order: the sheet's own lines within each section, numbered from 1. */
function linesOf(chords: AnalysedChord[]): Line[] {
  const out: Line[] = []
  chords.forEach((c, i) => {
    const last = out[out.length - 1]
    const s = c.occurrence.sectionIndex
    const l = c.occurrence.lineIndex
    if (last && last.section === s && chords[last.indexes[0]].occurrence.lineIndex === l) last.indexes.push(i)
    else {
      const first = !last || last.section !== s
      out.push({ section: s, number: first ? 1 : last.number + 1, first, indexes: [i] })
    }
  })
  return out
}

/** A map chip. 2026-10-07, the owner: a little smaller (was 150 × 46, gap 8, 19 px names). */
const CHIP = { w: 128, h: 40, gap: 6, perRow: 4 }

export function CompactMap({
  chords,
  sectionNames,
  selected,
  colourMode,
  onSelect,
  narrow = false,
  fluid = false,
}: {
  chords: AnalysedChord[]
  sectionNames: string[]
  selected: number | null
  colourMode: ColourMode
  onSelect: (i: number) => void
  /** A phone: no gutter — the section name above its lines, four chips sharing the width. */
  narrow?: boolean
  /** Phase 91, 640–1023px: the chips share what is left after the gutter, never wider than on a desk. */
  fluid?: boolean
}) {
  const { locale } = useLocale()
  const solfege = solfegeOn()
  const sel = selected !== null ? chords[selected]?.symbol : null
  const lines = linesOf(chords)
  return (
    <div data-mv-map>
      {lines.map((line, li) => {
        const rows: number[][] = []
        for (let k = 0; k < line.indexes.length; k += CHIP.perRow) rows.push(line.indexes.slice(k, k + CHIP.perRow))
        return (
          <div key={li} className={`flex ${narrow ? 'flex-wrap' : ''} ${line.first && li > 0 ? 'mt-4' : ''} ${!line.first ? 'border-t border-[#1a1f26]' : ''} py-[6px]`} data-mv-line={line.number}>
            {narrow && line.first && (
              <span className="mb-2 w-full font-mono text-[11px] tracking-[0.24em] text-[#a7b0bd] uppercase" data-mv-section>
                {sectionNames[line.section]}
              </span>
            )}
            <div className={`flex shrink-0 items-center justify-between ${narrow ? 'w-4 pr-1' : 'pr-4'}`} style={narrow ? undefined : { width: GUTTER }}>
              {!narrow && (
                <span className="font-mono text-[12px] tracking-[0.24em] text-[#a7b0bd] uppercase" data-mv-section>
                  {line.first ? sectionNames[line.section] : ''}
                </span>
              )}
              <span className="font-mono text-[10px] text-[#4e5a6b]">{line.number}</span>
            </div>
            <div className={`flex flex-col ${narrow || fluid ? 'min-w-0 flex-1' : ''}`} style={{ gap: CHIP.gap }}>
              {rows.map((row, ri) => (
                <div key={ri} className="flex" style={{ gap: narrow ? 6 : CHIP.gap }}>
                  {row.map((i) => {
                    const c = chords[i]
                    const sw = swatchFor(colourMode, c.function, c.notes[0])
                    const lit = sel !== null && c.symbol === sel
                    const glow = i === selected
                    return (
                      <button
                        key={i}
                        type="button"
                        data-chord-card={i}
                        data-lit={lit || undefined}
                        data-glow={glow || undefined}
                        onClick={() => onSelect(i)}
                        className="flex cursor-pointer items-center justify-center gap-2 rounded-lg p-0"
                        style={{
                          width: narrow ? `calc((100% - ${6 * (CHIP.perRow - 1)}px) / ${CHIP.perRow})` : fluid ? `min(${CHIP.w}px, calc((100% - ${CHIP.gap * (CHIP.perRow - 1)}px) / ${CHIP.perRow}))` : CHIP.w,
                          height: CHIP.h,
                          border: `${glow ? 2 : 1}px solid ${lit ? sw.hex : `${sw.hex}88`}`,
                          background: lit ? sw.fill : '#0f141a',
                          color: sw.hex,
                          boxShadow: glow ? `0 0 20px ${sw.glow}` : undefined,
                        }}
                      >
                        <span className={narrow ? 'text-[14px]' : 'text-[16px]'}>{chordName(c.symbol, locale, solfege)}</span>
                        <span className={`font-mono opacity-80 ${narrow ? 'text-[10px]' : 'text-[11px]'}`}>{c.romanNumeral}</span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const ROLE_COLOUR = { root: '#9cc4ff', third: '#c2a4e6', fifth: '#f0b86e', other: '#9aa4b8' } as const
const FOREIGN = '#ff6b6b'
const ROW = 36
const SQUARE = 18
/** Phase 91: the octave a phone's folded stack is drawn in, C3–B3 — where the stack's voicer puts most notes. */
export const FOLD = { lo: 48, hi: 59 }

/** Which member of the chord a note is, by its distance above the root. */
function roleOf(midi: number, rootPc: number | null): keyof typeof ROLE_COLOUR {
  if (rootPc === null) return 'other'
  const d = mod(midi - rootPc)
  return d === 0 ? 'root' : d === 3 || d === 4 || d === 2 || d === 5 ? 'third' : d === 6 || d === 7 || d === 8 ? 'fifth' : 'other'
}

export function StackLegend() {
  const { t } = useLocale()
  const dot = (c: string) => <span className="inline-block h-[10px] w-[10px] rounded-[2px]" style={{ background: c }} />
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 font-mono text-[11px] text-[#a7b0bd]" style={{ paddingLeft: GUTTER }} data-mv-legend>
      <span className="flex items-center gap-1.5">{dot(ROLE_COLOUR.root)}{t.mvRoot}</span>
      <span className="flex items-center gap-1.5">{dot(ROLE_COLOUR.third)}{t.mvThird}</span>
      <span className="flex items-center gap-1.5">{dot(ROLE_COLOUR.fifth)}{t.mvFifth}</span>
      <span className="flex items-center gap-1.5">{dot(FOREIGN)}{t.mvOutside}</span>
    </div>
  )
}

export function StackRows({
  sections,
  chords,
  sectionNames,
  keyW,
  selected,
  colourMode,
  onRow,
  onNote,
  fold,
}: {
  sections: StackSection[]
  chords: AnalysedChord[]
  sectionNames: string[]
  keyW: number
  selected: number | null
  colourMode: ColourMode
  onRow: (index: number, pitches: string[]) => void
  onNote: (pitch: string) => void
  /**
   * Phase 91, block 7: on a phone the x-axis folds to one octave, C to B —
   * twelve keys of `keyW` after a `gutter` — and a note above or below
   * C3–B3 wears 8va or 8vb. Rows keep their height and their selection.
   */
  fold?: { keyW: number; gutter: number }
}) {
  const { t, locale } = useLocale()
  const solfege = solfegeOn()
  const sel = selected !== null ? chords[selected]?.symbol : null
  const g = fold ? fold.gutter : GUTTER
  const kw = fold ? fold.keyW : keyW
  const sq = fold ? Math.min(SQUARE, kw - 4) : SQUARE
  const x = (m: number) => (fold ? g + mod(m) * kw + (kw - sq) / 2 : GUTTER + (m - PIANO.lo) * keyW + (keyW - SQUARE) / 2)
  const inPiano = (m: number) => m >= PIANO.lo && m <= PIANO.hi
  const octave = (m: number) => (!fold ? null : m < FOLD.lo ? '8vb' : m > FOLD.hi ? '8va' : null)
  const rowByIndex = new Map(sections.flatMap((s) => s.rows.map((r) => [r.index, r] as const)))
  const width = fold ? g + 12 * kw : GUTTER + KEYS * keyW

  const note = (c: AnalysedChord): string => {
    if (c.relationship === 'diatonic' && c.degree === 1) return t.mvHome
    if (c.relationship === 'minor-dominant') return t.mvRaised7
    if (c.relationship === 'modal-interchange') {
      const [tonic, mode] = (c.borrowedFrom[0] ?? '').split(' ')
      return mode ? `${t.mvBorrowed} · ${keyLabel(tonic, mode, locale)}` : t.mvBorrowed
    }
    return ''
  }

  return (
    <div data-mv-stack data-fold={fold ? '' : undefined} style={{ width }}>
      {fold && (
        <div className="flex border-b border-[#1e2530] pb-1 font-mono text-[11px] text-[#a7b0bd]" style={{ paddingLeft: g }} data-fold-axis>
          {SHARP.map((n) => (
            <span key={n} className="text-center" style={{ width: kw }}>
              {noteName(n, locale)}
            </span>
          ))}
        </div>
      )}
      {linesOf(chords).map((line, li) => (
        <div key={li} className={line.first && li > 0 ? 'mt-3' : ''}>
          <div className="flex items-center border-b border-[#1e2530] py-1 font-mono text-[10px] text-[#4e5a6b]" data-mv-group={line.number}>
            {fold ? (
              <span className="text-[11px] tracking-[0.24em] text-[#a7b0bd] uppercase">{line.first ? sectionNames[line.section] : ''}</span>
            ) : (
              <>
                <span className="shrink-0 text-[11px] tracking-[0.24em] text-[#a7b0bd] uppercase" style={{ width: GUTTER }}>
                  {line.first ? sectionNames[line.section] : ''}
                </span>
                {line.number} · {line.indexes.map((i) => chordName(chords[i].symbol, locale, solfege)).join(' ')}
              </>
            )}
          </div>
          {line.indexes.map((i) => {
            const c = chords[i]
            const r = rowByIndex.get(i)
            const sw = swatchFor(colourMode, c.function, c.notes[0])
            const lit = sel !== null && c.symbol === sel
            const foreign = !!r?.atHome.foreign
            const rootChroma = r ? rootChromaOf(c) : null
            const pitches = (r?.played ?? []).map((n) => pitchOf(n.midi))
            return (
              <div
                key={i}
                role="button"
                tabIndex={0}
                data-stack-row={i}
                data-lit={lit || undefined}
                data-glow={i === selected || undefined}
                data-foreign={foreign || undefined}
                onClick={() => onRow(i, pitches)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onRow(i, pitches)
                  }
                }}
                className="relative flex cursor-pointer items-center outline-none"
                style={{ height: ROW, background: lit ? '#12261a' : undefined, boxShadow: i === selected ? 'inset 3px 0 0 #7ad898' : undefined, borderRadius: 6 }}
              >
                {fold ? (
                  <div className="flex shrink-0 flex-col justify-center pr-1 pl-1 leading-tight" style={{ width: g }}>
                    <b className="truncate text-[14px]" style={{ color: sw.hex }}>{chordName(c.symbol, locale, solfege)}</b>
                    <span className="truncate font-mono text-[10px] text-[#a7b0bd]">{c.romanNumeral}</span>
                  </div>
                ) : (
                <div className="flex shrink-0 flex-col justify-center pr-3 pl-4" style={{ width: GUTTER }}>
                  <div className="flex items-center gap-1.5 text-[13px] leading-tight">
                    <b style={{ color: sw.hex }}>{chordName(c.symbol, locale, solfege)}</b>
                    {r?.expectedChord && <span className="text-[11px] text-[#6b7488]">({chordName(r.expectedChord, locale, solfege)})</span>}
                    <span className="ml-auto text-right font-mono text-[9.5px] leading-[1.15] text-[#a7b0bd]">
                      {[c.romanNumeral, note(c)].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <div className="mt-1 h-[3px] rounded-full bg-[#1e2530]">
                    <div data-at-home={foreign ? 0.4 : 1} className="h-full rounded-full" style={{ width: foreign ? '40%' : '100%', background: foreign ? FOREIGN : '#5cbf7c' }} />
                  </div>
                </div>
                )}
                {!fold && r?.played.slice(1).map((n, k) => {
                  const a = r.played[k].midi
                  const left = x(a) + SQUARE
                  const w = x(n.midi) - left
                  if (w <= 4) return null
                  return (
                    <span key={`b${k}`} className="absolute flex items-center justify-center rounded-[3px] bg-[#1a1f26] font-mono text-[10px] text-[#6b7488]" style={{ left: left + 2, width: w - 4, height: 16 }}>
                      {w > 22 ? tones(r.gapsInTones[k]) : ''}
                    </span>
                  )
                })}
                {r?.expectedNotes
                  .filter((e) => inPiano(e.midi) && r.played.find((p) => p.voice === e.forVoice)?.marker === 'foreign')
                  .map((e, k) => (
                    <span key={`e${k}`} data-expected="foreign" className="absolute rounded-[3px]" style={{ left: x(e.midi), width: sq, height: sq, border: `1.5px dashed ${FOREIGN}` }} />
                  ))}
                {r?.played.map((n) => (
                  <span
                    key={n.midi}
                    role="button"
                    aria-label={noteName(SHARP[mod(n.midi)], locale)}
                    title={noteName(SHARP[mod(n.midi)], locale)}
                    data-note={n.midi}
                    data-marker={n.marker}
                    data-role={n.marker === 'foreign' ? 'foreign' : roleOf(n.midi, rootChroma)}
                    onClick={(e) => {
                      e.stopPropagation()
                      onNote(pitchOf(n.midi))
                    }}
                    data-octave={octave(n.midi) ?? undefined}
                    className="absolute rounded-[3px]"
                    style={{ left: x(n.midi), width: sq, height: sq, background: n.marker === 'foreign' ? FOREIGN : ROLE_COLOUR[roleOf(n.midi, rootChroma)] }}
                  >
                    {octave(n.midi) && (
                      <span aria-hidden className="absolute -top-[11px] left-1/2 -translate-x-1/2 font-mono text-[8px] leading-none text-[#a7b0bd]">
                        {octave(n.midi)}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function rootChromaOf(c: AnalysedChord): number | null {
  const r = c.root?.match(/^[A-G][b#]?/)?.[0]
  if (!r) return null
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[r[0] as 'C']
  return mod(base + (r[1] === '#' ? 1 : r[1] === 'b' ? -1 : 0))
}

/**
 * Phase 91, block 4: the chord map on a phone. Each chart line is a row of
 * four equal chips (8px apart, 44px tall): the chord's name at 17px and its
 * numeral at 11px. A section's name heads its lines; a hairline divides
 * sections. No line numbers, no hint, nothing that can scroll sideways.
 */
export function PhoneMap({
  chords,
  sectionNames,
  selected,
  colourMode,
  onSelect,
}: {
  chords: AnalysedChord[]
  sectionNames: string[]
  selected: number | null
  colourMode: ColourMode
  onSelect: (i: number) => void
}) {
  const { locale } = useLocale()
  const solfege = solfegeOn()
  const sel = selected !== null ? chords[selected]?.symbol : null
  return (
    <div data-mv-map data-phone-map>
      {linesOf(chords).map((line, li) => (
        <div key={li} className={line.first && li > 0 ? 'mt-4 border-t border-[#1e2530] pt-3' : line.first ? '' : 'mt-2'} data-mv-line={line.number}>
          {line.first && (
            <div className="mb-2 font-mono text-[11px] tracking-[0.24em] text-[#a7b0bd] uppercase" data-mv-section>
              {sectionNames[line.section]}
            </div>
          )}
          <div className="grid grid-cols-4 gap-1.5">
            {line.indexes.map((i) => {
              const c = chords[i]
              const sw = swatchFor(colourMode, c.function, c.notes[0])
              const lit = sel !== null && c.symbol === sel
              const glow = i === selected
              return (
                <button
                  key={i}
                  type="button"
                  data-chord-card={i}
                  data-lit={lit || undefined}
                  data-glow={glow || undefined}
                  onClick={() => onSelect(i)}
                  className="flex h-[44px] min-w-0 cursor-pointer items-baseline justify-center gap-1 overflow-hidden rounded-lg px-1 pt-[11px]"
                  style={{
                    border: `${glow ? 2 : 1}px solid ${lit ? sw.hex : `${sw.hex}88`}`,
                    background: lit ? sw.fill : '#0f141a',
                    color: sw.hex,
                    boxShadow: glow ? `0 0 16px ${sw.glow}` : undefined,
                  }}
                >
                  <span className="truncate text-[15px] leading-none">{chordName(c.symbol, locale, solfege)}</span>
                  <span className="shrink-0 font-mono text-[11px] leading-none opacity-80">{c.romanNumeral}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
