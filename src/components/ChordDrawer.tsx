import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Interval, Note } from 'tonal'
import type { AnalysedChord } from '../lib/analysis'
import { describeAmbiguity, type AmbiguousSpan } from '../lib/ambiguity'
import { NON_KEY, swatchFor, type ColourMode } from '../lib/colour'
import { explain, explainSection, type Level } from '../lib/explain'
import { TUNINGS, tuningById } from '../lib/fretboard'
import { fill, functionName } from '../lib/i18n/chrome'
import { currentLocale } from '../lib/i18n/locale'
import { keyLabel, noteNames, scaleLabel } from '../lib/i18n/notes'
import { learnStrings } from '../lib/i18n/learn'
import { useChordName, useLocale } from '../lib/i18n/useLocale'
import { centreNotes } from '../lib/key'
import type { SectionKey } from '../lib/key'
import { CONCEPTS, type ConceptId } from '../lib/learn/concepts'
import { progressions } from '../lib/learn/ab'
import { scaleNotes } from '../lib/scales'
import type { TonalCentre } from '../lib/types'
import { findVoicings } from '../lib/voicing'
import { ChordBox } from './ChordBox'
import { Fretboard } from './Fretboard'
import { Glossed } from './Glossed'
import { KeyMap } from './KeyMap'
import { NoteEditor } from './NoteEditor'
import { StagePiano } from './StagePiano'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())

/**
 * Everything about one chord, over the stage, closed until asked for.
 *
 * The panel this replaces was permanently open and half the window wide, so
 * the song — the thing you came to read — was squeezed into the other half
 * whether or not anyone was reading theory at that moment. Three tabs, not
 * one scroll: "what is this chord", "what do I play over it" and "where do I
 * put my fingers" are three questions, and a reader with one of them should
 * not have to scroll past the other two.
 *
 * It slides over the stage rather than pushing it, which is why the piano can
 * be promised the full width: opening this changes nothing underneath.
 */

const TAB_KEY = 'distonic.drawer.tab'
export type DrawerTab = 'chord' | 'scale' | 'guitar'

function rememberedTab(): DrawerTab {
  try {
    const v = sessionStorage.getItem(TAB_KEY)
    if (v === 'chord' || v === 'scale' || v === 'guitar') return v
  } catch {
    /* private mode: the drawer simply opens on CHORD every time */
  }
  return 'chord'
}

export interface ChordDrawerProps {
  chord: AnalysedChord
  centre: TonalCentre
  home: TonalCentre
  colourMode: ColourMode
  level: Level
  tuningId: string
  capo?: number
  onTuningChange: (id: string) => void
  onClose: () => void
  section?: SectionKey
  sectionChords?: AnalysedChord[]
  next?: AnalysedChord
  prev?: AnalysedChord
  ambiguity?: AmbiguousSpan
  onPlay?: (pitches: string[]) => void
  onVoicingChange?: (pitches: string[]) => void
  note?: string
  onNote?: (text: string) => void
  sectionNote?: string
  onSectionNote?: (text: string) => void
  showKeyDial?: boolean
  /** The concepts the engine found at this chord, most interesting first. */
  concepts?: ConceptId[]
  /** How many corpus songs make the same move around this chord. */
  elsewhere?: number
  /**
   * Gallery polish 2, C: what this chord does here, in this song, from the
   * song's liner notes; replaces the template's points (the definitions live
   * on /learn, linked). Absent: the template text, unchanged.
   */
  linerNote?: { text: string; concept: string | null } | null
  /**
   * Song-notes pilot, §6: one sentence on what this chord does here, from the
   * section's ledger, set above the three-level explanation — which stays as
   * it is. Same payload, same theory/ values, so the two cannot disagree.
   */
  inPlace?: string | null
  onElsewhere?: () => void
  /** Under 900px the drawer is a full-screen sheet instead of a panel. */
  fullScreen?: boolean
  /**
   * Docked in the stage's right-hand rail (≥900px, D395): always on screen, so it is
   * not a dialog, does not trap focus, does not take it on mount and has
   * nothing to close.
   */
  inline?: boolean
  width?: number
  /** Closing: slide out, inert, then `DrawerPresence` unmounts it. */
  leaving?: boolean
  /**
   * Phase 91, block 5: inside the bottom sheet — a 28px name, the numeral
   * first, a 44px ✕, the one-octave piano between the header and the tabs,
   * and the neck drawn down the screen when the sheet is too narrow for it.
   */
  sheet?: { piano: ReactNode; narrow: boolean }
}

