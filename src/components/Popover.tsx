import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

/**
 * A panel hung off a control (song-view remodel).
 *
 * `Menu` is the header's list of actions; this is the context strip's
 * container for a *control* — a stepper, a set of steppers, a paragraph of
 * prose. The difference matters: a menu's children are menuitems and the
 * arrow keys walk them, which is wrong for a `−  0  +` row, where ← and →
 * belong to the chord map underneath.
 *
 * Escape closes it and stops there, so the app's own Escape — which closes
 * the drawer — never sees it. That ordering is the spec's: Esc closes the
 * drawer, then the popover; a popover on screen is the innermost thing and
 * answers first.
 */
export function Popover({
  label,
  ariaLabel,
  panelLabel,
  children,
  className = '',
  buttonClassName,
  align = 'left',
  width,
  /** Hover opens it as well as click — the ⓘ affordance. A tap still toggles. */
  onHover = false,
  title,
  up = false,
  ...rest
}: {
  label: ReactNode
  /** Only where the trigger has no visible text; a visible label names itself. */
  ariaLabel?: string
  /** What the panel is called, when the trigger's own words are the better label. */
  panelLabel?: string
  children: ReactNode
  className?: string
  buttonClassName?: string
  align?: 'left' | 'right'
  width?: number
  onHover?: boolean
  title?: string
  /** Phase 91: opens upward, from the phone's play bar. */
  up?: boolean
} & Record<`data-${string}`, string | undefined>) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  /*
    Escape puts focus back on the trigger — and on a hover popover, focusing
    the trigger is one of the two things that open it. So the panel closed and
    reopened in the same tick, and Escape looked broken. One flag: the focus
    that Escape itself causes does not count as asking for it.
  */
  const dismissed = useRef(false)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      dismissed.current = true
      setOpen(false)
      trigger.current?.focus()
    }
    const onDoc = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('mousedown', onDoc)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('mousedown', onDoc)
    }
  }, [open])

  return (
    <div
      ref={root}
      className={`relative ${className}`}
      onMouseEnter={
        onHover
          ? () => {
              dismissed.current = false
              setOpen(true)
            }
          : undefined
      }
      onMouseLeave={onHover ? () => setOpen(false) : undefined}
      {...rest}
    >
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        onFocus={
          onHover
            ? () => {
                if (dismissed.current) dismissed.current = false
                else setOpen(true)
              }
            : undefined
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={ariaLabel}
        title={title}
        className={buttonClassName}
      >
        {label}
      </button>
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={ariaLabel ?? panelLabel}
          style={width ? { width } : undefined}
          className={`absolute ${up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} z-50 rounded-xl border border-[#2a3340] bg-[#141a21] p-3 shadow-[0_16px_40px_rgba(0,0,0,.5)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {children}
        </div>
      )}
    </div>
  )
}
