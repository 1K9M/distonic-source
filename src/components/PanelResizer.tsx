import { useCallback, useRef, useState } from 'react'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * The owner, 2026-10-02: the line between the song and the right panel can
 * be dragged — left for a wider panel, right for a narrower one — or moved
 * with ← and → when focused. The width is kept per browser.
 */
const KEY = 'distonic.panelWidth'
export const PANEL = { min: 240, max: 720, start: 300, step: 24 }
/** The song's column keeps at least this much. */
const LEFT_MIN = 520

const clamp = (w: number) => Math.round(Math.max(PANEL.min, Math.min(PANEL.max, typeof innerWidth === 'number' ? innerWidth - LEFT_MIN : PANEL.max, w)))

export function usePanelWidth(): [number, (w: number, keep?: boolean) => void] {
  const [w, setW] = useState(() => {
    try {
      const v = Number(localStorage.getItem(KEY))
      return v >= PANEL.min && v <= PANEL.max ? v : PANEL.start
    } catch {
      return PANEL.start
    }
  })
  const set = useCallback((next: number, keep = true) => {
    const v = clamp(next)
    setW(v)
    if (keep) {
      try {
        localStorage.setItem(KEY, String(v))
      } catch {
        // Private mode: the width holds for this visit.
      }
    }
  }, [])
  return [w, set]
}

export function PanelResizer({ width, onWidth }: { width: number; onWidth: (w: number, keep?: boolean) => void }) {
  const { t } = useLocale()
  const drag = useRef<{ x: number; w: number } | null>(null)
  const [active, setActive] = useState(false)
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t.resizePanel}
      aria-valuenow={width}
      aria-valuemin={PANEL.min}
      aria-valuemax={PANEL.max}
      tabIndex={0}
      title={t.resizePanel}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, w: width }
        setActive(true)
        e.currentTarget.setPointerCapture?.(e.pointerId)
        e.preventDefault()
      }}
      onPointerMove={(e) => {
        if (drag.current) onWidth(drag.current.w - (e.clientX - drag.current.x), false)
      }}
      onPointerUp={(e) => {
        if (!drag.current) return
        onWidth(drag.current.w - (e.clientX - drag.current.x))
        drag.current = null
        setActive(false)
      }}
      onPointerCancel={() => {
        drag.current = null
        setActive(false)
      }}
      onDoubleClick={() => onWidth(PANEL.start)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onWidth(width + PANEL.step)
        else if (e.key === 'ArrowRight') onWidth(width - PANEL.step)
        else return
        e.preventDefault()
      }}
      className="group relative z-10 -mr-[3px] w-[7px] shrink-0 cursor-col-resize touch-none outline-none"
      data-panel-resizer
    >
      <span aria-hidden className={`absolute inset-y-0 left-[3px] w-px transition-colors ${active ? 'bg-[#7ad898]' : 'bg-[#1e2530] group-hover:bg-[#3a4454] group-focus-visible:bg-[#7ad898]'}`} />
    </div>
  )
}
