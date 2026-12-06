import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

/**
 * One menu, used by every ▾ in the header (header redesign, 2026-09-17).
 *
 * The trigger is a plain text button; the popover is a list of items. It
 * opens on click, Enter or Space; Escape closes it and gives focus back to
 * the trigger — and stops there, so the app's own Escape (which closes the
 * chord editor, R15) never sees it; Tab and the arrow keys stay inside
 * while it is open; a click outside closes it. No outline on the trigger:
 * hover and open states only.
 */
export function Menu({
  label,
  ariaLabel,
  children,
  align = 'left',
  filled = false,
  icon,
  className = '',
  onOpenChange,
  caret = true,
}: {
  label: ReactNode
  ariaLabel?: string
  children: ReactNode
  align?: 'left' | 'right'
  /** The one strong green in the header belongs to "+ New song"; a filled menu is never that. */
  filled?: boolean
  icon?: ReactNode
  className?: string
  onOpenChange?: (open: boolean) => void
  /** Phase 91: the phone's ⋯ has no ▾. */
  caret?: boolean
}) {
  const [open, setOpenState] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const setOpen = (v: boolean) => {
    setOpenState(v)
    onOpenChange?.(v)
  }

  useEffect(() => {
    if (!open) return
    const items = () => Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemradio"], [role="menu"] a, [role="menu"] button, [role="menu"] input') ?? []).filter((el) => !el.hasAttribute('disabled'))
    items()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (!root.current?.contains(e.target as Node)) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
        trigger.current?.focus()
        return
      }
      const list = items()
      if (list.length === 0) return
      const at = list.indexOf(document.activeElement as HTMLElement)
      if (e.key === 'Tab') {
        e.preventDefault()
        list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        list[(at + 1) % list.length]?.focus()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        list[(at - 1 + list.length) % list.length]?.focus()
      }
    }
    const onDoc = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    // Capture, so the menu's Escape is decided before anything else hears the key.
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('mousedown', onDoc)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('mousedown', onDoc)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={ariaLabel}
        className={
          filled
            ? 'flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded bg-[#3ddc97] px-3 text-[13px] font-semibold text-[#07080b] transition-colors hover:bg-[#5fe5ab] sm:min-h-[32px]'
            : `flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded px-2 text-[13px] transition-colors sm:min-h-[32px] ${open ? 'bg-[#161a22] text-[#e6ebf5]' : 'text-[#c3cad8] hover:bg-[#161a22] hover:text-[#e6ebf5]'}`
        }
      >
        {icon}
        {label}
        {caret && <span aria-hidden className="text-[10px] text-[#6b7488]">▾</span>}
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          className={`absolute top-full z-50 mt-1 min-w-[12rem] rounded-md border border-[#1e232e] bg-[#0f1218] p-1 shadow-xl ${align === 'right' ? 'right-0' : 'left-0'}`}
          onClick={(e) => {
            // An item that is a plain action closes the menu; a form control inside does not.
            const el = e.target as HTMLElement
            if (el.closest('[data-menu-close]')) setOpen(false)
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}

/** A row in a menu: a button with an optional hint on the right. */
export function MenuItem({
  onClick,
  children,
  hint,
  href,
  external = false,
  disabled = false,
  checked,
}: {
  onClick?: () => void
  children: ReactNode
  hint?: ReactNode
  href?: string
  /** An `href` that leaves the site: a new tab, no opener, no referrer. */
  external?: boolean
  disabled?: boolean
  /** A radio-style item: shows a mark when on. */
  checked?: boolean
}) {
  const cls = 'flex w-full cursor-pointer items-center justify-between gap-4 rounded px-2.5 py-1.5 text-left text-[13px] text-[#c3cad8] hover:bg-[#161a22] hover:text-[#e6ebf5] focus:bg-[#161a22] focus:text-[#e6ebf5] focus:outline-none disabled:cursor-default disabled:text-[#4c5567]'
  const body = (
    <>
      <span className="flex items-center gap-2">
        {checked !== undefined && <span aria-hidden className={`w-3 text-[11px] ${checked ? 'text-[#3ddc97]' : 'text-transparent'}`}>●</span>}
        {children}
      </span>
      {hint !== undefined && <span className="text-[11px] text-[#6b7488]">{hint}</span>}
    </>
  )
  if (href) {
    return (
      <a
        href={href}
        role="menuitem"
        data-menu-close
        className={cls}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {body}
      </a>
    )
  }
  return (
    <button type="button" role={checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={checked} data-menu-close onClick={onClick} disabled={disabled} className={cls}>
      {body}
    </button>
  )
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-[#1e232e]" />
}

export function MenuHeading({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pt-1.5 pb-1 text-[11px] text-[#6b7488]">{children}</div>
}
