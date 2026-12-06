import { useMemo, useState } from 'react'
import { useLocale } from '../lib/i18n/useLocale'
import { corpusInfo, findMoves, type Match } from '../lib/moves'
import { spokenNumeral } from '../lib/numerals'

/**
 * Where else this move happens.
 *
 * The corpus is harmonic analyses and nothing else: Roman numerals, a title,
 * and a citation. No lyrics, no chord sheets — both source corpora are
 * annotation-only and both licences require the attribution shown at the foot
 * of this panel.
 */

const LENGTHS = [2, 3, 4, 5]
/** Chords shown either side of the match. Enough for a phrase, not a song. */
const VIEW = 6

export function MoveFinder({
  context,
  labels,
  songTitle,
  start,
  onClose,
}: {
  /** The current song as canonical numerals; nulls where nothing placed. */
  context: (string | null)[]
  /** The same positions as written on screen, for the user's own row. */
  labels: string[]
  songTitle: string
  /** Where the query window begins. */
  start: number
  onClose: () => void
}) {
  const { t } = useLocale()
  const [length, setLength] = useState(3)
  const [picked, setPicked] = useState<number>(0)

  const matches = useMemo(
    () => findMoves({ context, start, length }, 40),
    [context, start, length],
  )
  const query = context.slice(start, start + length)
  const selected: Match | undefined = matches[picked]
  const info = corpusInfo()

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={t.whereElse}
        className="flex h-[70vh] max-h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded border border-[#2b3243] bg-[#0d0f14]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#1e232e] px-4 py-3">
          <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase">
            where else this happens
          </div>
          <div className="flex items-center gap-1.5">
            {query.map((n, i) => (
              <span
                key={i}
                className="rounded border border-[#3ddc97]/60 bg-[#3ddc97]/[0.08] px-1.5 py-0.5 font-mono text-[12px] text-[#3ddc97]"
              >
                {n ?? '?'}
              </span>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center rounded border border-[#1e232e] p-0.5">
              {LENGTHS.map((l) => (
                <button
                  key={l}
                  type="button"
                  disabled={start + l > context.length}
                  onClick={() => {
                    setLength(l)
                    setPicked(0)
                  }}
                  className={`cursor-pointer rounded px-2 py-0.5 font-mono text-[10px] transition-colors disabled:cursor-not-allowed disabled:opacity-25 ${
                    length === l ? 'bg-[#1e232e] text-[#e6ebf5]' : 'text-[#4c5567] hover:text-[#9aa4b8]'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="cursor-pointer font-mono text-[12px] text-[#4c5567] hover:text-[#e6ebf5]"
            >
              ✕
            </button>
          </div>
        </header>

        {query.some((n) => n === null) ? (
          <p className="p-6 text-[13px] text-[#6b7488]">
            One of these chords has no function in the detected key, so there is
            nothing to match on. Try a shorter window, or correct the section's
            key first.
          </p>
        ) : matches.length === 0 ? (
          <p className="p-6 text-[13px] leading-relaxed text-[#6b7488]">
            Nothing in {info.songs} analysed songs plays{' '}
            <span className="text-[#e6ebf5]">{query.map((n) => spokenNumeral(n!)).join(' to ')}</span>.
            That is a real answer, not a gap — a move this corpus has never seen
            is worth knowing about.
          </p>
        ) : (
          <div className="flex min-h-0 flex-1">
            <div className="min-h-0 w-64 shrink-0 overflow-y-auto border-r border-[#1e232e]">
              {matches.map((m, i) => (
                <button
                  key={`${m.song.title}-${m.at}`}
                  type="button"
                  onClick={() => setPicked(i)}
                  className={`block w-full cursor-pointer border-b border-[#12151c] px-3 py-2 text-left transition-colors hover:bg-[#12151c] ${
                    i === picked ? 'bg-[#12151c]' : ''
                  }`}
                >
                  <div className="truncate text-[12.5px] text-[#e6ebf5]">{m.song.title}</div>
                  <div className="mt-0.5 font-mono text-[9.5px] text-[#4c5567]">
                    {m.score} chords agree
                    {m.occurrences > 1 && ` · plays it ${m.occurrences}×`}
                  </div>
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {selected && (
                <Comparison
                  songTitle={songTitle}
                  labels={labels}
                  context={context}
                  start={start}
                  length={length}
                  match={selected}
                />
              )}
            </div>
          </div>
        )}

        <footer className="shrink-0 border-t border-[#1e232e] px-4 py-2 font-mono text-[9.5px] leading-relaxed text-[#3d4552]">
          {info.songs} songs, harmonic analyses only — no lyrics, no chord sheets.{' '}
          {info.sources.join(' · ')}
        </footer>
      </div>
    </div>
  )
}

/**
 * Two songs, one above the other, lined up on the chords they share.
 *
 * The shared run is highlighted across both rows; everything either side is
 * context, and the point of the view is what each song does *differently* on
 * the way in and the way out.
 */
function Comparison({
  songTitle,
  labels,
  context,
  start,
  length,
  match,
}: {
  songTitle: string
  labels: string[]
  context: (string | null)[]
  start: number
  length: number
  match: Match
}) {
  const { t } = useLocale()
  // Both rows are windowed to the same span around the core rather than
  // rendered whole. Padding one row out to the other's position in its own song
  // put thirteen empty boxes in front of the user's first chord and pushed the
  // thing being compared off the side of the panel.
  const back = match.at - match.runStart
  const fwd = match.runEnd - (match.at + length)
  const lead = Math.min(VIEW, start, match.at)
  const tail = Math.min(
    VIEW,
    context.length - (start + length),
    match.song.numerals.length - (match.at + length),
  )

  const mine = context
    .slice(start - lead, start + length + tail)
    .map((n, i) => labels[start - lead + i] ?? n)
  const theirs = match.song.numerals.slice(match.at - lead, match.at + length + tail)
  const coreAt = lead

  return (
    <div className="flex flex-col gap-4">
      <Row
        title={songTitle}
        subtitle={t.yourSong}
        cells={mine}
        coreStart={coreAt}
        coreEnd={coreAt + length}
        runStart={coreAt - back}
        runEnd={coreAt + length + fwd}
        accent="#3ddc97"
      />
      <Row
        title={match.song.title}
        subtitle={match.song.source}
        cells={theirs}
        coreStart={coreAt}
        coreEnd={coreAt + length}
        runStart={coreAt - back}
        runEnd={coreAt + length + fwd}
        accent="#7aa2ff"
      />
      <p className="text-[12.5px] leading-relaxed text-[#8b93a6]">
        {match.score === length
          ? 'The two songs share exactly this move and part company either side of it.'
          : `The agreement runs ${match.score} chords — ${match.score - length} beyond the move itself.`}
      </p>
    </div>
  )
}

function Row({
  title,
  subtitle,
  cells,
  coreStart,
  coreEnd,
  runStart,
  runEnd,
  accent,
}: {
  title: string
  subtitle: string
  cells: (string | null)[]
  coreStart: number
  coreEnd: number
  runStart: number
  runEnd: number
  accent: string
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-2">
        <span className="truncate text-[13px] font-medium text-[#e6ebf5]">{title}</span>
        <span className="truncate font-mono text-[9.5px] tracking-wider text-[#4c5567] uppercase">
          {subtitle}
        </span>
      </div>
      <div className="flex gap-1 overflow-x-auto pb-1">
        {cells.map((n, i) => {
          const core = i >= coreStart && i < coreEnd
          const run = i >= runStart && i < runEnd
          return (
            <span
              key={i}
              className="shrink-0 rounded border px-1.5 py-1 text-center font-mono text-[11.5px]"
              style={{
                minWidth: 46,
                borderColor: core ? accent : run ? `${accent}55` : '#1e232e',
                background: core ? `${accent}18` : 'transparent',
                color: n === null ? 'transparent' : core ? accent : run ? '#c3cad8' : '#6b7488',
              }}
            >
              {n ?? '·'}
            </span>
          )
        })}
      </div>
    </div>
  )
}
