import type { ReactNode } from 'react'
import { NON_KEY, swatchFor, type ColourMode } from '../../lib/colour'
import { functionName } from '../../lib/i18n/chrome'
import { useChordName, useLocale } from '../../lib/i18n/useLocale'
import type { PaletteChord } from '../../lib/palette'

/**
 * Phase 91, block 2: the key's chords on a phone — one row under the header,
 * scrolled sideways: the key's own chords, a hairline, then the song's chords
 * from outside the key (dashed, in the outside colour). 44px pills; a tap
 * plays the chord and, when the song plays it, opens it. Folded by default;
 * the key pill in the header opens it. The key's own menu (correct the key)
 * sits on a line under the pills, since the pill that used to open it now
 * opens this.
 */
export function ScaleStrip({
  palette,
  colourMode,
  activeRoot,
  onPickChord,
  outside,
  keySlot,
}: {
  palette: PaletteChord[]
  colourMode: ColourMode
  activeRoot: string | null
  onPickChord: (chord: PaletteChord) => void
  outside?: { symbol: string; numeral: string; active: boolean; onPick: () => void }[]
  keySlot?: ReactNode
}) {
  const { t } = useLocale()
  const chordFor = useChordName()
  const pill = 'flex h-[44px] shrink-0 cursor-pointer items-baseline gap-1.5 rounded-md border px-3 pt-[11px] font-mono text-[15px] transition-shadow'
  return (
    <div className="shrink-0 border-b border-[#1e2530] bg-[#0d1117]" data-scale-strip>
    <div className="flex items-center gap-1.5 overflow-x-auto px-3 py-2 [scrollbar-width:none]" data-scale-pills>
      {palette.map((c) => {
        const swatch = swatchFor(colourMode, c.function, c.notes[0])
        const here = activeRoot !== null && c.notes[0] === activeRoot
        return (
          <button
            key={c.degree}
            type="button"
            data-palette-chord={c.symbol}
            data-used={c.used ? '1' : undefined}
            onClick={() => onPickChord(c)}
            title={`${c.numeral} — ${c.notes.join(' ')} — ${functionName(c.function, t)}`}
            className={pill}
            style={{
              borderColor: c.used ? swatch.hex : '#2a3340',
              background: c.used ? swatch.fill : 'transparent',
              color: c.used ? swatch.hex : '#7b8593',
              boxShadow: here ? `0 0 0 2px ${swatch.hex}` : undefined,
            }}
          >
            <span>{chordFor(c.symbol)}</span>
            {c.used && <span className="text-[11px] opacity-80">{c.numeral}</span>}
          </button>
        )
      })}
      {outside && outside.length > 0 && (
        <>
          <span aria-hidden className="mx-1 h-7 w-px shrink-0 bg-[#2a3340]" />
          {outside.map((c) => (
            <button
              key={c.symbol}
              type="button"
              data-outside-chord={c.symbol}
              onClick={c.onPick}
              title={`${c.numeral} — ${chordFor(c.symbol)}`}
              className={pill}
              style={{ borderColor: NON_KEY.hex, borderStyle: 'dashed', background: NON_KEY.fill, color: NON_KEY.hex, boxShadow: c.active ? `0 0 0 2px ${NON_KEY.hex}` : undefined }}
            >
              <span>{chordFor(c.symbol)}</span>
              <span className="text-[11px] opacity-80">{c.numeral}</span>
            </button>
          ))}
        </>
      )}
    </div>
      {/* Outside the scrolled row, so its menu is not clipped by it. */}
      {keySlot && <div className="px-3 pb-2" data-scale-key>{keySlot}</div>}
    </div>
  )
}
