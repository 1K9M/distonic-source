import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { api } from '../lib/api/transport'
import { flag } from '../lib/flags'
import { publishStrings } from '../lib/i18n/publish'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * A title or artist field that suggests names (phase 82, blocks 0 and 3).
 *
 * A combobox in the ARIA sense: arrows move through the list, Enter takes
 * the highlighted one, Escape closes the list (and only then the field),
 * the list is announced. It asks the server after 150 ms of stillness and
 * at two characters, drops an answer that arrives after a newer question,
 * and waits while a Japanese (or any) input method is composing. A
 * suggestion never replaces what was typed unless it is chosen. With the
 * inventory off it is a plain field, and "Unknown artist" is still offered
 * first to an empty artist field.
 *
 * Loaded on its own (React.lazy) so the first page load does not carry it.
 */

export interface Picked {
  title?: string
  artist?: string
}

export interface SuggestInputProps {
  kind: 'title' | 'artist'
  value: string
  onChange: (v: string) => void
  /** A suggestion was chosen; for a title it may carry the artist too. */
  onPick?: (p: Picked) => void
  /** The artist already chosen, to narrow title suggestions. */
  artist?: string
  placeholder?: string
  label: string
  id?: string
  autoFocus?: boolean
  className?: string
  onEscape?: () => void
  onEnter?: () => void
  onBlur?: () => void
  /** Offer "Unknown artist" first while the artist field is empty. */
  offerUnknown?: boolean
}

export const DEBOUNCE_MS = 150
export const MIN_CHARS = 2

interface Option {
  key: string
  label: string
  detail?: string
  pick: Picked
}

export default function SuggestInput(p: SuggestInputProps) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const listId = useId()
  const [options, setOptions] = useState<Option[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const composing = useRef(false)
  const seq = useRef(0)
  const abort = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const unknown: Option[] = p.kind === 'artist' && p.offerUnknown && p.value.trim() === '' ? [{ key: '\u0000unknown', label: w.unknownArtist, pick: { artist: w.unknownArtist } }] : []

  const ask = (text: string) => {
    if (timer.current) clearTimeout(timer.current)
    const q = text.trim()
    if (!flag('inventory') || q.length < MIN_CHARS) {
      seq.current++
      setOptions([])
      return
    }
    timer.current = setTimeout(async () => {
      const mine = ++seq.current
      abort.current?.abort()
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null
      abort.current = ctrl
      const qs = new URLSearchParams({ q: q.slice(0, 64), ...(p.kind === 'title' && p.artist?.trim() ? { artist: p.artist.trim().slice(0, 64) } : {}) }).toString()
      const r = p.kind === 'artist' ? await api().artists(qs, ctrl?.signal) : await api().songs(qs, ctrl?.signal)
      if (mine !== seq.current) return // a newer question was asked meanwhile: this answer is stale
      const rows = r.status === 200 && Array.isArray(r.body?.results) ? r.body.results : []
      setOptions(
        rows.slice(0, 8).flatMap((s, i): Option[] => {
          if (p.kind === 'artist') return typeof s.name === 'string' ? [{ key: `a${i}`, label: s.name, pick: { artist: s.name } }] : []
          if (typeof s.title !== 'string') return []
          const who = typeof s.artist === 'string' ? s.artist : undefined
          return [{ key: `t${i}`, label: s.title, detail: who, pick: { title: s.title, ...(who ? { artist: who } : {}) } }]
        }),
      )
      setActive(-1)
    }, DEBOUNCE_MS)
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      abort.current?.abort()
    },
    [],
  )

  const shown = [...unknown, ...options]
  const expanded = open && shown.length > 0

  const choose = (o: Option) => {
    const v = p.kind === 'artist' ? (o.pick.artist ?? '') : (o.pick.title ?? '')
    p.onChange(v)
    p.onPick?.(o.pick)
    seq.current++
    setOptions([])
    setOpen(false)
    setActive(-1)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (composing.current || e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (shown.length === 0) return
      e.preventDefault()
      setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      const n = shown.length
      setActive((a) => (step > 0 ? (a + 1 >= n ? 0 : a + 1) : a - 1 < 0 ? n - 1 : a - 1))
      return
    }
    if (e.key === 'Enter') {
      if (expanded && active >= 0 && shown[active]) {
        e.preventDefault()
        choose(shown[active])
        return
      }
      p.onEnter?.()
      return
    }
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (expanded) {
        e.preventDefault()
        setOpen(false)
        setActive(-1)
        return
      }
      p.onEscape?.()
    }
  }

  return (
    <div className="relative min-w-0">
      <input
        id={p.id}
        type="text"
        role="combobox"
        aria-label={p.label}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoFocus={p.autoFocus}
        spellCheck={false}
        value={p.value}
        placeholder={p.placeholder}
        className={p.className}
        onChange={(e) => {
          p.onChange(e.target.value)
          setOpen(true)
          if (!composing.current) ask(e.target.value)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          // After a click on an option has landed.
          setTimeout(() => setOpen(false), 120)
          p.onBlur?.()
        }}
        onCompositionStart={() => {
          composing.current = true
        }}
        onCompositionEnd={(e) => {
          composing.current = false
          ask((e.target as HTMLInputElement).value)
        }}
        onKeyDown={onKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={w.suggestions}
        hidden={!expanded}
        className="absolute top-full left-0 z-[80] mt-1 max-h-72 w-full min-w-[14rem] overflow-y-auto rounded border border-[#2b3243] bg-[#0d0f14] py-1 shadow-lg"
      >
        {shown.map((o, i) => (
          <li
            key={o.key}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(o)}
            onMouseMove={() => setActive(i)}
            className={`cursor-pointer px-3 py-1.5 text-left text-[13px] ${i === active ? 'bg-[#1a2230] text-[#e6ebf5]' : 'text-[#a7b0bd]'}`}
          >
            {o.label}
            {o.detail && <span className="ml-2 text-[12px] text-[#6b7488]">{o.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
