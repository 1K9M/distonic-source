import { flag } from '../lib/flags'
import type { ReactNode } from 'react'
import { NON_KEY, swatchFor, type ColourMode } from '../lib/colour'
import { fill, functionName } from '../lib/i18n/chrome'
import { useChordName, useLocale } from '../lib/i18n/useLocale'
import { CAPO_MAX, TRANSPOSE_MAX, TRANSPOSE_MIN } from '../lib/transpose'
import { TEMPO_MAX, TEMPO_MIN } from '../lib/loop'
import type { PaletteChord } from '../lib/palette'
import { Popover } from './Popover'

/**
 * Row 2: everything about the song you are looking at, on one line.
 *
 * This is five rows of the old layout folded into one. The rule it follows is
 * that a control earns its place on the strip if it is used *while playing* —
 * the key, the chords of the key, a play button, a tempo — and goes behind a
 * popover if it is set once and then read back off the result: transpose,
 * capo, repeat. Nothing is lost; the ⋯ button wears a dot when any of the
 * three is non-zero, so state that moved out of sight has not gone quiet.
 */

const pill =
  'flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#1e2530] bg-[#141a21] px-3 text-[13px] text-[#e6e9ee] transition-colors hover:border-[#2a3340]'

export function ContextStrip({
  keySlot,
  keyPopover,
  palette,
  colourMode,
  activeRoot,
  onPreview,
  onPlayChord,
  onPickChord,
  outside,
  outsideLabel,
  playing,
  onPlay,
  onStop,
  bpm,
  onTempo,
  transposeBy,
  onTranspose,
  capo,
  onCapo,
  repeat,
  onRepeat,
  sectionName,
  soundingKey,
  shapeKeyLabel,
  /** 900–1279px: the pills drop their numerals and the hint goes. */
  compactPills = false,
}: {
  /** The key pill with its override menu — `KeyOverride` in its compact form. */
  keySlot: ReactNode
  keyPopover?: ReactNode
  palette: PaletteChord[]
  colourMode: ColourMode
  activeRoot: string | null
  onPreview: (chord: PaletteChord | null) => void
  onPlayChord: (notes: string[]) => void
  /** Select this chord in the stage, when the song actually plays it. */
  onPickChord: (chord: PaletteChord) => void
  /**
   * The song's chords from outside the key (gallery polish 2, A): beside the
   * key's own chords, divided from them, in the "outside" colour, and
   * click-to-play like them. Under 640px they take a line of their own.
   */
  outside?: { symbol: string; numeral: string; active: boolean; onPick: () => void }[]
  outsideLabel?: string
  playing: boolean
  onPlay: () => void
  onStop: () => void
  bpm: number
  onTempo: (bpm: number) => void
  transposeBy: number
  onTranspose: (k: number) => void
  capo: number
  onCapo: (n: number) => void
  repeat: boolean
  onRepeat: (v: boolean) => void
  sectionName: string
  /** What the song sounds in after a transposition, and what shapes a capo names. */
  soundingKey: string
  shapeKeyLabel: string | null
  compactPills?: boolean
}) {
  const { t } = useLocale()
  const chordFor = useChordName()
  const touched = transposeBy !== 0 || capo !== 0

  return (
    <div
      className="flex min-h-[60px] shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#1e2530] bg-[#0d1117] px-4 py-2"
      data-context-strip
    >
      <div className="flex items-center gap-1">
        {keySlot}
        {/* Gallery polish: with the overview block on screen the ⓘ popover has nothing left to hide. */}
        {keyPopover && <Popover
          onHover
          ariaLabel={t.aboutThisKey}
          width={460}
          label={<span aria-hidden>{'ⓘ'}</span>}
          buttonClassName="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[15px] text-[#7b8593] transition-colors hover:text-[#e6e9ee]"
          data-key-info=""
        >
          {keyPopover}
        </Popover>}
      </div>

      {/* The chords the key offers, and which of them this song plays. */}
      <div className="flex flex-wrap items-center gap-1" data-mode-pills>
        {palette.map((c) => {
          const swatch = swatchFor(colourMode, c.function, c.notes[0])
          const here = activeRoot !== null && c.notes[0] === activeRoot
          return (
            <button
              key={c.degree}
              type="button"
              data-palette-chord={c.symbol}
              data-degree={c.degree}
              data-used={c.used ? '1' : undefined}
              onMouseEnter={() => {
                onPreview(c)
                // Phase 82 (ui.toolbar): a chord sounds on click only, everywhere it is drawn.
                if (!flag('ui.toolbar')) onPlayChord(c.notes)
              }}
              onMouseLeave={() => onPreview(null)}
              onFocus={() => onPreview(c)}
              onBlur={() => onPreview(null)}
              onClick={() => onPickChord(c)}
              title={`${c.numeral} — ${c.notes.join(' ')} — ${functionName(c.function, t)}${
                c.used ? t.usedHere : t.notUsedHere
              }`}
              className="flex min-h-[34px] cursor-pointer items-baseline gap-1.5 rounded-md border px-2 font-mono text-[12.5px] transition-shadow"
              style={{
                borderColor: c.used ? swatch.hex : '#2a3340',
                background: c.used ? swatch.fill : 'transparent',
                color: c.used ? swatch.hex : '#7b8593',
                boxShadow: here ? `0 0 0 2px ${swatch.hex}` : undefined,
              }}
            >
              <span>{chordFor(c.symbol)}</span>
              {c.used && !compactPills && (
                <span className="text-[10px] opacity-80">{c.numeral}</span>
              )}
            </button>
          )
        })}
      </div>

      {outside && outside.length > 0 && (
        <div className="flex basis-full flex-wrap items-center gap-1 sm:basis-auto sm:border-l sm:border-[#2a3340] sm:pl-3" data-outside-pills>
          {outsideLabel && <span className="mr-1 font-mono text-[10px] tracking-[2px] text-[#7b8593] uppercase">{outsideLabel}</span>}
          {outside.map((c) => (
            <button
              key={c.symbol}
              type="button"
              data-outside-chord={c.symbol}
              onClick={c.onPick}
              title={`${c.numeral} — ${chordFor(c.symbol)}`}
              className="flex min-h-[34px] cursor-pointer items-baseline gap-1.5 rounded-md border px-2 font-mono text-[12.5px] transition-shadow"
              style={{ borderColor: NON_KEY.hex, background: NON_KEY.fill, color: NON_KEY.hex, boxShadow: c.active ? `0 0 0 2px ${NON_KEY.hex}` : undefined }}
            >
              <span>{chordFor(c.symbol)}</span>
              <span className="text-[10px] opacity-80">{c.numeral}</span>
            </button>
          ))}
        </div>
      )}

      {!compactPills && !flag('ui.toolbar') && (
        <span className="font-mono text-[12px] text-[#4e5a6b]" data-strip-hint>
          {t.hoverToHear}
        </span>
      )}

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={playing ? onStop : onPlay}
          aria-pressed={playing}
          title={fill(t.loopPlay, { section: sectionName.toLowerCase() })}
          className={`flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold transition-colors ${
            playing
              ? 'bg-[#141a21] text-[#e6e9ee]'
              : 'bg-[#7ad898] text-[#0b0e12] hover:bg-[#8be0a4]'
          }`}
          data-play
        >
          <span aria-hidden>{playing ? '■' : '▶'}</span>
          {playing ? t.loopStop : t.play}
        </button>

        <Popover
          align="right"
          panelLabel={t.tempoLabel}
          width={220}
          buttonClassName={pill}
          label={
            <>
              {fill(t.bpmPill, { bpm: String(bpm) })}
              <span aria-hidden className="text-[10px] text-[#7b8593]">
                ▾
              </span>
            </>
          }
          data-tempo-pill=""
        >
          <label className="flex items-center gap-2 text-[12px] text-[#7b8593]">
            {t.loopTempo}
            <input
              type="number"
              min={TEMPO_MIN}
              max={TEMPO_MAX}
              value={bpm}
              onChange={(e) => onTempo(Number(e.target.value))}
              aria-label={t.loopTempo}
              className="w-20 rounded border border-[#1e2530] bg-[#0b0e12] px-2 py-1 text-[13px] text-[#e6e9ee] outline-none focus:border-[#7ad898]"
            />
          </label>
        </Popover>

        <Popover
          align="right"
          ariaLabel={t.moreControlsFull}
          width={280}
          buttonClassName="relative flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-md text-[16px] text-[#a7b0bd] transition-colors hover:bg-[#141a21] hover:text-[#e6e9ee]"
          label={
            <>
              <span aria-hidden>⋯</span>
              {/* State that left the strip must not leave silently. */}
              {touched && (
                <span
                  aria-hidden
                  data-more-dot
                  className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#7ad898]"
                />
              )}
            </>
          }
          data-more-controls=""
        >
          <TransposeControls transposeBy={transposeBy} onTranspose={onTranspose} capo={capo} onCapo={onCapo} repeat={repeat} onRepeat={onRepeat} soundingKey={soundingKey} shapeKeyLabel={shapeKeyLabel} />
        </Popover>
      </div>
    </div>
  )
}

