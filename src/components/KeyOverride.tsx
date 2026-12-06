import { type ReactNode, useEffect, useRef, useState } from 'react'
import { fill } from '../lib/i18n/chrome'
import { keyLabel } from '../lib/i18n/notes'
import { currentLocale } from '../lib/i18n/locale'
import { useLocale } from '../lib/i18n/useLocale'
import { describeMode, modeNotes } from '../lib/modes'
import type { SectionKey } from '../lib/key'
import { MODES } from '../lib/types'
import type { KeyCandidate, KeyDetection, TonalCentre } from '../lib/types'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())


/**
 * Detection will be wrong sometimes and the player knows more than the
 * algorithm does, so the override is a first-class control, not a settings
 * page. The runners-up are offered by name and score because the second-best
 * answer is usually the right one when the best one is wrong.
 */

const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

const SIGNAL_LABELS: Record<string, string> = {
  prior: 'how common this mode is',
  membership: 'notes that fit',
  quality: 'chord qualities matching',
  tonic: 'chords rooted here',
  cadence: 'cadences landing here',
  fingerprint: 'the mode’s fingerprint',
  contradiction: 'major V contradiction',
  sectionPrior: 'the song’s home key',
}

/** Where a candidate's score came from. The parts sum to the whole exactly. */
function Breakdown({ candidate }: { candidate: KeyCandidate }) {
  const { t } = useLocale()
  const parts = Object.entries(candidate.signals).filter(([, v]) => v !== 0)
  return (
    <div className="rounded border border-[#1e232e] px-2 py-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] text-[#e6ebf5]">{localKey(candidate)}</span>
        <span className="font-mono text-[11px] text-[#9aa4b8]">
          {candidate.score.toFixed(1)}
        </span>
      </div>
      <div className="mt-1 flex flex-col gap-0.5">
        {parts.map(([key, value]) => (
          <div key={key} className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-[9.5px] text-[#6b7488]">
              {SIGNAL_LABELS[key] ?? key}
            </span>
            <span
              className="font-mono text-[9.5px]"
              style={{ color: value < 0 ? '#ff4d6d' : '#8b93a6' }}
            >
              {value > 0 ? '+' : ''}
              {value.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 font-mono text-[9px] text-[#4c5567]">
        {candidate.gate === 'passed'
          ? t.keyFingerprintMatched
          : candidate.gate === 'failed'
            ? t.keyFingerprintMissed
            : t.keyFingerprintUntested}
        {candidate.contradicted ? ` · ${t.keyContradicted}` : ''}
      </div>
    </div>
  )
}

export interface KeyOverrideProps {
  /** A control rendered at the foot of the popover — the Wrong?/report flow as "Correct key…". */
  correct?: ReactNode
  detection: KeyDetection
  centre: TonalCentre
  /**
   * Confidence in the centre actually being displayed. Not the same number as
   * `detection.confidence`: on a modulating song the whole-song score is a low
   * confidence compromise, while the home key it resolves to is certain.
   */
  confidence: number
  overridden: boolean
  onChange: (centre: TonalCentre | null) => void
  /** Sections whose two detection passes reached different centres. */
  disagreements?: SectionKey[]
  /**
   * The key where the reader is currently looking, if a chord is selected and
   * its section modulates away from home.
   *
   * The chip used to show the song's home key always, while the chord palette
   * six pixels to its right showed the *section's* — so on a song that
   * modulates the two disagreed in plain sight. The chip now follows the
   * reader, and says so, because "the key" of a song that changes key is a
   * question with two right answers and the useful one is "the key here".
   */
  hereCentre?: TonalCentre | null
  /**
   * The context strip's form: `G Dorian ▾` and nothing else.
   *
   * The wide chip carried the word "detected" or "manual" beside the key,
   * which is provenance — a thing you want once, when you doubt the answer,
   * not permanently on the busiest row in the app. It is still said, inside
   * the menu, where the doubt is acted on.
   */
  compact?: boolean
}

export function KeyOverride({
  detection,
  centre,
  confidence,
  overridden,
  onChange,
  disagreements = [],
  hereCentre = null,
  correct,
  compact = false,
}: KeyOverrideProps) {
  const { t } = useLocale()
  const elsewhere =
    hereCentre !== null &&
    (hereCentre.tonic !== centre.tonic || hereCentre.mode !== centre.mode)
  const shown = elsewhere ? hereCentre : centre
  const [open, setOpen] = useState(false)
  const [showRanking, setShowRanking] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const pct = Math.round(confidence * 100)
  const shaky = confidence < 0.25

  return (
    <div className="relative" ref={ref}>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          data-key-pill
          className="flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#7ad898]/40 bg-[#12261a] px-3 text-[14px] font-semibold text-[#8be0a4] transition-colors hover:border-[#7ad898]"
        >
          {/*
            Named, not labelled. An `aria-label` of "Song key" on a button
            reading "G Dorian" replaces the visible words rather than
            introducing them, which is the one thing a label must never do to
            someone using both their eyes and a screen reader.
          */}
          <span className="sr-only">{t.songKey}</span>
          <span style={elsewhere ? { color: '#ffb020' } : undefined}>{localKey(shown)}</span>
          {elsewhere && (
            <span className="font-mono text-[9.5px] whitespace-nowrap text-[#ffb020]/80">
              {t.inThisSection}
            </span>
          )}
          <span aria-hidden className="text-[10px] text-[#7b8593]">▾</span>
        </button>
      ) : (
      <button
        type="button"
        aria-label={t.songKey}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] sm:min-h-0 cursor-pointer items-center gap-2.5 rounded border border-[#3ddc97]/40 bg-[#3ddc97]/[0.07] px-3 py-2.5 transition-colors hover:border-[#3ddc97] sm:py-1.5"
      >
        {/*
          "key" rather than "centre". The value still says "A Aeolian", which
          carries the modal precision the word "key" gives up — but "centre" on
          its own is jargon on the one control everybody has to use.
        */}
        {/* Provenance in words (A4): a person chose it, the detector estimated it, or it is the key where the reader is looking. */}
        <span className="text-[11px] text-[#6b7488]">
          {elsewhere ? t.keySection : overridden ? t.keyManual : t.keyDetected}
        </span>
        <span
          className="text-[18px] leading-none font-semibold"
          style={{ color: elsewhere ? '#ffb020' : '#3ddc97' }}
        >
          {localKey(shown)}
        </span>
        {/*
          Amber and named, because a reader who looks away and back must not
          think the song's key has been rewritten under them. Same amber the
          ribbon already uses to mark a modulating section.
        */}
        {elsewhere && (
          <span className="font-mono text-[9.5px] whitespace-nowrap text-[#ffb020]/80">
            {t.inThisSection}
          </span>
        )}
        <span className="text-[9px] text-[#4c5567]">▾</span>
      </button>
      )}

      {/*
        A possible alternative (A4), named, only when the detector's margin is
        below the threshold and no person has chosen the key: the runner-up is
        what the reader should weigh, not a bare "unsure".
      */}
      {!compact && shaky && !overridden && !elsewhere && detection.all[1] && (
        <div className="mt-1 text-[11px] whitespace-nowrap text-[#ffb020]" title={`${pct}% margin over the next-best key`}>
          {fill(t.keyAlternative, { key: localKey(detection.all[1]) })}
        </div>
      )}

      {open && (
        <div className="absolute top-full left-0 z-50 mt-1.5 w-96 rounded border border-[#2b3243] bg-[#0d0f14] shadow-2xl shadow-black/60">
          <ModeNote centre={centre} />
          <div className="border-b border-[#1e232e] px-3 py-2">
            <div className="text-[11px] text-[#6b7488]">{t.keyDetected}</div>
            <div className="mt-0.5 text-[13px] text-[#e6ebf5]">{localKey(centre)}</div>
            <div className="mt-0.5 text-[11px] text-[#6b7488]">
              {detection.all[0]?.evidence.join(' · ')}
            </div>
          </div>

          {/* The gap to second place is the number that says how much to trust
              the label, so it is shown before anything has to be expanded. */}
          {detection.all.length > 1 && (
            <div className="border-b border-[#1e232e] px-3 py-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] text-[#6b7488]">{t.keyGap}</span>
                <span className="font-mono text-[11px] text-[#e6ebf5]">
                  {fill(t.keyPtsOver, { pts: (detection.all[0].score - detection.all[1].score).toFixed(1), key: localKey(detection.all[1]) })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowRanking((v) => !v)}
                className="mt-1.5 cursor-pointer font-mono text-[10px] text-[#6b7488] underline decoration-dotted underline-offset-2 hover:text-[#e6ebf5]"
              >
                {showRanking ? 'hide' : 'show'} how the score was reached
              </button>
              {showRanking && (
                <div className="mt-2 flex flex-col gap-2">
                  {detection.all.slice(0, 4).map((c) => (
                    <Breakdown key={`${c.tonic}-${c.mode}`} candidate={c} />
                  ))}
                </div>
              )}
            </div>
          )}

          {disagreements.length > 0 && (
            <div className="border-b border-[#1e232e] px-3 py-2">
              <div className="mb-1.5 font-mono text-[9.5px] tracking-[0.18em] text-[#ffb020] uppercase">
                sections that read differently alone
              </div>
              {disagreements.slice(0, 4).map((s) => (
                <div key={s.sectionIndex} className="text-[11.5px] leading-snug text-[#9aa4b8]">
                  <span className="text-[#e6ebf5]">{s.name}</span> reads as{' '}
                  {localKey(s.firstPass!)} on its own, settles on {localKey(s.centre)}
                </div>
              ))}
            </div>
          )}

          {detection.runnersUp.length > 0 && (
            <div className="border-b border-[#1e232e] px-3 py-2">
              <div className="mb-1.5 text-[11px] text-[#6b7488]">{t.keyRunnersUp}</div>
              <div className="flex flex-col gap-0.5">
                {detection.runnersUp.map((r) => (
                  <button
                    key={`${r.tonic}-${r.mode}`}
                    type="button"
                    onClick={() => {
                      onChange({ tonic: r.tonic, mode: r.mode })
                      setOpen(false)
                    }}
                    className="flex cursor-pointer items-center justify-between rounded px-1.5 py-1 text-left transition-colors hover:bg-[#1a1f29]"
                  >
                    <span className="text-[12.5px] text-[#9aa4b8]">{localKey(r)}</span>
                    <span className="font-mono text-[10px] text-[#4c5567]">
                      {r.score.toFixed(1)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="px-3 py-2">
            <div className="mb-1.5 font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase">
              set by hand
            </div>
            <div className="grid grid-cols-6 gap-1">
              {ROOTS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChange({ tonic: r, mode: centre.mode })}
                  className={`cursor-pointer rounded border py-1 font-mono text-[11px] transition-colors ${
                    r === centre.tonic
                      ? 'border-[#3ddc97] bg-[#3ddc97]/10 text-[#3ddc97]'
                      : 'border-[#1e232e] text-[#9aa4b8] hover:border-[#2b3243]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChange({ tonic: centre.tonic, mode: m })}
                  className={`cursor-pointer rounded border py-1 text-[10.5px] capitalize transition-colors ${
                    m === centre.mode
                      ? 'border-[#3ddc97] bg-[#3ddc97]/10 text-[#3ddc97]'
                      : 'border-[#1e232e] text-[#9aa4b8] hover:border-[#2b3243]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            {overridden && (
              <button
                type="button"
                onClick={() => {
                  onChange(null)
                  setOpen(false)
                }}
                className="mt-2 w-full cursor-pointer rounded border border-[#1e232e] py-1.5 text-[11.5px] text-[#9aa4b8] transition-colors hover:border-[#2b3243] hover:text-[#e6ebf5]"
              >
                {fill(t.keyBackToDetected, { key: localKey(detection.winner) })}
              </button>
            )}
            {/* "Correct key…" (header redesign, step 4): the report flow, beside the thing it is about. */}
            {correct && <div className="mt-2 border-t border-[#1e232e] pt-2">{correct}</div>}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * What this key actually is.
 *
 * The popover explained how the detector scored its candidates and never said
 * what the answer meant. Every mode has one interval that defines it and one
 * chord where you hear it; those two facts are most of what anyone needs, and
 * neither was anywhere in the app.
 */
function ModeNote({ centre }: { centre: TonalCentre }) {
  const d = describeMode(centre)
  return (
    <div className="border-b border-[#1e232e] px-3 py-2.5">
      <div className="flex items-baseline gap-2">
        <span className="text-[15px] font-semibold text-[#3ddc97]">{localKey(centre)}</span>
        {d.alias && <span className="text-[11.5px] text-[#6b7488]">{d.alias}</span>}
      </div>
      <div className="mt-1 font-mono text-[11px] tracking-wider text-[#8b93a6]">
        {modeNotes(centre).join(' ')}
      </div>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#c3cad8]">{d.summary}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-[#8b93a6]">
        What makes it itself: {d.signature}
        {d.tellChord ? <> — you hear it on the <span className="text-[#e6ebf5]">{d.tellChord}</span>.</> : '.'}
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-[#6b7488]">{d.character}</p>
    </div>
  )
}
