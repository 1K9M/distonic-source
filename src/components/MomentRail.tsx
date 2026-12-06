import type { Moment } from '../lib/interest'
import { useLocale } from '../lib/i18n/useLocale'
import { phrasesFor } from '../lib/compose/registry'
import { FUNCTION_COLOURS } from '../lib/colour'

/**
 * The bars worth studying, ranked.
 *
 * A song is forty chords and four that matter. Without this you scan the whole
 * thing looking for the two bars worth a second thought, which is a linear
 * search over a very sparse signal.
 *
 * When a song has nothing unusual in it the rail is genuinely empty rather than
 * padded with the least-boring chords — that padding is the failure mode the
 * scoring floor exists to prevent, and the empty state says so.
 */
export function MomentRail({
  moments,
  selectedIndex,
  onSelect,
  onClose,
}: {
  moments: Moment[]
  selectedIndex: number | null
  onSelect: (index: number) => void
  onClose: () => void
}) {
  const { t, locale } = useLocale()
  return (
    <aside
      aria-label={t.moments}
      className="flex w-56 shrink-0 flex-col border-l border-[#1e232e] bg-[#0a0c10]"
    >
      <div className="flex items-center justify-between border-b border-[#1e232e] px-3 py-2">
        <span className="font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase">
          worth a look
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closeMoments}
          className="cursor-pointer px-1 font-mono text-[11px] text-[#4c5567] hover:text-[#e6ebf5]"
        >
          ✕
        </button>
      </div>

      {moments.length === 0 ? (
        <p className="px-3 py-3 text-[11.5px] leading-relaxed text-[#4c5567]">
          Nothing unusual in this one — it stays inside the key throughout.
        </p>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {moments.map((m) => {
            const colour = FUNCTION_COLOURS[m.chord.function].hex
            const active = selectedIndex === m.index
            return (
              <button
                key={m.index}
                type="button"
                onClick={() => onSelect(m.index)}
                className={`block w-full cursor-pointer border-b border-[#12151c] px-3 py-2 text-left transition-colors hover:bg-[#12151c] ${
                  active ? 'bg-[#12151c]' : ''
                }`}
              >
                <div className="flex items-baseline gap-2">
                  <span
                    className="text-[13px] font-semibold"
                    style={{ color: colour }}
                  >
                    {m.chord.symbol}
                  </span>
                  <span className="font-mono text-[10px] text-[#4c5567]">
                    {m.chord.occurrence.sectionName}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] leading-snug text-[#8b93a6]">{phrasesFor(locale).momentReason(m.reason)}</div>
              </button>
            )
          })}
        </div>
      )}
    </aside>
  )
}
