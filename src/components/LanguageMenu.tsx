import { useEffect, useRef, useState } from 'react'
import { LOCALES, LOCALE_NAMES, type Locale } from '../lib/i18n/locale'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * The language, as its own control in the header.
 *
 * It began inside the view menu, grouped with layout and colour, on the
 * reasoning that all of them are "how things look". They are not: the others
 * change how the same information is drawn, and this one changes what language
 * the app is written in. Someone who cannot read the current language has to
 * open an unlabelled menu to find the way out of it, which is the one control
 * that must not be nested.
 *
 * The button shows the current language in its own name — 日本語, Español — so
 * it identifies itself without depending on the language you can already read.
 */
export function LanguageMenu({ asMenuItems = false }: { asMenuItems?: boolean } = {}) {
  const { locale, t, setLocale } = useLocale()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    }
    window.addEventListener('keydown', esc, true)
    document.addEventListener('mousedown', away)
    return () => {
      window.removeEventListener('keydown', esc, true)
      document.removeEventListener('mousedown', away)
    }
  }, [open])

  /*
    Inside the header's ≡ menu (2026-09-17) the languages are rows of that
    menu rather than a menu of their own — each still named in its own
    language, so the way out of a language you cannot read is still readable.
  */
  if (asMenuItems) {
    return (
      <>
        <div className="px-2.5 pt-1.5 pb-1 text-[11px] text-[#6b7488]">{t.language}</div>
        {LOCALES.map((l: Locale) => (
          <button
            key={l}
            type="button"
            role="menuitemradio"
            aria-checked={l === locale}
            data-menu-close
            lang={l}
            onClick={() => setLocale(l)}
            className={`flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-left text-[13px] focus:outline-none ${l === locale ? 'text-[#3ddc97]' : 'text-[#c3cad8] hover:bg-[#161a22] focus:bg-[#161a22] hover:text-[#e6ebf5]'}`}
          >
            <span aria-hidden className={`w-3 text-[11px] ${l === locale ? 'text-[#3ddc97]' : 'text-transparent'}`}>●</span>
            {LOCALE_NAMES[l]}
          </button>
        ))}
      </>
    )
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t.languageTooltip}
        title={t.languageTooltip}
        lang={locale}
        className={`flex min-h-[40px] cursor-pointer items-center rounded border px-2.5 py-2.5 font-mono text-[10.5px] tracking-wider uppercase transition-colors sm:inline-block sm:min-h-0 sm:py-1.5 ${
          open
            ? 'border-[#6b7488] text-[#e6ebf5]'
            : 'border-[#1e232e] text-[#9aa4b8] hover:border-[#2b3243] hover:text-[#e6ebf5]'
        }`}
      >
        {LOCALE_NAMES[locale]} <span className="text-[9px] text-[#4c5567]">▾</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.language}
          className="absolute top-full right-0 z-50 mt-1 w-44 rounded border border-[#2b3243] bg-[#0d0f14] p-1.5 shadow-2xl"
        >
          {LOCALES.map((l: Locale) => (
            <button
              key={l}
              type="button"
              onClick={() => {
                setLocale(l)
                setOpen(false)
              }}
              aria-pressed={l === locale}
              lang={l}
              className={`block w-full cursor-pointer rounded px-2 py-1.5 text-left text-[13px] transition-colors ${
                l === locale
                  ? 'bg-[#3ddc97]/[0.08] text-[#3ddc97]'
                  : 'text-[#c3cad8] hover:bg-[#1e232e]'
              }`}
            >
              {LOCALE_NAMES[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
