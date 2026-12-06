/**
 * "The trick in this song" (phase 75, §6): one line naming the most
 * interesting concept the engine found, linking to its page. Computed
 * here from the analysis already on screen — no request, no CSP change —
 * and absent when nothing in the registry was found. With `?learn=<id>`
 * in the address the badge becomes that concept's filter: every place it
 * happens, one tap away.
 */

import { useMemo } from 'react'
import { FUNCTION_COLOURS } from '../lib/colour'
import { learnStrings } from '../lib/i18n/learn'
import { useLocale } from '../lib/i18n/useLocale'
import type { AnalysedChord } from '../lib/analysis'
import { isConceptId, type ConceptId } from '../lib/learn/concepts'
import { badgeFor, detectConcepts, type Detection } from '../lib/learn/detect'
import { pretty } from '../lib/learn/pretty'

/** The concept named in the address, when there is one. */
export function learnFilterInAddress(search = location.search): ConceptId | null {
  const id = new URLSearchParams(search).get('learn') ?? ''
  return isConceptId(id) ? id : null
}

export function TrickBadge({ chords, sectionNames, onSelect, filter = null }: { chords: AnalysedChord[]; sectionNames: string[]; onSelect: (index: number) => void; filter?: ConceptId | null }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  const detections = useMemo(() => detectConcepts(chords, sectionNames), [chords, sectionNames])
  const badge = useMemo(() => badgeFor(detections), [detections])
  const accent = FUNCTION_COLOURS.modal.hex

  const shown: { concept: ConceptId; places: Detection[] } | null = filter
    ? { concept: filter, places: detections.filter((d) => d.concept === filter) }
    : badge
      ? { concept: badge.concept, places: detections.filter((d) => d.concept === badge.concept) }
      : null
  if (!shown) return null
  const text = s.concepts[shown.concept]
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#1e232e] px-3 py-1.5 text-[12.5px] sm:px-6" data-trick={shown.concept} data-places={shown.places.length}>
      <span className="text-[10.5px] tracking-[.16em] text-[#6b7488] uppercase">{s.badgeTitle}</span>
      <a href={`/learn/${shown.concept}`} className="font-medium text-[#e6ebf5] underline decoration-dotted hover:text-[#5fe5ab]" style={{ textDecorationColor: accent }}>
        {text.title}
      </a>
      <span className="hidden text-[#8b93a6] sm:inline">{text.hook}</span>
      <span className="flex flex-wrap gap-1">
        {shown.places.slice(0, filter ? 24 : 4).map((d) => (
          <button key={`${d.ordinal}`} type="button" onClick={() => onSelect(d.ordinal)} className="min-h-[28px] cursor-pointer rounded border px-2 font-mono text-[12px] hover:bg-[#12151c]" style={{ borderColor: accent, color: accent }} data-place={d.ordinal}>
            {pretty(d.symbol)}
          </button>
        ))}
        {shown.places.length === 0 && <span className="text-[#6b7488]">—</span>}
      </span>
    </div>
  )
}
