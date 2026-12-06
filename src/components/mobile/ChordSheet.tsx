import { useEffect, useRef, useState, type ReactNode } from 'react'
import { noteName } from '../../lib/i18n/notes'
import { useLocale } from '../../lib/i18n/useLocale'
import { pitchOf } from '../../lib/stackRows'

/**
 * Phase 91, block 5: the chord's detail as a sheet from the bottom, in place
 * of the right panel below 1024px.
 *
 * Opens at 56% of the screen; dragged up it takes the whole height, dragged
 * down it closes (or drops back to half). ✕, a tap on the dimmed page, Esc or
 * scrolling the page close it. A tap on another chord while it is open swaps
 * what it shows and leaves it open. Focus moves in and stays in until it
 * closes, then goes back to what opened it.
 */
/** What a tap through the backdrop may land on: a chord in the map, stack, sheet or scale strip. */
const SWAP = '[data-chord-card], [data-stack-row], [data-sheet-chord], [data-palette-chord], [data-outside-chord]'

export function ChordSheet({
  open,
  onClose,
  label,
  scroller,
  swapKey,
  children,
}: {
  open: boolean
  onClose: () => void
  label: string
  /** The page's scrolling element: a scroll of it closes the sheet. */
  scroller?: HTMLElement | null
  /** Changes when the content swaps (another chord): restarts the scroll grace. */
  swapKey?: string | number | null
  children: ReactNode
}) {
  const { t } = useLocale()
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const [full, setFull] = useState(false)
  const [drag, setDrag] = useState(0)
  const start = useRef<number | null>(null)
  const since = useRef(0)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])

  // Focus in, trapped, Esc out; back to the opener on close.
  useEffect(() => {
    if (!open) return
    opener.current = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    const focusable = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>('button, a[href], select, input, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter((el) => !el.hasAttribute('disabled'))
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close.current()
        return
      }
      if (e.key !== 'Tab') return
      const list = focusable()
      if (list.length === 0) return
      const at = list.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      opener.current?.focus?.({ preventScroll: true })
      // Closed: the next open starts at half height.
      setFull(false)
    }
  }, [open])

  // Scrolling the page closes it — after a short grace, so the tap that opened it (and any scroll it caused) does not.
  useEffect(() => {
    since.current = Date.now()
  }, [open, swapKey])
  useEffect(() => {
    if (!open || !scroller) return
    const on = () => {
      if (Date.now() - since.current > 400) close.current()
    }
    scroller.addEventListener('scroll', on, { passive: true })
    return () => scroller.removeEventListener('scroll', on)
  }, [open, scroller])

  if (!open) return null

  const down = (e: React.PointerEvent) => {
    start.current = e.clientY
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  }
  const move = (e: React.PointerEvent) => {
    if (start.current !== null) setDrag(e.clientY - start.current)
  }
  const up = () => {
    if (start.current === null) return
    start.current = null
    if (drag < -60) setFull(true)
    else if (drag > 80) {
      if (full) setFull(false)
      else close.current()
    }
    setDrag(0)
  }

  return (
    <>
      <div
        className="fixed inset-0 z-[60] bg-black/50"
        onClick={(e) => {
          // A chord under the dimmed page swaps the sheet's content; anything else closes it.
          const under = document
            .elementsFromPoint(e.clientX, e.clientY)
            .map((el) => el.closest<HTMLElement>(SWAP))
            .find((el): el is HTMLElement => !!el)
          if (under) under.click()
          else close.current()
        }}
        data-sheet-backdrop
        aria-hidden
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-chord-sheet={full ? 'full' : 'half'}
        className="fixed inset-x-0 bottom-0 z-[61] flex flex-col rounded-t-2xl border-t border-[#1e2530] bg-[#0d1117] shadow-[0_-24px_48px_rgba(0,0,0,.5)] outline-none"
        style={{
          height: full ? '100dvh' : '56dvh',
          transform: drag ? `translateY(${Math.max(full ? 0 : -200, drag)}px)` : undefined,
          transition: drag ? 'none' : 'height 160ms ease-out, transform 160ms ease-out',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <button
          type="button"
          aria-label={full ? t.sheetHalf : t.sheetFull}
          aria-expanded={full}
          onClick={() => {
            if (!drag) setFull((v) => !v)
          }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className="flex h-[24px] w-full shrink-0 cursor-grab touch-none items-center justify-center"
          data-sheet-handle
        >
          <span aria-hidden className="h-[5px] w-10 rounded-full bg-[#3a4454]" />
        </button>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </>
  )
}

/**
 * Block 5: the one piano on a phone — one octave from the chord's root,
 * twelve equal keys, the chord's notes lit in the key's green. A key plays.
 */
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BLACK = new Set([1, 3, 6, 8, 10])

export function OctavePiano({ root, notes, onKey }: { root: number; notes: number[]; onKey: (pitch: string) => void }) {
  const { locale } = useLocale()
  const lit = new Set(notes.map((n) => ((n % 12) + 12) % 12))
  return (
    <div className="flex shrink-0 justify-center px-4 py-3" data-octave-piano>
      <div className="flex overflow-hidden rounded-md border border-[#1e2530]">
        {Array.from({ length: 12 }, (_, k) => 60 + root + k).map((m) => {
          const pc = m % 12
          const on = lit.has(pc)
          const black = BLACK.has(pc)
          const name = noteName(SHARP[pc], locale)
          return (
            <button
              key={m}
              type="button"
              aria-label={name}
              data-key={m}
              data-lit={on || undefined}
              onClick={() => onKey(pitchOf(m))}
              className="flex cursor-pointer flex-col items-center justify-end border-0 border-r border-[#c9ced8] p-0 pb-1.5 font-mono text-[10px] last:border-r-0"
              style={{ width: 28, height: 90, background: on ? '#7ad898' : black ? '#2a3340' : '#f2f3f5', color: on ? '#0b0e12' : black ? '#a7b0bd' : '#3a4454' }}
            >
              {name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * The sheet with its piano, as the page loads it: a chunk of its own, fetched
 * the first time a chord is opened below 1024px.
 */
export default function SheetForChord({
  open,
  onClose,
  label,
  scroller,
  swapKey,
  root,
  notes,
  onKey,
  render,
}: {
  open: boolean
  onClose: () => void
  label: string
  scroller?: HTMLElement | null
  swapKey?: string | number | null
  root: number
  notes: number[]
  onKey: (pitch: string) => void
  /** The chord's detail, given the piano to put under its header and whether the sheet is phone-narrow. */
  render: (piano: ReactNode, narrow: boolean) => ReactNode
}) {
  const narrow = typeof innerWidth === 'number' && innerWidth < 560
  return (
    <ChordSheet open={open} onClose={onClose} label={label} scroller={scroller} swapKey={swapKey}>
      {render(<OctavePiano root={root} notes={notes} onKey={onKey} />, narrow)}
    </ChordSheet>
  )
}
