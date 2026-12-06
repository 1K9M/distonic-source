import { learnStrings } from '../lib/i18n/learn'
import { fill } from '../lib/i18n/chrome'
import { useChordName, useLocale } from '../lib/i18n/useLocale'
import type { ConceptId } from '../lib/learn/concepts'
import { useEffect } from 'react'
import { reportEvent } from '../lib/telemetry/report'

/**
 * What this song is, in a box you have to ask for (song-view remodel).
 *
 * Both halves of this used to be full-width bands above the song: a paragraph
 * naming the key and the shape, and a strip naming the one interesting thing
 * the engine found. Each is read once, at the start, and then costs a row of
 * the window for the rest of the session. Behind the ⓘ they cost nothing and
 * are still one gesture away.
 */
export function KeyPopover({
  keyName,
  brief,
  trick,
  onHearTrick,
  reading,
}: {
  keyName: string
  /** The song in a paragraph — `lib/summary.summarise`. */
  brief: React.ReactNode
  trick: ConceptId | null
  /** Sound the trick's chord against the tonic; absent when there is no trick. */
  onHearTrick?: { chord: string; tonic: string; play: () => void } | null
  /** Phase 82, block 7: another way to hear this song, one line, when a rule found one. */
  reading?: { text: string; rule: 'r1' | 'r2' | 'r3'; concept: string } | null
}) {
  const { locale, t } = useLocale()
  const s = learnStrings(locale)
  const chordFor = useChordName()
  return (
    <div className="flex flex-col gap-3" data-key-popover>
      <div>
        <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#7b8593] uppercase">
          {t.captionThisSong} · {keyName}
        </div>
        <p data-prose={locale} className="mt-1.5 text-[12.5px] leading-relaxed text-[#a7b0bd]">
          {brief}
        </p>
        {reading && <ReadingLine {...reading} />}
      </div>
      {trick && (
        <div className="border-t border-[#1e2530] pt-3">
          <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#7b8593] uppercase">
            {t.captionTheTrick}
          </div>
          <div className="mt-1.5">
            <a
              href={`/learn/${trick}`}
              data-trick={trick}
              className="text-[13px] font-medium text-[#c2a4e6] underline decoration-dotted hover:text-[#d5c1ef]"
            >
              {s.concepts[trick].title}
            </a>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#a7b0bd]">
              {s.concepts[trick].hook}
            </p>
          </div>
        </div>
      )}
      {onHearTrick && (
        <button
          type="button"
          onClick={onHearTrick.play}
          className="cursor-pointer self-start text-[12.5px] text-[#8be0a4] underline decoration-dotted underline-offset-2 hover:text-[#7ad898]"
        >
          <span aria-hidden>▶</span>{' '}
          {fill(t.hearAgainst, {
            chord: chordFor(onHearTrick.chord),
            tonic: chordFor(onHearTrick.tonic),
          })}
        </button>
      )}
    </div>
  )
}

/** The reading's one line, under the key; the event fires when it is actually on screen (the popover mounts it on open). */
function ReadingLine({ text, rule, concept }: { text: string; rule: 'r1' | 'r2' | 'r3'; concept: string }) {
  useEffect(() => reportEvent('reading_shown', rule), [rule, text])
  return (
    <p className="mt-2 text-[12.5px] leading-relaxed text-[#c2a4e6]" data-reading={rule}>
      {text}{' '}
      <a href={`/learn/${concept}`} className="underline decoration-dotted hover:text-[#d5c1ef]" aria-label={`/learn/${concept}`}>
        →
      </a>
    </p>
  )
}
