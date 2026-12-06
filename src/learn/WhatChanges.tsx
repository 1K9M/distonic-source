/**
 * "What changes" (phase 77, template §6): only the chord(s) that differ
 * between A and B, notes side by side, and how each version's chord moves
 * into the next — each moving note with direction and size in frets,
 * "stays" for a common tone. The key-lift page shows every chord of the
 * second half a step up, plus the join.
 */

import { useLocale } from '../lib/i18n/useLocale'
import { fill, learnStrings } from '../lib/i18n/learn'
import { noteName } from '../lib/i18n/notes'
import { FUNCTION_COLOURS } from '../lib/colour'
import type { Concept } from '../lib/learn/concepts'
import { rootShift, type PageData, type Pair } from '../lib/learn/page'
import { pretty } from '../lib/learn/pretty'
import { moveLabel } from '../lib/learn/moves'

function Moves({ pair }: { pair: Pair }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const n = (x: string) => pretty(noteName(x, locale))
  const same = pair.from.symbol === pair.to.symbol
  if (same) return <span className="text-[#6b7488]">{s.changesNothing}</span>
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      {pair.leading.moves.map((m) => (
        <span key={m.from + m.to} className="whitespace-nowrap font-mono" style={{ color: m.frets === 0 ? '#6b7488' : FUNCTION_COLOURS.modal.hex }}>
          {m.frets === 0 ? `${n(m.from)} ${s.stays}` : `${n(m.from)} → ${n(m.to)} ${moveLabel(m.frets, s)}`}
        </span>
      ))}
      {pair.leading.added.map((a) => (
        <span key={'+' + a} className="whitespace-nowrap font-mono text-[#3ddc97]">
          {fill(s.changesAdded, { note: n(a) })}
        </span>
      ))}
    </span>
  )
}

export function WhatChanges({ concept, data }: { concept: Concept; data: PageData }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const n = (x: string) => pretty(noteName(x, locale))
  const cell = 'px-3 py-2 align-top text-[12.5px]'
  const head = 'px-3 py-1.5 text-left text-[10px] font-normal tracking-[.16em] text-[#6b7488] uppercase'

  if (concept.liftBy && data.lifted) {
    const bar = data.B.indexOf(null)
    const first = data.B.slice(0, bar).filter((c) => c !== null)
    const second = data.B.slice(bar + 1).filter((c) => c !== null)
    const join = data.boards.B[0]
    return (
      <div className="overflow-x-auto rounded-lg border border-[#1e232e]" data-changes>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#1e232e]">
              <th className={head}>{s.liftNumeral}</th>
              <th className={head}>{fill(s.liftFirst, { key: noteName(data.key, locale) })}</th>
              <th className={head}>{fill(s.liftSecond, { key: noteName(data.lifted.key, locale) })}</th>
              <th className={head}>{s.liftMove}</th>
            </tr>
          </thead>
          <tbody>
            {first.map((c, i) => (
              <tr key={i} className="border-b border-[#12151c]">
                <td className={`${cell} font-mono text-[#8b93a6]`}>{c.numeral}</td>
                <td className={`${cell} font-mono text-[#e6ebf5]`}>{pretty(c.symbol)}</td>
                <td className={`${cell} font-mono text-[#e6ebf5]`}>{pretty(second[i].symbol)}</td>
                <td className={`${cell} font-mono`} style={{ color: FUNCTION_COLOURS.modal.hex }}>{moveLabel(rootShift(c, second[i]), s)}</td>
              </tr>
            ))}
            {join && (
              <tr>
                <td className={`${cell} text-[#8b93a6]`}>{s.liftJoin}</td>
                <td className={`${cell} font-mono text-[#e6ebf5]`}>{pretty(join.from.symbol)} <span className="text-[#6b7488]">{join.from.notes.map(n).join(' ')}</span></td>
                <td className={`${cell} font-mono text-[#e6ebf5]`}>{pretty(join.to.symbol)} <span className="text-[#6b7488]">{join.to.notes.map(n).join(' ')}</span></td>
                <td className={cell}><Moves pair={join} /></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className="space-y-3" data-changes>
      {data.changes.map((row) => (
        <div key={row.index} className="overflow-x-auto rounded-lg border border-[#1e232e]">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#1e232e]">
                <th className={head}></th>
                <th className={head}>{s.quizA}</th>
                <th className={head}>{s.quizB}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#12151c]">
                <td className={`${cell} text-[#8b93a6]`}>{s.changesChord}</td>
                <td className={`${cell} font-mono text-[#e6ebf5]`}>{pretty(row.a.symbol)} <span className="text-[#6b7488]">({row.a.numeral})</span></td>
                <td className={`${cell} font-mono`} style={{ color: row.b.outside ? FUNCTION_COLOURS.modal.hex : '#e6ebf5' }}>{pretty(row.b.symbol)} <span className="text-[#6b7488]">({row.b.numeral})</span></td>
              </tr>
              <tr className="border-b border-[#12151c]">
                <td className={`${cell} text-[#8b93a6]`}>{s.changesNotes}</td>
                <td className={`${cell} font-mono text-[#c3cad8]`}>{row.a.notes.map(n).join(' ')}</td>
                <td className={`${cell} font-mono text-[#c3cad8]`}>{row.b.notes.map(n).join(' ')}</td>
              </tr>
              {row.change && (
                <tr className="border-b border-[#12151c]">
                  <td className={`${cell} text-[#8b93a6]`}>{s.changesMove}</td>
                  <td className={cell} colSpan={2}><Moves pair={row.change} /></td>
                </tr>
              )}
              {row.intoA && row.intoB && (
                <tr>
                  <td className={`${cell} text-[#8b93a6]`}>{fill(s.changesInto, { chord: pretty(row.intoB.to.symbol) })}</td>
                  <td className={cell}><Moves pair={row.intoA} /></td>
                  <td className={cell}><Moves pair={row.intoB} /></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
