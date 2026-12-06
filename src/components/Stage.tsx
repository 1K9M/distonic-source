import type { ReactNode } from 'react'
import { useLocale } from '../lib/i18n/useLocale'
import { StagePiano } from './StagePiano'

export const DRAWER_SEEN = 'distonic.drawer.seen'

export function drawerSeen(): boolean {
  try {
    return sessionStorage.getItem(DRAWER_SEEN) === '1'
  } catch {
    return false
  }
}

export function markDrawerSeen() {
  try {
    sessionStorage.setItem(DRAWER_SEEN, '1')
  } catch {
    /* private mode: the hint stays, which is the harmless failure */
  }
}

/**
 * The stage: the keyboard, then the song (song-view remodel).
 *
 * On a phone (<900px) the piano and the map own the whole width and the
 * chord explanation is a sheet you open and close. From 900px up the owner
 * wants the keyboard and the explanation on screen together, always (D395):
 * `aside` is that explanation, and it gets a full-height rail on the right.
 * The piano and the map share the left column, the map directly under the
 * piano — the rail is as tall as the stage, so however long the explanation
 * runs it never pushes the map down (what D393's shared row did).
 *
 * The line at the foot tells a first-time reader that a chord card is a door.
 * It goes the moment they open one, because by then they know.
 */
export function Stage({
  chordNotes,
  nonKeyNotes,
  onNote,
  children,
  aside,
  pianoHeight = 220,
  showHint,
  caption,
  top,
}: {
  chordNotes: string[]
  nonKeyNotes?: string[]
  onNote?: (chroma: number) => void
  /** The chord map. */
  children: ReactNode
  /** The always-on explanation rail (≥900px). Absent on a phone. */
  aside?: ReactNode
  pianoHeight?: number
  showHint: boolean
  /** Phase 82: the visual's name, small, at the top left, so it can be talked about. */
  caption?: string
  /** Gallery polish: the overview, above the piano. */
  top?: ReactNode
}) {
  const { t } = useLocale()
  const column = (
    <div className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-5 pt-7 sm:px-10" data-stage>
      {top}
      {caption && !top && (
        <span className="absolute top-2 left-3 font-mono text-[10.5px] tracking-[0.14em] text-[#6b7488] uppercase sm:left-5" data-stage-caption>
          {caption}
        </span>
      )}
      <StagePiano
        chordNotes={chordNotes}
        nonKeyNotes={nonKeyNotes}
        onNote={onNote}
        height={pianoHeight}
      />
      <div className="mt-5 pb-8">
        {/* With the overview above the piano, the map's name sits on the map itself. */}
        {caption && top && (
          <div className="mb-2 font-mono text-[10.5px] tracking-[0.14em] text-[#6b7488] uppercase" data-stage-caption>
            {caption}
          </div>
        )}
        {children}
        {showHint && (
          <p className="mt-6 text-center font-mono text-[12px] text-[#4e5a6b]" data-stage-hint>
            {t.clickChordForTheory}
          </p>
        )}
      </div>
    </div>
  )
  if (!aside) return column
  return (
    <div className="flex min-h-0 flex-1" data-stage-split>
      {column}
      {/* A fixed width, so selecting a chord swaps the rail's contents and moves nothing. */}
      <aside
        className="flex min-h-0 w-[380px] shrink-0 flex-col border-l border-[#1e2530] lg:w-[420px] xl:w-[480px]"
        data-stage-aside
      >
        {aside}
      </aside>
    </div>
  )
}
