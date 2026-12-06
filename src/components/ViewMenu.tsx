import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../lib/i18n/useLocale'
import { usesSolfege } from '../lib/i18n/notes'

/**
 * Everything about how the song is drawn, in one place.
 *
 * The header had grown to eight controls, two of which were a pair of arrows
 * and the word "pitch" — both meaningless without already knowing what they
 * did. Actions stay in the header; the way things look moves in here, where
 * there is room to say what each option means in words.
 */

export interface ViewMenuProps {
  orientation: 'vertical' | 'horizontal'
  onOrientation: (o: 'vertical' | 'horizontal') => void
  colourMode: 'function' | 'pitch-class'
  onColourMode: (m: 'function' | 'pitch-class') => void
  showKeyDial: boolean
  onShowKeyDial: (v: boolean) => void
  railOpen: boolean
  onToggleRail: () => void
  momentCount: number
  /** Orientation is not offered on a phone, where only one of them works. */
  canOrient: boolean
  solfegeChords: boolean
  onSolfegeChords: (v: boolean) => void
}

export function ViewMenu(props: ViewMenuProps) {
  const { t, locale } = useLocale()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    // Escape closes this menu and stops there: the app's Escape (the chord editor, R15) must not fire too.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
    }
    window.addEventListener('keydown', esc, true)
    document.addEventListener('mousedown', away)
    return () => {
      window.removeEventListener('keydown', esc, true)
      document.removeEventListener('mousedown', away)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded px-2 text-[13px] transition-colors sm:min-h-[32px] ${open ? 'bg-[#161a22] text-[#e6ebf5]' : 'text-[#c3cad8] hover:bg-[#161a22] hover:text-[#e6ebf5]'}`}
      >
        {t.display} <span aria-hidden className="text-[10px] text-[#6b7488]">▾</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.display}
          className="absolute top-full right-0 z-50 mt-1 w-72 rounded border border-[#2b3243] bg-[#0d0f14] p-3 shadow-2xl"
        >
          {props.canOrient && (
            <Group label={t.layout}>
              <Choice
                selected={props.orientation === 'vertical'}
                onClick={() => props.onOrientation('vertical')}
                title={t.vertical}
                blurb={t.verticalBlurb}
              />
              <Choice
                selected={props.orientation === 'horizontal'}
                onClick={() => props.onOrientation('horizontal')}
                title={t.horizontal}
                blurb={t.horizontalBlurb}
              />
            </Group>
          )}

          <Group label={t.colour}>
            <Choice
              selected={props.colourMode === 'function'}
              onClick={() => props.onColourMode('function')}
              title={t.whatItDoes}
              blurb={t.functionBlurb}
            />
            <Choice
              selected={props.colourMode === 'pitch-class'}
              onClick={() => props.onColourMode('pitch-class')}
              title={t.rootNote}
              blurb={t.pitchBlurb}
            />
          </Group>

          {/*
            Only in languages that read notes as syllables. Offering "Do Re Mi"
            to an English reader is offering them a worse version of what they
            already have.
          */}
          {usesSolfege(locale) && (
            <Group label={t.chordNames}>
              <Choice
                selected={!props.solfegeChords}
                onClick={() => props.onSolfegeChords(false)}
                title={t.chordLetters}
                blurb={t.chordLettersBlurb}
              />
              <Choice
                selected={props.solfegeChords}
                onClick={() => props.onSolfegeChords(true)}
                title={t.chordSolfege}
                blurb={t.chordSolfegeBlurb}
              />
            </Group>
          )}

          <Group label={t.show}>
            <Switch
              on={props.railOpen}
              onClick={props.onToggleRail}
              title={t.moments}
              blurb={
                props.momentCount
                  ? props.momentCount === 1
                    ? 'One bar in this song does something unusual.'
                    : `${props.momentCount} bars in this song do something unusual.`
                  : t.momentsNone
              }
              disabled={props.momentCount === 0}
            />
            <Switch
              on={props.showKeyDial}
              onClick={() => props.onShowKeyDial(!props.showKeyDial)}
              title={t.keyDial}
              blurb={t.keyDialBlurb}
            />
          </Group>

        </div>
      )}
    </div>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="mb-1.5 text-[11px] text-[#6b7488]">{label}</div>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  )
}

function Choice({
  selected,
  onClick,
  title,
  blurb,
}: {
  selected: boolean
  onClick: () => void
  title: string
  blurb: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`cursor-pointer rounded border px-2 py-1.5 text-left transition-colors ${
        selected
          ? 'border-[#3ddc97]/60 bg-[#3ddc97]/[0.06]'
          : 'border-[#1e232e] hover:border-[#2b3243]'
      }`}
    >
      <div className={`text-[12.5px] ${selected ? 'text-[#3ddc97]' : 'text-[#c3cad8]'}`}>
        {title}
      </div>
      <div className="mt-0.5 text-[11px] leading-snug text-[#6b7488]">{blurb}</div>
    </button>
  )
}

function Switch({
  on,
  onClick,
  title,
  blurb,
  disabled,
}: {
  on: boolean
  onClick: () => void
  title: string
  blurb: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className="flex cursor-pointer items-start gap-2 rounded border border-transparent px-2 py-1.5 text-left transition-colors hover:border-[#1e232e] disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span
        className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border font-mono text-[9px] leading-none"
        style={{
          borderColor: on ? '#3ddc97' : '#2b3243',
          background: on ? '#3ddc97' : 'transparent',
          color: '#07080b',
        }}
      >
        {on ? '✓' : ''}
      </span>
      <span className="min-w-0">
        <span className={`block text-[12.5px] ${on ? 'text-[#3ddc97]' : 'text-[#c3cad8]'}`}>
          {title}
        </span>
        <span className="mt-0.5 block text-[11px] leading-snug text-[#6b7488]">{blurb}</span>
      </span>
    </button>
  )
}
