import { useEffect, useRef, useState } from 'react'

/**
 * A note on one chord.
 *
 * Commits on blur and on ⌘/Ctrl-Enter rather than behind a Save button: this
 * is a scratchpad, and a note you have to remember to save is a note you lose.
 * Clearing the text deletes it — see `putNote`.
 */
export function NoteEditor({
  value,
  onChange,
  placeholder,
  label,
  open: openLabel,
}: {
  value: string
  onChange: (text: string) => void
  placeholder: string
  label: string
  open: string
}) {
  const [draft, setDraft] = useState(value)
  const [open, setOpen] = useState(value !== '')
  const ref = useRef<HTMLTextAreaElement>(null)
  const latest = useRef(value)

  // Following the selection: a different chord is a different note.
  useEffect(() => {
    setDraft(value)
    setOpen(value !== '')
    latest.current = value
  }, [value])

  const commit = () => {
    if (draft.trim() !== latest.current.trim()) {
      latest.current = draft
      onChange(draft)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          requestAnimationFrame(() => ref.current?.focus())
        }}
        className="cursor-pointer font-mono text-[10px] tracking-[0.16em] text-[#4c5567] uppercase transition-colors hover:text-[#9aa4b8]"
      >
        {openLabel}
      </button>
    )
  }

  return (
    <div>
      <div className="mb-1.5 font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase">
        {label}
      </div>
      <textarea
        ref={ref}
        value={draft}
        aria-label={label}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            commit()
            ref.current?.blur()
          }
          if (e.key === 'Escape') {
            e.stopPropagation()
            setDraft(latest.current)
            ref.current?.blur()
          }
        }}
        rows={2}
        className="w-full resize-y rounded border border-[#1e232e] bg-[#0a0c10] px-2.5 py-2 text-[12.5px] leading-relaxed text-[#e6ebf5] outline-none placeholder:text-[#3d4552] focus:border-[#3ddc97]/50"
      />
    </div>
  )
}
