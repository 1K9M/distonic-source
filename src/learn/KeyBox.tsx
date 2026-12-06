/**
 * The key box (phase 77, template §3): the key's seven natural chords as
 * small chips, the ones the page uses lit; any example chord the key does
 * not have sits beyond a thin divider in the borrowed style with its
 * one-line note. The relative-minor page labels vi as i of the relative;
 * the key-lift page shows two rows and the chords both keys share.
 */

import { fill, learnStrings } from '../lib/i18n/learn'
import { useLocale } from '../lib/i18n/useLocale'
import { noteName } from '../lib/i18n/notes'
import { FUNCTION_COLOURS } from '../lib/colour'
import type { Concept } from '../lib/learn/concepts'
import type { PageData } from '../lib/learn/page'
import { pretty } from '../lib/learn/pretty'
import type { KeyChord } from '../lib/learn/theory'
import { ChordChip } from './ChordCard'

function Row({ triads, used, note }: { triads: KeyChord[]; used: Set<string>; note?: (c: KeyChord) => string | null }) {
  return (
    <div className="flex flex-wrap items-end gap-1.5" data-key-row>
      {triads.map((c) => (
        <div key={c.symbol} className="flex flex-col items-center">
          <ChordChip symbol={c.symbol} numeral={c.numeral} quality={c.quality} notes={c.notes} lit={used.has(c.numeral)} small data-chip-key={c.symbol} />
          {note?.(c) && <span className="mt-0.5 text-[10px] text-[#6b7488]">{note(c)}</span>}
        </div>
      ))}
    </div>
  )
}

export function KeyBox({ concept, data }: { concept: Concept; data: PageData }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const text = s.concepts[concept.id]
  const keyName = noteName(data.key, locale)
  const rel = data.relative ? noteName(data.relative, locale) : ''
  const label = concept.keyBox === 'relative' ? fill(s.keyBoxRelative, { key: keyName, rel }) : fill(concept.minorKey ? s.keyBoxMinor : s.keyBox, { key: keyName })
  const target = data.lifted ? null : data.B.find((c) => c && !c.outside && c.numeral === 'V')
  return (
    <div className="rounded-lg border border-[#1e232e] bg-[#0d0f14] p-3" data-key-box={concept.keyBox}>
      <p className="mb-2 text-[12px] text-[#8b93a6]">{label}</p>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <Row triads={data.triads} used={data.used} note={concept.keyBox === 'relative' && text.keyBoxNote ? (c) => (c.numeral === 'vi' ? fill(text.keyBoxNote!, { rel }) : null) : undefined} />
        {data.outside.length > 0 && (
          <div className="flex flex-wrap items-start gap-3 border-l border-[#2b3243] pl-4" data-outside>
            {data.outside.map((c) => (
              <ChordChip key={c.symbol} symbol={c.symbol} numeral={c.numeral} quality={c.quality} notes={c.notes} lit outside small />
            ))}
            <p className="max-w-[36ch] text-[11.5px] leading-snug text-[#8b93a6]">
              <span className="mr-1 text-[10px] tracking-[.14em] uppercase" style={{ color: FUNCTION_COLOURS.modal.hex }}>{s.outsideTitle}</span>
              {text.outsideNote &&
                fill(text.outsideNote, {
                  chord: pretty(data.outside[0].symbol),
                  key: keyName,
                  outside: pretty(noteName(data.outside[0].notes[1], locale)),
                  target: target ? pretty(target.symbol) : '',
                })}
            </p>
          </div>
        )}
      </div>
      {data.lifted && (
        <div className="mt-3" data-lifted-row>
          <p className="mb-2 text-[12px] text-[#8b93a6]">{fill(s.keyBox, { key: noteName(data.lifted.key, locale) })}</p>
          <Row triads={data.lifted.triads} used={data.used} />
          <p className="mt-2 text-[11.5px] text-[#8b93a6]">{fill(s.keyBoxLift, { shared: data.lifted.shared.map(pretty).join(', ') })}</p>
        </div>
      )}
    </div>
  )
}
