import { useState } from 'react'
import { segment, type Entry } from '../lib/glossary'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * Explanation text with its own vocabulary attached.
 *
 * Every term the glossary knows becomes a dotted-underlined word that explains
 * itself on hover, on focus, or on tap. The sentence reads the same for
 * someone who already knows the word; the definition is there for someone who
 * does not, at the moment they meet it, without them having to have declared
 * anything about themselves in advance.
 */
export function Glossed({ text, accent }: { text: string; accent: string }) {
  const { locale } = useLocale()
  return (
    <>
      {segment(text, locale).map((seg, i) =>
        seg.entry ? (
          <Term key={i} entry={seg.entry} label={seg.text} strong={seg.strong} accent={accent} />
        ) : seg.strong ? (
          <strong key={i} className="font-semibold" style={{ color: accent }}>
            {seg.text}
          </strong>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  )
}

function Term({
  entry,
  label,
  strong,
  accent,
}: {
  entry: Entry
  label: string
  strong?: boolean
  accent: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${label} — what this means`}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className="cursor-help border-b border-dotted bg-transparent p-0 text-left"
        style={{
          color: strong ? accent : 'inherit',
          fontWeight: strong ? 600 : undefined,
          borderColor: `${accent}80`,
        }}
      >
        {label}
      </button>
      {open && (
        <span
          role="tooltip"
          /*
            Anchored left and clamped to the viewport rather than centred on
            the word: a centred card next to a term near the right-hand edge
            hangs off the screen, and the terms that matter most turn up at the
            ends of sentences.
          */
          className="absolute top-full left-0 z-50 mt-1 block w-[min(20rem,72vw)] rounded border border-[#2b3243] bg-[#0d0f14] px-2.5 py-2 text-[12px] leading-relaxed font-normal text-[#c3cad8] normal-case shadow-2xl shadow-black/70"
        >
          <span className="mb-0.5 block font-mono text-[9.5px] tracking-[0.16em] uppercase" style={{ color: accent }}>
            {entry.term}
          </span>
          {entry.short}
        </span>
      )}
    </span>
  )
}
