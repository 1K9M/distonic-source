import { swatchFor, type ColourMode } from '../lib/colour'
import { keyLabel } from '../lib/i18n/notes'
import { currentLocale } from '../lib/i18n/locale'
import { fill, relationshipName } from '../lib/i18n/chrome'
import { useChordName, useLocale } from '../lib/i18n/useLocale'
import type { AnalysedChord } from '../lib/analysis'
import type { SongKeys } from '../lib/key'
import type { AmbiguousSpan } from '../lib/ambiguity'
import type { TonalCentre } from '../lib/types'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())

/**
 * The song as cards, one row per section (song-view remodel).
 *
 * What this replaces is the key-aligned ribbon — every chord placed under its
 * root on a pitch axis. That layout answered "how far is this chord from the
 * tonic" at the cost of the question people actually arrive with, which is
 * "what happens next": the eye had to hop up and down a column of lanes to
 * read four chords in a row. Playing order, left to right, one line per
 * section. The pitch axis is still on screen — it is the piano above, where
 * one chord at a time can have it properly.
 *
 * A section's key is printed only where it differs from the song's. Repeating
 * "G Dorian" down the left of a song that never leaves G Dorian is a label
 * that is always true and therefore never read.
 */
export function ChordMap({
  chords,
  sectionNames,
  keys,
  home,
  colourMode,
  selected,
  onSelect,
  notes,
  ambiguous = [],
  readingSpans = [],
  keyOverrides,
  onEditKey,
  compact = false,
  dense = false,
}: {
  chords: AnalysedChord[]
  sectionNames: string[]
  keys: SongKeys
  home: TonalCentre
  colourMode: ColourMode
  selected: number | null
  onSelect: (index: number) => void
  /** Chords the reader has written a note on, by index. */
  notes?: Map<number, string>
  /** Spans the music itself holds in two keys; the card says so in its tooltip. */
  ambiguous?: AmbiguousSpan[]
  /** Phase 82, block 7: the stretch a reading is about, outlined like an ambiguous span is flagged. */
  readingSpans?: { startIndex: number; endIndex: number }[]
  /** Sections whose key the reader has set by hand. */
  keyOverrides?: Map<number, TonalCentre>
  /** Correct a section's key — the gutter is the only place this is asked. */
  onEditKey?: (sectionIndex: number) => void
  /** Under 900px: smaller cards, same information. */
  compact?: boolean
  /**
   * Gallery polish, block 2: cards about 30% smaller, a step down in type,
   * tighter rows, and the map held to the reading column instead of
   * stretching across a wide screen.
   */
  dense?: boolean
}) {
  const { t } = useLocale()
  const chordFor = useChordName()

  // Playing order, grouped by the section each chord sits in. Built from the
  // chords rather than from the sections so a section with nothing in it
  // never draws an empty row.
  const rows: { sectionIndex: number; items: { chord: AnalysedChord; index: number }[] }[] = []
  chords.forEach((chord, index) => {
    const at = chord.occurrence.sectionIndex
    const last = rows[rows.length - 1]
    if (last && last.sectionIndex === at) last.items.push({ chord, index })
    else rows.push({ sectionIndex: at, items: [{ chord, index }] })
  })

  const w = dense ? (compact ? 112 : 140) : compact ? 160 : 200
  const h = dense ? (compact ? 44 : 50) : compact ? 60 : 72

  return (
    <div className={`flex flex-col ${dense ? 'max-w-[760px] gap-2.5' : 'gap-4'}`} data-chord-map data-dense={dense ? '1' : undefined}>
      {rows.map((row, i) => {
        const section = keys.sections.find((s) => s.sectionIndex === row.sectionIndex)
        const centre = section?.centre
        const overridden = keyOverrides?.has(row.sectionIndex) ?? false
        const elsewhere =
          centre && (centre.tonic !== home.tonic || centre.mode !== home.mode)
        return (
          <div key={`${row.sectionIndex}-${i}`} className="flex items-start gap-3" data-map-row>
            <div
              className={`shrink-0 ${dense ? 'pt-1' : 'pt-2'} ${compact ? 'w-[64px]' : dense ? 'w-[80px]' : 'w-[90px]'}`}
              data-section-gutter
            >
              {/*
                The name is the control. A section's key is corrected about a
                fifth of the time, so the affordance cannot disappear — but a
                chip repeating the song's key down the left of every row is a
                label that is always true and therefore never read. So: the
                name opens the picker, and the key is printed only where it is
                news.
              */}
              <button
                type="button"
                onClick={() => onEditKey?.(row.sectionIndex)}
                title={t.editKeyHint}
                className={`cursor-pointer text-left font-mono ${dense ? 'text-[11px] tracking-[2px]' : 'text-[12px] tracking-[3px]'} break-words text-[#7b8593] uppercase transition-colors hover:text-[#e6e9ee]`}
              >
                {sectionNames[row.sectionIndex] ?? ''}
              </button>
              {(elsewhere || overridden) && centre && (
                <div
                  className="mt-0.5 font-mono text-[10px]"
                  style={{ color: overridden ? '#7ad898' : '#ffb020' }}
                  data-section-key
                >
                  {fill(t.sectionInKey, { key: localKey(centre) })}
                  {overridden && <span className="ml-1 text-[8.5px]">{t.setByYou}</span>}
                </div>
              )}
            </div>
            <div className={`flex min-w-0 flex-wrap ${dense ? 'gap-2.5' : 'gap-4'}`}>
              {row.items.map(({ chord, index }) => {
                const swatch = swatchFor(colourMode, chord.function, chord.root)
                const span = ambiguous.find((a) => index >= a.startIndex && index < a.endIndex)
                const on = index === selected
                const heard = readingSpans.some((r) => index >= r.startIndex && index < r.endIndex)
                return (
                  <button
                    key={index}
                    type="button"
                    data-chord-card={index}
                    data-symbol={chord.symbol}
                    data-reading-span={heard ? '1' : undefined}
                    aria-pressed={on}
                    onClick={() => onSelect(index)}
                    title={
                      // The ribbon's wording, kept verbatim: the symbol, what
                      // it is called in the key, and what it is doing there.
                      span
                        ? `${chordFor(chord.symbol)} — in two keys here: ${localKey(span.primary)} / ${localKey(span.secondary)}`
                        : `${chordFor(chord.symbol)} — ${chord.romanNumeral} — ${relationshipName(chord.relationship, t)}`
                    }
                    style={{
                      width: w,
                      height: h,
                      borderColor: swatch.hex,
                      borderWidth: on ? 2 : 1,
                      background: swatch.fill,
                      boxShadow: on ? '0 0 24px rgba(122,216,152,.25)' : undefined,
                      outline: heard ? '1px dashed #c2a4e6' : undefined,
                      outlineOffset: heard ? 3 : undefined,
                    }}
                    className={`relative flex cursor-pointer flex-col items-start justify-center rounded-md border text-left transition-shadow ${dense ? 'gap-0.5 px-2.5' : 'gap-1 px-3'}`}
                  >
                    <span
                      className={`leading-none font-semibold ${dense ? (compact ? 'text-[16px]' : 'text-[20px]') : compact ? 'text-[19px]' : 'text-[24px]'}`}
                      style={{ color: swatch.hex }}
                    >
                      {chordFor(chord.symbol)}
                    </span>
                    <span
                      className={`font-mono leading-none ${dense ? 'text-[12px]' : 'text-[13px]'}`}
                      style={{ color: swatch.hex, opacity: 0.8 }}
                    >
                      {chord.romanNumeral}
                    </span>
                    {notes?.has(index) && (
                      <span
                        data-has-note
                        title={notes.get(index)}
                        className="absolute top-1.5 right-2 font-mono text-[9px] tracking-wider text-[#a7b0bd] uppercase"
                      >
                        note
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