export function ChordDrawer({
  chord,
  centre,
  home,
  colourMode,
  level,
  tuningId,
  capo = 0,
  onTuningChange,
  onClose,
  section,
  sectionChords,
  next,
  prev,
  ambiguity,
  onPlay,
  onVoicingChange,
  note,
  onNote,
  sectionNote,
  onSectionNote,
  showKeyDial,
  concepts = [],
  elsewhere = 0,
  linerNote = null,
  inPlace = null,
  onElsewhere,
  fullScreen = false,
  width = 520,
  leaving = false,
  inline = false,
  sheet,
}: ChordDrawerProps) {
  const { locale, t } = useLocale()
  const chordFor = useChordName()
  const [tab, setTab] = useState<DrawerTab>(rememberedTab)
  const [scaleIndex, setScaleIndex] = useState(0)
  const [voicingIndex, setVoicingIndex] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_KEY, tab)
    } catch {
      /* private mode: the choice lasts as long as the drawer does */
    }
  }, [tab])

  useEffect(() => {
    setScaleIndex(0)
    setVoicingIndex(0)
  }, [chord.symbol, centre.tonic, centre.mode])

  /*
    Focus goes into the drawer and comes back out to whatever opened it — the
    chord card, all but always. Losing your place in the map because you read
    about one chord is the small failure that makes a keyboard user stop using
    the keyboard.
  */
  useEffect(() => {
    // Docked, it is part of the page: taking focus and trapping Tab would be wrong.
    if (inline) return
    opener.current = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const focusable = () =>
      Array.from(
        panel.current?.querySelectorAll<HTMLElement>(
          'button, a[href], select, input, textarea, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => !el.hasAttribute('disabled'))
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      const list = focusable()
      if (list.length === 0) return
      const at = list.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
    }
    const el = panel.current
    el?.addEventListener('keydown', onKey)
    return () => {
      el?.removeEventListener('keydown', onKey)
      opener.current?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline])

  // Hand focus back as the slide-out starts, not when it ends: an inert panel
  // would otherwise drop focus on the body for the length of the animation.
  useEffect(() => {
    if (leaving) opener.current?.focus?.()
  }, [leaving])

  const swatch = swatchFor(colourMode, chord.function, chord.root)
  const selectedScale = chord.chordScales[scaleIndex] ?? chord.chordScales[0] ?? ''
  const notes = useMemo(() => scaleNotes(selectedScale), [selectedScale])
  const sectionCentre = section?.centre ?? centre
  const sectionScale = useMemo(() => centreNotes(sectionCentre), [sectionCentre])

  const voicings = useMemo(
    () =>
      findVoicings(
        tuningById(tuningId),
        capo ? chord.notes.map((n) => Note.transpose(n, Interval.fromSemitones(-capo))) : chord.notes,
      ),
    [chord, tuningId, capo],
  )
  const voicing = voicings[voicingIndex] ?? voicings[0]
  useEffect(() => {
    onVoicingChange?.(voicing?.pitches ?? [])
  }, [voicing, onVoicingChange])

  const tabs: { id: DrawerTab; label: string }[] = [
    { id: 'chord', label: t.tabChord },
    { id: 'scale', label: t.tabScale },
    { id: 'guitar', label: t.tabGuitar },
  ]

  return (
    <div
      ref={panel}
      tabIndex={inline ? undefined : -1}
      role={inline ? 'region' : 'dialog'}
      aria-modal={fullScreen ? 'true' : undefined}
      aria-label={t.chordDetail}
      data-chord-drawer=""
      data-detail-panel=""
      data-leaving={leaving ? '' : undefined}
      data-docked={inline ? '' : undefined}
      inert={leaving}
      style={fullScreen || inline ? undefined : { width }}
      className={`flex flex-col bg-[#0d1117] outline-none ${
        inline
          ? 'h-full min-h-0'
          : `${leaving ? 'drawer-out' : 'drawer-in'} shadow-[-24px_0_48px_rgba(0,0,0,.5)] ${
              fullScreen
                ? 'fixed inset-0 z-50'
                : 'absolute top-0 right-0 bottom-0 z-40 border-l border-[#1e2530]'
            }`
      }`}
    >
      {/* header */}
      {sheet ? (
        <header className="relative shrink-0 border-b border-[#1e2530] px-4 pb-1" data-sheet-header>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2 data-detail-title="" className="text-[28px] leading-tight font-semibold tracking-tight" style={{ color: swatch.hex }}>
                  {chordFor(chord.symbol)}
                </h2>
                <span className="text-[15px] text-[#a7b0bd]">
                  {chord.romanNumeral} — {functionName(chord.function, t)}
                </span>
              </div>
              <div className="mt-1 font-mono text-[14px] text-[#7b8593]">
                {noteNames(chord.notes, locale).join(' · ')}
                {selectedScale && (
                  <>
                    {'  '}
                    {t.chordScaleColon} {scaleLabel(selectedScale, locale)}
                  </>
                )}
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label={t.close} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded text-[18px] text-[#a7b0bd] hover:bg-[#141a21] hover:text-[#e6e9ee]" data-sheet-close>
              ✕
            </button>
          </div>
          {sheet.piano}
        </header>
      ) : (
      <header className="relative shrink-0 border-b border-[#1e2530] px-5 py-4">
        {!inline && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="absolute top-3 right-4 cursor-pointer rounded px-2 py-1 font-mono text-[11px] tracking-[1px] text-[#7b8593] hover:text-[#e6e9ee]"
          >
            ESC
          </button>
        )}
        <div className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 ${inline ? '' : 'pr-14'}`}>
          <h2
            data-detail-title=""
            className="text-[40px] leading-none font-semibold tracking-tight"
            style={{ color: swatch.hex }}
          >
            {chordFor(chord.symbol)}
          </h2>
          <span className="text-[14px] text-[#a7b0bd]">
            {functionName(chord.function, t)} — {chord.romanNumeral}
          </span>
          {!chord.qualityCertain && (
            <span
              className="rounded border border-[#ffb020]/60 px-1.5 font-mono text-[9.5px] tracking-wider text-[#ffb020] uppercase"
              title={t.noThirdHint}
            >
              no 3rd
            </span>
          )}
        </div>
        <div className="mt-2 font-mono text-[12px] text-[#7b8593]">
          {noteNames(chord.notes, locale).join(' · ')}
          {selectedScale && (
            <>
              {'   '}
              <span className="text-[#4e5a6b]">{t.chordScaleColon}</span>{' '}
              {scaleLabel(selectedScale, locale)}
            </>
          )}
        </div>
      </header>
      )}

      {/* tabs */}
      <div role="tablist" aria-label={t.chordDetail} className="flex shrink-0 gap-5 border-b border-[#1e2530] px-5">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={`-mb-px cursor-pointer border-b-2 py-2.5 font-mono text-[13px] tracking-[1px] uppercase transition-colors ${
              tab === x.id
                ? 'border-[#7ad898] text-[#e6e9ee]'
                : 'border-transparent text-[#7b8593] hover:text-[#a7b0bd]'
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4" data-drawer-body>
        {tab === 'chord' && (
          <>
            {ambiguity && <Ambiguity span={ambiguity} level={level} />}
            {inPlace && (
              <p className="mb-3 text-[13px] leading-relaxed text-[#c3cad8]" data-notes-chord>
                {inPlace}
              </p>
            )}
            <Teacher
              linerNote={linerNote}
              chord={chord}
              level={level}
              home={home}
              section={section}
              next={next}
              prev={prev}
              accent={swatch.hex}
            />
            {/* With a liner note, the note already says what the chord does here and links its concept: no stock hook under it. */}
            {concepts.length > 0 && !linerNote && (
              <section className="mt-5">
                <Caption>{t.captionInThisSong}</Caption>
                <Tricks concepts={concepts} />
              </section>
            )}
            {concepts.length > 0 && (
              <section className="mt-5">
                <Caption>{t.captionPractiseNext}</Caption>
                <Practise concepts={concepts} centre={sectionCentre} onPlay={onPlay} />
              </section>
            )}
            {elsewhere > 0 && onElsewhere && (
              <button
                type="button"
                onClick={onElsewhere}
                data-elsewhere={elsewhere}
                className="mt-5 w-full cursor-pointer rounded-md border border-[#1e2530] px-3 py-2 text-left text-[12.5px] text-[#a7b0bd] transition-colors hover:border-[#2a3340] hover:text-[#e6e9ee]"
              >
                {fill(t.elsewhere, { n: String(elsewhere) })}
              </button>
            )}
            {onNote && (
              <section className="mt-5 flex flex-col gap-2">
                <NoteEditor
                  value={note ?? ''}
                  onChange={onNote}
                  label={t.labelYourNote}
                  open={t.noteOnChord}
                  placeholder={`What to remember about this ${chordFor(chord.symbol)}`}
                />
                {onSectionNote && (
                  <NoteEditor
                    value={sectionNote ?? ''}
                    onChange={onSectionNote}
                    label={`your note on ${section?.name ?? 'this section'}`}
                    open={`${t.noteOnSection} ${section?.name ?? 'this section'}`}
                    placeholder={t.sectionNotePlaceholder}
                  />
                )}
              </section>
            )}
          </>
        )}

        {tab === 'scale' && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              {chord.chordScales.map((sc, i) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScaleIndex(i)}
                  className={`cursor-pointer rounded border px-2.5 py-1 text-[12.5px] transition-colors ${
                    i === scaleIndex
                      ? 'text-[#0b0e12]'
                      : 'border-[#1e2530] text-[#a7b0bd] hover:border-[#2a3340] hover:text-[#e6e9ee]'
                  }`}
                  style={i === scaleIndex ? { background: swatch.hex, borderColor: swatch.hex } : undefined}
                >
                  {scaleLabel(sc, locale)}
                </button>
              ))}
            </div>
            {notes.length > 0 && (
              <p className="mt-3 font-mono text-[13px] tracking-wider text-[#a7b0bd]">
                {noteNames(notes, locale).join(' ')}
              </p>
            )}
            <div className="mt-3">
              <Legend swatch={swatch.hex} />
            </div>
            <div className="mt-3">
              <StagePiano chordNotes={notes} height={110} />
            </div>
            <p className="mt-3 font-mono text-[11px] text-[#4e5a6b]">
              {localKey(sectionCentre)} — {noteNames(sectionScale, locale).join(' ')}
            </p>
            {showKeyDial && (
              <div className="mt-4 border-t border-[#1e2530] pt-4">
                <KeyMap centre={sectionCentre} chords={sectionChords ?? []} selected={chord} />
              </div>
            )}
          </>
        )}

        {tab === 'guitar' && (
          <>
            <label className="flex items-center gap-2 text-[12px] text-[#7b8593]">
              {t.tuning}
              <select
                value={tuningId}
                onChange={(e) => onTuningChange(e.target.value)}
                aria-label={t.tuning}
                className="rounded border border-[#1e2530] bg-[#0b0e12] px-2 py-1 text-[13px] text-[#e6e9ee] outline-none focus:border-[#7ad898]"
              >
                {TUNINGS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-3">
              <Fretboard
                tuning={tuningById(tuningId)}
                scaleNotes={notes}
                chordNotes={chord.notes}
                nonKeyNotes={chord.nonKeyNotes}
                root={chord.root}
                swatch={swatch}
                voicing={voicing?.frets}
                vertical={sheet?.narrow}
              />
            </div>
            {capo > 0 && (
              <div className="mt-2 text-[12px] text-[#ffb020]" data-capo-shape>
                {fill(t.shapeLabel, {
                  capo: String(capo),
                  chord:
                    Note.transpose(chord.root, Interval.fromSemitones(-capo)) +
                    chord.symbol.slice(chord.root.length),
                })}
              </div>
            )}
            {voicings.length > 0 && (
              <div className="mt-4">
                <Caption>{t.shapes}</Caption>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {voicings.map((v, i) => (
                    <button
                      key={v.frets.join(',')}
                      type="button"
                      onClick={() => {
                        setVoicingIndex(i)
                        onPlay?.(v.pitches)
                      }}
                      className={`cursor-pointer rounded border px-1 pt-1.5 pb-0.5 transition-colors ${
                        i === voicingIndex
                          ? 'border-[#7b8593] bg-[#141a21]'
                          : 'border-[#1e2530] hover:border-[#2a3340]'
                      }`}
                      title={`${v.position === 0 ? 'open' : `position ${v.position}`} — ${v.pitches.join(' ')} — ${v.label}`}
                    >
                      <ChordBox frets={v.frets} colour={swatch.hex} dim={i !== voicingIndex} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Caption({ children }: { children: React.ReactNode }) {
  return (
    <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#7b8593] uppercase">
      {children}
    </div>
  )
}

/** The concepts the engine found here, each a chip and a line. */
function Tricks({ concepts }: { concepts: ConceptId[] }) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  return (
    <div className="mt-1.5 flex flex-col gap-2">
      {concepts.map((id) => (
        <div key={id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <a
            href={`/learn/${id}`}
            data-trick={id}
            className="rounded border border-[#c2a4e6] bg-[#1a1426] px-2 py-0.5 text-[12px] text-[#c2a4e6] hover:bg-[#c2a4e6]/15"
          >
            {s.concepts[id].title}
          </a>
          <span className="text-[12.5px] leading-relaxed text-[#a7b0bd]">
            {s.concepts[id].hook}
          </span>
        </div>
      ))}
    </div>
  )
}

/** What to go and play, from the concept pages — in this song's key, not C. */
function Practise({
  concepts,
  centre,
  onPlay,
}: {
  concepts: ConceptId[]
  centre: TonalCentre
  onPlay?: (pitches: string[]) => void
}) {
  const { locale } = useLocale()
  const s = learnStrings(locale)
  return (
    <div className="mt-1.5 flex flex-col gap-1.5">
      {concepts.map((id) => (
        <div
          key={id}
          className="flex items-start gap-3 rounded-md border border-[#1e2530] px-3 py-2"
          data-practise={id}
        >
          <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-[#a7b0bd]">
            {s.concepts[id].practise}
          </p>
          {onPlay && (
            <button
              type="button"
              aria-label={`${s.play} — ${s.concepts[id].title}`}
              onClick={() => {
                const { withMove } = progressions(CONCEPTS[id], Note.pitchClass(centre.tonic))
                for (const [i, step] of withMove.entries()) {
                  if (!step) continue
                  setTimeout(() => onPlay(step.pitches), i * 700)
                }
              }}
              className="shrink-0 cursor-pointer rounded px-1.5 text-[13px] text-[#7ad898] hover:text-[#8be0a4]"
            >
              <span aria-hidden>▶</span>
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

/**
 * A span the music holds in two keys. Distinct from the detector being unsure,
 * which the key popover reports; this says the passage genuinely belongs to both.
 */
function Ambiguity({ span, level }: { span: AmbiguousSpan; level: Level }) {
  const { locale } = useLocale()
  return (
    <div data-prose={locale} className="mb-4 rounded border border-[#c2a4e6]/40 bg-[#1a1426] p-3">
      <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#c2a4e6] uppercase">
        in two keys here
      </div>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#c9b8ff]">
        <Glossed text={describeAmbiguity(span, level)} accent="#c2a4e6" />
      </p>
    </div>
  )
}

/**
 * The prose. Two paragraphs by default — the headline and the points that
 * answer "what is this doing here" — and the rest on request.
 */
function Teacher({
  linerNote,
  chord,
  level,
  home,
  section,
  next,
  prev,
  accent,
}: {
  chord: AnalysedChord
  level: Level
  home: TonalCentre
  section?: SectionKey
  next?: AnalysedChord
  prev?: AnalysedChord
  accent: string
  linerNote?: { text: string; concept: string | null } | null
}) {
  const { locale, t } = useLocale()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [chord])
  const isPhraseEnd = chord.occurrence.isSectionEnd || chord.occurrence.isSongEnd
  const e = explain(chord, { next, prev, section, isPhraseEnd }, level)
  const sectionLine = section ? explainSection(section, home, level) : null
  const PRIMARY = 3

  return (
    <div data-prose={locale}>
      {sectionLine && (
        <p
          className="mb-3 border-l-2 pl-3 text-[12px] leading-relaxed text-[#7b8593]"
          style={{ borderColor: accent }}
        >
          <Glossed text={sectionLine} accent={accent} />
        </p>
      )}
      <p className="text-[14px] leading-snug font-medium" style={{ color: accent }}>
        {e.headline}
      </p>
      {linerNote ? (
        <p className="mt-2 text-[13px] leading-relaxed text-[#c3cad8]" data-liner-chord>
          {linerNote.text}
          {linerNote.concept && (
            <>
              {' '}
              <a href={`/learn/${linerNote.concept}`} className="text-[#c2a4e6] underline decoration-dotted underline-offset-2 hover:text-[#d5c1ef]">
                {learnStrings(locale).concepts[linerNote.concept as ConceptId]?.title ?? linerNote.concept} →
              </a>
            </>
          )}
        </p>
      ) : (
      <>
      <ul className="mt-2 flex flex-col gap-1.5">
        {e.points.slice(0, open ? undefined : PRIMARY).map((p, i) => (
          <li key={i} className="text-[12.5px] leading-relaxed text-[#a7b0bd]">
            <Glossed text={p} accent={accent} />
          </li>
        ))}
      </ul>
      {e.points.length > PRIMARY && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-2 cursor-pointer font-mono text-[10px] tracking-[0.14em] uppercase transition-colors"
          style={{ color: open ? '#7b8593' : accent }}
        >
          {open ? t.lessDetail : `${t.moreDetail} · ${e.points.length - PRIMARY}`}
        </button>
      )}
      </>
      )}
    </div>
  )
}

function Legend({ swatch }: { swatch: string }) {
  const { t } = useLocale()
  return (
    <div className="flex flex-wrap items-center gap-3 font-mono text-[9.5px] text-[#7b8593]">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: swatch }} />
        {t.legendChord}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border border-[#2a3340] bg-[#141a21]" />
        {t.legendScale}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border border-[#2a3340]" style={{ background: '#1e2530' }} />
        {t.legendKey}
      </span>
      <span className="flex items-center gap-1.5">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: NON_KEY.hex, boxShadow: `0 0 6px ${NON_KEY.glow}` }}
        />
        {t.legendNonKey}
      </span>
    </div>
  )
}
