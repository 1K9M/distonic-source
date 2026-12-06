/**
 * The sheet, as pasted — with the analysis taken off it.
 *
 * Some people read a chord sheet the way they always have: chords over words,
 * section by section. The map is the point of this app, and it is also the
 * one thing a sheet-reader did not ask for. So this is the other way to look
 * at a song: the same text, in the same order, in monospace so the chords
 * still sit over the syllables they were typed over, with two things done to
 * it and nothing else — every chord is coloured by what it does in the key,
 * and every chord is named the way the chosen language names it. Both come
 * from the analysis; neither shows it.
 *
 * A chord is a button. Clicking it selects it, and the detail panel says what
 * it is — so the analysis is one click away, not on the page.
 */

import { useMemo } from 'react'
import type { AnalysedChord } from '../lib/analysis'
import { type ColourMode, swatchFor } from '../lib/colour'
import { chordName } from '../lib/i18n/notes'
import { useLocale } from '../lib/i18n/useLocale'
import type { Song } from '../lib/types'

export interface SheetViewProps {
  song: Song
  chords: AnalysedChord[]
  selected: number | null
  onSelect: (index: number) => void
  colourMode: ColourMode
  solfegeChords: boolean
  /** 1 at a desk, more on a stand. */
  scale?: number
}

/** A chord placed on the chord row, at a column the lyric row lines up with. */
interface Placed {
  index: number
  column: number
  label: string
}

export function SheetView({ song, chords, selected, onSelect, colourMode, solfegeChords, scale = 1 }: SheetViewProps) {
  const { locale } = useLocale()

  // Where each parsed chord landed in the analysis, by its place in the song.
  const byPlace = useMemo(() => {
    const m = new Map<string, number>()
    chords.forEach((c, i) => m.set(`${c.occurrence.sectionIndex}:${c.occurrence.lineIndex}:${c.occurrence.chordIndex}`, i))
    return m
  }, [chords])

  const fontSize = 13.5 * scale

  return (
    <div
      className="sheet-view flex min-h-0 flex-1 flex-col overflow-auto px-4 py-4 sm:px-8"
      role="document"
      aria-label="sheet"
      style={{ fontSize }}
    >
      {song.title && (
        <h2 className="mb-4 font-semibold text-[#e6ebf5]" style={{ fontSize: fontSize * 1.35 }}>
          {song.title}
        </h2>
      )}
      {song.sections.map((section, si) => (
        <section key={si} className="mb-5 last:mb-0">
          <h3
            className="mb-1.5 font-mono tracking-[0.16em] text-[#6b7488] uppercase"
            style={{ fontSize: fontSize * 0.72 }}
          >
            {section.name}
          </h3>
          <div className="font-mono leading-[1.45] whitespace-pre text-[#c3cad8]">
            {section.lines.map((line, li) => {
              /*
                Chords go at the column they were typed at — unless the name in
                this language is longer than the one on the sheet and would
                run into the next chord, in which case it is nudged right by
                as little as it takes. The lyric never moves.
              */
              const placed: Placed[] = []
              let cursor = 0
              for (const [ci, c] of line.chords.entries()) {
                const index = byPlace.get(`${si}:${li}:${ci}`)
                if (index === undefined) continue
                const label = chordName(c.symbol, locale, solfegeChords)
                const column = Math.max(c.charIndex, cursor)
                placed.push({ index, column, label })
                cursor = column + label.length + 1
              }
              return (
                <div key={li} className="mb-1">
                  {placed.length > 0 && (
                    <div className="flex" aria-label="chords">
                      {placed.map((p, k) => {
                        const gap = p.column - (k === 0 ? 0 : placed[k - 1].column + placed[k - 1].label.length)
                        const chord = chords[p.index]
                        const swatch = swatchFor(colourMode, chord.function, chord.root)
                        const isSelected = selected === p.index
                        return (
                          <span key={k} className="flex">
                            {gap > 0 && <span aria-hidden>{' '.repeat(gap)}</span>}
                            <button
                              type="button"
                              onClick={() => onSelect(p.index)}
                              data-sheet-chord={p.index}
                              title={chord.romanNumeral}
                              className="cursor-pointer rounded-sm px-0.5 -mx-0.5 font-semibold transition-colors"
                              style={{
                                color: swatch.hex,
                                background: isSelected ? swatch.fill : 'transparent',
                                boxShadow: isSelected ? `0 0 0 1px ${swatch.hex}` : undefined,
                              }}
                            >
                              {p.label}
                            </button>
                          </span>
                        )
                      })}
                    </div>
                  )}
                  {line.lyric.trim() !== '' && <div>{line.lyric}</div>}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