function Step({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[#1e2530] text-[14px] text-[#e6e9ee] transition-colors hover:border-[#2a3340]"
    >
      {children}
    </button>
  )
}

/**
 * Transpose, capo and repeat: the context strip's ⋯ panel, and (phase 91)
 * the phone play bar's, which leaves repeat to its own loop button.
 */
export function TransposeControls({
  transposeBy,
  onTranspose,
  capo,
  onCapo,
  repeat,
  onRepeat,
  soundingKey,
  shapeKeyLabel,
  withRepeat = true,
}: {
  transposeBy: number
  onTranspose: (k: number) => void
  capo: number
  onCapo: (n: number) => void
  repeat: boolean
  onRepeat: (v: boolean) => void
  soundingKey: string
  shapeKeyLabel: string | null
  withRepeat?: boolean
}) {
  const { t } = useLocale()
  return (
    <div className="flex flex-col gap-3" data-transpose>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] text-[#7b8593]">{t.transpose}</span>
        <span className="flex items-center gap-1">
          <Step
            label={t.transposeDown}
            onClick={() => onTranspose(Math.max(TRANSPOSE_MIN, transposeBy - 1))}
          >
            −
          </Step>
          <button
            type="button"
            onClick={() => onTranspose(0)}
            title={t.transposeReset}
            aria-label={`${t.transpose} ${transposeBy > 0 ? '+' : ''}${transposeBy}`}
            data-transpose-value={transposeBy}
            className={`min-w-[2.5rem] cursor-pointer rounded px-2 py-1 text-center font-mono text-[13px] ${
              transposeBy === 0 ? 'text-[#7b8593]' : 'text-[#7ad898]'
            }`}
          >
            {transposeBy > 0 ? `+${transposeBy}` : transposeBy}
          </button>
          <Step
            label={t.transposeUp}
            onClick={() => onTranspose(Math.min(TRANSPOSE_MAX, transposeBy + 1))}
          >
            +
          </Step>
        </span>
      </div>
      <label className="flex items-center justify-between gap-2 text-[12px] text-[#7b8593]">
        {t.capo}
        <select
          value={capo}
          onChange={(e) => onCapo(Number(e.target.value))}
          aria-label={t.capo}
          className="rounded border border-[#1e2530] bg-[#0b0e12] px-2 py-1 text-[13px] text-[#e6e9ee] outline-none focus:border-[#7ad898]"
        >
          {Array.from({ length: CAPO_MAX + 1 }, (_, n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {withRepeat && (
      <label className="flex items-center justify-between gap-2 text-[12px] text-[#a7b0bd]">
        {t.loopRepeat}
        <input
          type="checkbox"
          checked={repeat}
          onChange={(e) => onRepeat(e.target.checked)}
          className="accent-[#7ad898]"
        />
      </label>
      )}
      {(transposeBy !== 0 || shapeKeyLabel) && (
        <p className="text-[12px] text-[#7b8593]" data-transpose-summary>
          {fill(t.soundsIn, { key: soundingKey })}
          {shapeKeyLabel ? ` · ${fill(t.shapesIn, { key: shapeKeyLabel })}` : ''}
        </p>
      )}
    </div>
  )
}
