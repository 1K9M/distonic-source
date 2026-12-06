import { useEffect, useState } from 'react'
import { learnStrings } from '../lib/i18n/learn'
import { keyLabel } from '../lib/i18n/notes'
import { overviewWords } from '../lib/i18n/overview'
import { phrasesFor } from '../lib/compose/registry'
import { useChordName, useLocale } from '../lib/i18n/useLocale'
import type { Overview as OverviewData, KeyReason } from '../lib/overview'
import { reportEvent } from '../lib/telemetry/report'
import type { LinerNotes } from '../lib/liner'

/**
 * The song at a glance (gallery polish, block 1): at most four lines, always
 * on screen between the key row and the chord map — what the key ⓘ popover
 * used to hide. Every clause is the engine's; every link goes to the /learn
 * page about exactly that idea, and a line with nothing to say is left out.
 */
export function Overview({ data, reading, hideOutside = false, aside, liner = null, moveSentence = null, mobile = false }: { data: OverviewData; reading?: { text: string; rule: 'r1' | 'r2' | 'r3'; concept: string } | null; hideOutside?: boolean; aside?: React.ReactNode; liner?: LinerNotes | null; moveSentence?: string | null; /** Phase 91, block 3: one line and "Why it works" on a phone. */ mobile?: boolean }) {
  const { locale, t } = useLocale()
  const [why, setWhy] = useState(false)
  const w = overviewWords(locale)
  const s = learnStrings(locale)
  const chordFor = useChordName()
  const section = (name: string) => (name && name !== 'Song' ? name.toLowerCase() : '')
  const reason = (r: KeyReason) =>
    r.kind === 'colour' ? w.colour(chordFor(r.symbol), r.numeral) : r.kind === 'cadence' ? w.cadence(chordFor(r.tonic)) : r.kind === 'tonic' ? w.tonic(chordFor(r.tonic)) : w.fits
  // The reading's line is on screen whenever there is one: that is "shown" (block 7's event).
  useEffect(() => {
    if (reading) reportEvent('reading_shown', reading.rule)
  }, [reading])

  const link = 'text-[#c2a4e6] underline decoration-dotted underline-offset-2 hover:text-[#d5c1ef]'
  const label = 'mr-1.5 font-mono text-[11px] tracking-[2px] text-[#7b8593] uppercase'
  const keyLine = (
    <>
      <p className="mt-1" data-overview-key>
        <span className="font-semibold text-[#e6ebf5]">{w.keyLine(keyLabel(data.key.tonic, data.key.mode, locale), reason(data.reason))}</span>
        {reading && (
          <>
            {' '}
            <span className="text-[#c2a4e6]" data-reading={reading.rule}>
              {reading.text}
            </span>{' '}
            <a href={`/learn/${reading.concept}`} className={link} aria-label={`/learn/${reading.concept}`}>
              →
            </a>
          </>
        )}
      </p>
    </>
  )
  const body = (
    <>
      {/* Song-notes pilot, §6: the concept keeps its /learn link; the stock hook gives way to what the pinned chord does here. */}
      {liner && moveSentence && data.move && (
        <p data-overview-move={data.move.concept} data-notes-move>
          <a href={`/learn/${data.move.concept}`} className={link}>
            {s.concepts[data.move.concept].title}
          </a>
          {' — '}
          {moveSentence}
        </p>
      )}
      {/* Gallery polish 2, C: a gallery song with liner notes gets them — every section that does something, in order — instead of the one-move line. */}
      {liner ? (
        <>
          {liner.song && (
            <p className="mt-2" data-liner-song>
              {liner.song}
            </p>
          )}
          {liner.sections.map((p) => (
            <p key={p.section} className="mt-2" data-liner-section={p.section}>
              <span className="mr-1.5 font-mono text-[11px] tracking-[2px] text-[#7b8593] uppercase">{[p.section, ...(p.covers ?? [])].join(' · ')}</span>
              {p.text}
              {p.concepts.map((c) => (
                <span key={c}>
                  {' '}
                  <a href={`/learn/${c}`} className={link}>
                    {s.concepts[c as keyof typeof s.concepts]?.title ?? c} →
                  </a>
                </span>
              ))}
            </p>
          ))}
          {liner.inside.length > 0 && (
            <p className="mt-2 text-[#9aa4b8]" data-liner-inside>
              {liner.inside.map((x) => x.clause.replace(/^./, (c) => c.toUpperCase()).replace(/[.。]?$/, locale === 'ja' ? '。' : '.')).join(' ')}
            </p>
          )}
        </>
      ) : data.move ? (
        <p data-overview-move={data.move.concept}>
          <a href={`/learn/${data.move.concept}`} className={link}>
            {s.concepts[data.move.concept].title}
          </a>
          {w.moveTail(s.concepts[data.move.concept].hook, chordFor(data.move.symbol), section(data.move.section))}
        </p>
      ) : data.moment ? (
        <p data-overview-move="moment">{w.moment(chordFor(data.moment.chord.symbol), phrasesFor(locale).momentReason(data.moment.reason))}</p>
      ) : null}
      {!hideOutside && data.outside.length > 0 && (
        <p data-overview-outside>
          <span className={label}>{w.outside}</span>
          {data.outside.map((o, i) => (
            <span key={o.symbol}>
              {i > 0 && ', '}
              {o.concept ? (
                <a href={`/learn/${o.concept}`} className={link} data-outside={o.symbol}>
                  {chordFor(o.symbol)} ({o.numeral})
                </a>
              ) : (
                <span data-outside={o.symbol}>
                  {chordFor(o.symbol)} ({o.numeral})
                </span>
              )}
            </span>
          ))}
        </p>
      )}
    </>
  )
  /** The owner, 2026-10-02/03: on a desk one /learn page the song fits, in place of Practise next — even when the text above links it too — or nothing. */
  const learnConcept = [...data.practise.map((p) => p.concept), data.move?.concept, ...data.outside.map((o) => o.concept)].find((c): c is NonNullable<typeof c> => !!c) ?? null
  const learnLink = (
    <>
      {learnConcept && s.concepts[learnConcept] && (
        <p className="mt-1" data-overview-learn={learnConcept}>
          <span className={label}>{t.learn}</span>
          <a href={`/learn/${learnConcept}`} className={link}>
            {s.concepts[learnConcept].title} →
          </a>
        </p>
      )}
    </>
  )
  if (mobile)
    return (
      <section aria-label={w.heading} className="mb-4 text-[15px] leading-relaxed text-[#c3cad8] [&_[data-overview-key]_.font-semibold]:text-[16px]" data-overview data-insight>
        {keyLine}
        <button type="button" onClick={() => setWhy((v) => !v)} aria-expanded={why} className="mt-0.5 flex min-h-8 cursor-pointer items-center gap-1.5 font-mono text-[14px] text-[#8be0a4]" data-why-toggle>
          {t.whyItWorks}
          <span aria-hidden>{why ? '▾' : '▸'}</span>
        </button>
        {why && (
          <div className="mt-2 text-[14px]" data-why>
            {/* The owner, 2026-10-04: the phone as the desk — no caveat, a Learn link in place of Practise next. */}
            {body}
            {learnLink}
            {aside && <div className="mt-3 [&_button]:min-h-10 [&_button]:min-w-11" data-why-thumbs>{aside}</div>}
          </div>
        )}
      </section>
    )
  return (
    <section aria-label={w.heading} className="text-[13.5px] leading-relaxed text-[#c3cad8]" data-overview>
      {/* The owner, 2026-10-02: no heading line; the thumbs share the key line, and the text runs the full width, like the piano. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">{keyLine}</div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
      {body}
      {learnLink}
    </section>
  )
}
