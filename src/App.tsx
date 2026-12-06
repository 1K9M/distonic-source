import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { keyLabel } from './lib/i18n/notes'
import { currentLocale } from './lib/i18n/locale'
import { useChordName, useLocale } from './lib/i18n/useLocale'
import { About } from './components/About'
import { ChordDrawer } from './components/ChordDrawer'
import { StackView } from './components/StackView'
import { CompactMap, GUTTER, PIANO, PhoneMap, Piano, PianoGutter, StackLegend, StackRows, useKeyWidth } from './components/MapViews'
import { voiceChord } from './lib/voicer'
import { scalePcs } from './lib/theory/scales'
import { stackSections } from './lib/stackRows'
import { ChordMap } from './components/ChordMap'
import { ContextStrip } from './components/ContextStrip'
import { KeyOverride } from './components/KeyOverride'
import { KeyPopover } from './components/KeyPopover'
import { MomentRail } from './components/MomentRail'
import { NotesIndex } from './components/NotesIndex'
import { Onboarding } from './components/Onboarding'
import { PastePanel } from './components/PastePanel'
import { ReadingKey } from './components/ReadingKey'
import { TrickBadge, learnFilterInAddress } from './components/TrickBadge'
import { DrawerPresence } from './components/DrawerPresence'
import { Stage, drawerSeen, markDrawerSeen } from './components/Stage'
import type { Level } from './lib/explain'
import { tuningById } from './lib/fretboard'
import { ReportWrong } from './components/ReportWrong'
import { ShareDialog } from './components/ShareDialog'
import { Header, ViewToggle } from './components/Header'
import { setSolfegeChords } from './lib/i18n/useLocale'
import { usesSolfege } from './lib/i18n/notes'
import { usePanels } from './state/panels'
import { useSelection } from './state/selection'
import { useLibrary } from './state/library'
import { useKeyCorrections } from './state/key-corrections'
import { usePreferences } from './state/preferences'
import { useNarrow, useSize } from './lib/useNarrow'
import { useBreak } from './lib/useBreak'
import { useScaleStrip } from './lib/useScaleStrip'
import { ScaleStrip } from './components/mobile/ScaleStrip'
import { PlayBar } from './components/mobile/PlayBar'
import { PanelResizer, usePanelWidth } from './components/PanelResizer'
import { badgeFor, detectConcepts } from './lib/learn/detect'
import type { ConceptId } from './lib/learn/concepts'
import { profile, reportAnalysis, takeTimings, timed } from './lib/telemetry/report'
import { PERSIST_FAILED, type Persisted, type Prefs, lastWrite, retryLastWrite } from './lib/storage'
import { downloadLibrary } from './lib/backup'
import { RECOVERY_CHANGED, clearRecoverable, recoverable } from './lib/schema'
import { flightInAddress, makeLink, openShared, shareLink, sharedInAddress, type Shared, type SharedFlight } from './lib/share'
import { reelSupported, shareReel } from './lib/share/video'
import { LANDING } from './lib/landing'
import { flag } from './lib/flags'
import { publishStrings } from './lib/i18n/publish'
import { WORKED_EXAMPLE, type Example } from './lib/examples'
import { saveAndPublish, publishSaved, publishedRecord, unpublish as unpublishEntry } from './lib/publishing'
import { PublishDialog, ShareOnly, type Fields } from './components/PublishDialog'
import { ShareExtrasContext } from './components/shareExtras'
import type { ReelHooks } from './components/VideoShareRow'
import { Thumbs } from './components/Thumbs'
import { HomeBand, HomeIntro } from './components/HomeBand'
import { HomePage } from './components/HomePage'
import { Overview } from './components/Overview'
import { overviewFor } from './lib/overview'
import { overviewWords } from './lib/i18n/overview'
import { chordNote, linerFor } from './lib/liner'
import { useSongNotes } from './lib/notes/useNotes'
import { displayedReading, existingAlt, findReadings } from './lib/readings'
import { readingLine } from './lib/readings.words'
import { atInAddress, galleryInAddress, guessNames, openEntry, publish as publishToGallery } from './lib/gallery'
import { findVoicings } from './lib/voicing'
import { analyseSong } from './lib/analysis'
import { findAmbiguousSpans } from './lib/ambiguity'
import { identifySong, loadIdentify } from './lib/identifyLazy'
import { AudioEngine, stackPitches } from './lib/audio'
import { SectionLoop, TEMPO_DEFAULT, nextInLoop } from './lib/loop'
import { CAPO_MAX, TRANSPOSE_MAX, TRANSPOSE_MIN, shapeKey, transposeCentre, transposeSheet } from './lib/transpose'

/** Pitch classes in the spelling the audio engine parses. */
const ANALYSED_OWN = 'harmony.analysed.v1'
const PITCHES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
import { findMoments } from './lib/interest'
import { songFacts, summarise } from './lib/summary'
import { keepAwake, recallScroll, rememberScroll } from './lib/fullscreen'
import { useFullscreen } from './state/fullscreen'
import { SheetView } from './components/SheetView'
import { diatonicChords, markUsed } from './lib/palette'
import { canonicalise } from './lib/numerals'
/*
  The corpus of progressions (118 KB of JSON) and the finder that searches
  it are their own chunk (phase 82's bundle budget): nothing on first paint
  needs them. The count in the drawer reads 0 until they arrive.
*/
type MovesLib = typeof import('./lib/moves')
/**
 * Where the phone's back arrow goes (owner, 2026-10-04: on the home page it
 * reloaded the page and looked dead). A gallery song goes to the gallery; a
 * page reached from another Distonic page goes back to it; anything else
 * has no arrow.
 */
function phoneBack(galleryId: string | null): string | null {
  if (galleryId) return '/g'
  try {
    const ref = document.referrer ? new URL(document.referrer) : null
    if (ref && ref.origin === location.origin && ref.pathname + ref.hash !== location.pathname + location.hash && history.length > 1) return ref.href
  } catch {
    // An unreadable referrer: no arrow.
  }
  return null
}

/** Phase 91, block 5: the chord sheet below 1024px, a chunk of its own. */
/** Chord flight (flag `flight`): its own chunk, and three.js a further one, fetched only when the view is chosen. */
const ChordFlight = lazy(() => import('./components/ChordFlight').then((m) => ({ default: m.ChordFlight })))
type FlightTransport = import('./components/ChordFlight').FlightTransport
const SheetForChord = lazy(() => import('./components/mobile/ChordSheet'))
const MoveFinder = lazy(() => import('./components/MoveFinder').then((m) => ({ default: m.MoveFinder })))
import { markPivots } from './lib/pivot'
import { centreForSection, detectKey, detectKeys } from './lib/key'
import { flattenChords, isChordLine, parseSong } from './lib/parser'
import { SAMPLES } from './lib/samples'
import { UNNAMED, titleFor } from './lib/title'
import {
  anchorForChord,
  anchorForSection,
  resolveNotes,
} from './lib/notes'
import {
  fingerprint,
  explicitSave,
  rememberSong,
  songKeyFor,
  saveSong as storeSong,
  updateSong,
  rememberOpened,
  lastOpened,
  loadSongs as loadSongsNow,
  type StoredSong,
} from './lib/storage'
import { MODES, type ModeName, type TonalCentre } from './lib/types'
import type { PaletteChord } from './lib/palette'
import { Note } from 'tonal'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())


export default function App() {
  const { t, locale } = useLocale()
  const chordName = useChordName()
  const [sheet, setSheet] = useState('')
  const [submitted, setSubmitted] = useState('')
  /*
    Whether the person has done anything yet (R12). The landing song arrives
    over the network; if they have typed, pasted or opened something in the
    meantime, it is theirs now and the example is dropped on arrival.
  */
  const touched = useRef(false)
  const [collapsed, setCollapsed] = useState(false)
  /** The landing page's song is on screen: a worked example, not the visitor's. */
  const [demo, setDemo] = useState(false)
  const [homeDismissed, setHomeDismissed] = useState(false)
  /** Has this browser analysed a song of its own? The example's paste invitation shows only until then (B1). */
  const [analysedOwn, setAnalysedOwn] = useState(() => {
    try {
      return localStorage.getItem(ANALYSED_OWN) === '1'
    } catch {
      return false
    }
  })
  /** A gallery entry is on screen (phase 71): chords only, shown, not kept. */
  const [galleryId, setGalleryId] = useState<string | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  /*
    A save the browser refused (R08). Held until a retry succeeds or the
    person dismisses it; the edit itself is still in memory, which is why
    retry has something to write and export has something to give.
  */
  const [persistFailed, setPersistFailed] = useState<Persisted | null>(null)
  /*
    Stored values that could not be read (R09): set aside by the schema
    layer, offered here for export as raw JSON, never rewritten. Nothing
    is lost by being unreadable today.
  */
  const [unreadable, setUnreadable] = useState(() => recoverable())
  useEffect(() => {
    const refresh = () => setUnreadable(recoverable())
    window.addEventListener(RECOVERY_CHANGED, refresh)
    return () => window.removeEventListener(RECOVERY_CHANGED, refresh)
  }, [])
  const exportUnreadable = () => {
    const body = Object.fromEntries(unreadable.map((u) => [u.key, u.raw]))
    const blob = new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `distonic-unreadable-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    clearRecoverable()
  }
  useEffect(() => {
    const onFail = (e: Event) => setPersistFailed((e as CustomEvent<Persisted>).detail)
    window.addEventListener(PERSIST_FAILED, onFail)
    return () => window.removeEventListener(PERSIST_FAILED, onFail)
  }, [])
  /** The name a shown-not-kept song came with; the library has no row to carry it. */
  const [demoTitle, setDemoTitle] = useState<string | null>(null)
  /** Phase 82: the artist a shown-not-kept song came with, or was given in the toolbar before it was saved. */
  const [demoArtist, setDemoArtist] = useState<string>('')
  /** Phase 82: which publishing dialog is open (flags ui.save-dialog, ui.share). */
  const [publishing, setPublishing] = useState<'save' | 'share' | null>(null)
  /** Phase 82: a gallery page's own address, with share links (flag ui.share). */
  const [sharingId, setSharingId] = useState<string | null>(null)
  /** Gallery polish 2, C: the gallery song's liner notes as served, every language. */
  const [galleryLiner, setGalleryLiner] = useState<unknown>(null)
  /** Phase 82: the song just deleted, for ten seconds of Undo. */
  const [undo, setUndo] = useState<{ song: StoredSong; published: boolean } | null>(null)
  const lastSaved = useRef<StoredSong | null>(null)
  /** The landing effect runs before handleOpen exists; it reaches it through this. */
  const handleOpenRef = useRef<(s: StoredSong) => void>(() => {})
  const { prefs: savedPrefs, set: setPref } = usePreferences()
  /*
    A shared link that carries a flight (D493) opens on it, for this visit
    only: the visitor's own remembered display is not rewritten by someone
    else's link. Choosing any display ends the visit's override and is
    remembered as usual; changing the frame keeps it.
  */
  const [linkFlight, setLinkFlight] = useState<Prefs['flightFormat'] | null>(null)
  const prefs: Prefs = linkFlight ? { ...savedPrefs, sheet: false, flight: true, flightFormat: linkFlight } : savedPrefs
  /** Read by setView: one click on a display sets several prefs in a row, and only the first may end the override. */
  const linkFlightNow = useRef(linkFlight)
  linkFlightNow.current = linkFlight
  const setView = useCallback(
    <K extends 'sheet' | 'stack' | 'flight'>(key: K, value: Prefs[K]) => {
      const shown = linkFlightNow.current
      if (shown) {
        // What was on screen becomes the starting point the reader's choice changes.
        linkFlightNow.current = null
        setPref('sheet', false)
        setPref('flight', true)
        setPref('flightFormat', shown)
        setLinkFlight(null)
      }
      setPref(key, value)
    },
    [setPref],
  )
  const narrowQuery = useNarrow()
  /*
    Phase 91 (ui.mobile): under 640px the phone layout; 640–1023 the desktop
    layout with the chord panel as a bottom sheet. With the flag on, "narrow"
    means the phone band only — 640–767 is a small desktop now.
  */
  const mobile = flag('ui.mobile')
  const breakpoint = useBreak()
  const phone = mobile && breakpoint === 'phone'
  const tablet = mobile && breakpoint === 'tablet'
  const narrow = mobile ? phone : narrowQuery
  /** The phone's scrolling column: a scroll of it closes the chord sheet. */
  const [phoneScroller, setPhoneScroller] = useState<HTMLDivElement | null>(null)
  /** Block 2: the phone's scale strip, folded by default; the choice is kept per browser. */
  const [stripOpen, toggleStrip] = useScaleStrip()
  /** The owner, 2026-10-02: the right panel's width, dragged at its edge and kept per browser. */
  const [panelW, setPanelW] = usePanelWidth()
  const size = useSize()
  // Published so every component that draws a chord symbol can read it without
  // six more props carrying one bit between them.
  useEffect(
    () => setSolfegeChords(prefs.solfegeChords ?? usesSolfege(locale)),
    [prefs.solfegeChords, locale],
  )
  const {
    override: overrideOriginal,
    sections: keyOverridesOriginal,
    editing: editingSection,
    setOverride: setOverrideOriginal,
    edit: setEditingSection,
    pick: pickSectionKeyOriginal,
    reset: resetCorrections,
  } = useKeyCorrections()

  /*
    Transpose and capo (phase 73, C2). The sheet as pasted is the original;
    what is analysed and shown is the sounding sheet, the original moved by
    `transposeBy` semitones; a capo names the shapes, `capo` semitones below.
    Corrections are stored in the original's terms and moved on the way out
    and back, so a section corrected in D is still corrected after +2; notes
    are matched against the original's occurrences, which line up one for
    one with the sounding sheet's.
  */
  const [transposeBy, setTransposeBy] = useState(0)
  const [capo, setCapo] = useState(0)
  const override = useMemo(() => (overrideOriginal ? transposeCentre(overrideOriginal, transposeBy) : null), [overrideOriginal, transposeBy])
  const keyOverrides = useMemo(() => {
    const m = new Map<number, TonalCentre>()
    for (const [i, c] of keyOverridesOriginal) m.set(i, transposeCentre(c, transposeBy))
    return m
  }, [keyOverridesOriginal, transposeBy])
  const setOverride = useCallback((c: TonalCentre | null) => setOverrideOriginal(c ? transposeCentre(c, -transposeBy) : null), [setOverrideOriginal, transposeBy])
  const pickSectionKey = useCallback((index: number, c: TonalCentre | null) => pickSectionKeyOriginal(index, c ? transposeCentre(c, -transposeBy) : null), [pickSectionKeyOriginal, transposeBy])
  const {
    songs,
    currentId,
    notes,
    adopt: adoptSongs,
    open: openSongId,
    rename: renameSongTitle,
    remove: removeSong,
    reload: reloadLibrary,
    writeNote: putNoteInLibrary,
    removeNote,
  } = useLibrary()
  const {
    selected,
    preview,
    finding,
    select: setSelected,
    setPreview,
    setFinding,
    clear: clearSelection,
  } = useSelection()
  /*
    The drawer is a separate bit from the selection (song-view remodel).

    A song opens with its first chord selected — the piano has to show
    something, and an unlit keyboard is a picture of nothing. But selected is
    not the same as "I asked to read about this", and the old panel conflated
    them, which is why it was permanently open. Clicking a card, a pill, or
    pressing Enter is the ask.
  */
  const [drawerOpen, setDrawerOpen] = useState(false)
  const openDrawer = useCallback(() => {
    setDrawerOpen(true)
    markDrawerSeen()
    setHintSeen(true)
  }, [])
  const [hintSeen, setHintSeen] = useState(drawerSeen)

  /**
   * Sound is on from the start.
   *
   * It was opt-in on the theory that a tool which makes noise the moment you
   * open it is a tool you stop opening — but nothing here makes noise on its
   * own: it only sounds a chord you clicked. Waiting behind a toggle meant the
   * feature was mostly never found. The engine still constructs no AudioContext
   * until the first `play()`, which is always inside a click, so this does not
   * trip the browser's autoplay rules.
   */
  const audio = useRef<AudioEngine>(null)
  if (audio.current === null) {
    audio.current = new AudioEngine()
    audio.current.enable()
  }
  const [audioOn, setAudioOn] = useState(true)
  /*
    Phase 91, block 8: on a touch screen, unlock audio on the first touch,
    before any chord is scheduled — iOS otherwise swallows the first one.
    Desks (no touch points) are left exactly as they were.
  */
  useEffect(() => {
    const touch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window)
    if (!touch) return
    const events = ['touchend', 'pointerdown', 'keydown'] as const
    const off = () => events.forEach((e) => document.removeEventListener(e, on, true))
    const on = () => {
      audio.current?.unlock()
      off()
    }
    events.forEach((e) => document.addEventListener(e, on, true))
    return off
  }, [])
  const {
    railOpen,
    notesOpen,
    aboutOpen,
    menuOpen,
    toggleRail,
    toggleNotes,
    closeRail,
    closeNotes,
    setAboutOpen,
    setMenuOpen,
  } = usePanels()
  const voicingPitches = useRef<string[]>([])

  /*
    Section loop playback (phase 73, C1): the selected chord's section, one
    bar per chord, through the same engine as a click on a chord. Stopped
    whenever the song changes.
  */
  const loopRef = useRef<SectionLoop | null>(null)
  const [loopPlaying, setLoopPlaying] = useState(false)
  const [loopRepeat, setLoopRepeat] = useState(false)
  const [loopBpm, setLoopBpm] = useState(TEMPO_DEFAULT)
  /** The loop's current step, for the chord flight: which run, which bar, which chord, which next (PR 4 review). */
  const [loopStep, setLoopStep] = useState<FlightTransport | null>(null)
  const loopRun = useRef(0)
  const loopRepeatNow = useRef(loopRepeat)
  loopRepeatNow.current = loopRepeat
  if (loopRef.current === null) {
    loopRef.current = new SectionLoop({ play: (p) => audio.current?.play(p) })
    loopRef.current.onStop = () => {
      setLoopPlaying(false)
      setLoopStep(null)
    }
  }


  /*
    The keyboard, reading current state (R15). The handler is registered
    once; what it reads comes through refs, so Escape sees the editor as it
    is now and not as it was at mount. A dialog owns its own Escape and
    stops the event before it gets here.
  */
  const editorOpen = useRef(false)
  /*
    Live state for the one keyboard handler. It is registered once, so what it
    reads has to come through refs — otherwise every shortcut answers with the
    song as it was at mount.
  */
  const nav = useRef({ selected: null as number | null, count: 0, drawer: false })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const el = e.target as HTMLElement | null
      const typing = Boolean(el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.isContentEditable))
      /*
        Escape unwinds one layer at a time: the drawer, then the editor, then
        the selection. A popover has already answered for itself and stopped
        the event before it reaches here.
      */
      if (e.key === 'Escape') {
        if (nav.current.drawer) setDrawerOpen(false)
        else if (editorOpen.current) setCollapsed(true)
        else clearSelection()
        return
      }
      // Phase 82 (ui.save-dialog): Cmd/Ctrl+S opens Save, even from a field — it is what the keys mean everywhere.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 's' || e.key === 'S')) {
        if (saveShortcut.current) {
          e.preventDefault()
          saveShortcut.current()
        }
        return
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      /*
        The map, from the keyboard (song-view remodel). Arrows walk the song in
        playing order — which is what the cards are now in, so the shortcut and
        the layout finally agree — Enter reads about where you are, and Space
        sounds it.
      */
      const { selected: at, count } = nav.current
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && count > 0) {
        e.preventDefault()
        const step = e.key === 'ArrowRight' ? 1 : -1
        const next = at === null ? (step > 0 ? 0 : count - 1) : Math.min(count - 1, Math.max(0, at + step))
        setSelected(next)
        return
      }
      if (e.key === 'Enter' && at !== null) {
        e.preventDefault()
        openDrawer()
        return
      }
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault()
        audio.current?.play(voicingPitches.current)
        return
      }
      // P plays the shape on screen, so the neck can be read without a mouse
      // — unless a field has focus, where p is a letter.
      if (e.key === 'p' || e.key === 'P') {
        audio.current?.play(voicingPitches.current)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Each stage times itself (ADR-013); the report below picks the readings up.
  const sounding = useMemo(() => transposeSheet(submitted, transposeBy), [submitted, transposeBy])
  const song = useMemo(() => timed('parse', () => parseSong(sounding)), [sounding])
  const occurrences = useMemo(() => flattenChords(song), [song])
  /** The original's occurrences, for notes: same structure, same indices, the symbols the notes were anchored to. */
  const originalOccurrences = useMemo(() => (transposeBy === 0 ? occurrences : flattenChords(parseSong(submitted))), [submitted, transposeBy, occurrences])
  const empty = occurrences.length === 0
  editorOpen.current = !collapsed && !empty
  // A manual override does not pin every section — it replaces the home key
  // and the sections are re-derived against it, so correcting the detector
  // does not also throw away its reading of a modulation.
  const detected = useMemo(() => timed('detect', () => detectKeys(occurrences)), [occurrences])
  /*
    The effective keys (R06). A hand-set home carries a tonic *and a mode*;
    the detector used to be re-run pinned to the tonic only, so its sections
    came back in whatever mode it preferred — the chords were read against
    that while the heading said something else — and, pinned, it could no
    longer see a real modulation at all. Now detection runs once, unprimed,
    and the override is the home: every section that is not a modulation
    of its own takes it, so labels, numerals, colours and explanations all
    read against the same centre; a section that genuinely moves keeps its
    detected centre.
  */
  const keys = useMemo(() => {
    if (!override) return detected
    return {
      ...detected,
      home: override,
      sections: detected.sections.map((s) => (s.isModulation ? s : { ...s, centre: override })),
    }
  }, [detected, override])
  const centre = keys.home
  const sectionCentre = useMemo(
    () => (o: { sectionIndex: number }) =>
      keyOverrides.get(o.sectionIndex) ?? centreForSection(keys, o.sectionIndex),
    [keys, keyOverrides],
  )
  const sectionNames = useMemo(() => song.sections.map((x) => x.name), [song])
  const learnFilter = useMemo(() => learnFilterInAddress(), [])
  const chords = useMemo(
    () => timed('analyse', () => markPivots(analyseSong(occurrences, sectionCentre))),
    [occurrences, sectionCentre],
  )
  // Spans the music itself holds in two keys — distinct from the detector
  // being unsure, which the header panel reports separately.
  const ambiguous = useMemo(
    () => findAmbiguousSpans(occurrences, (w) => ({ candidates: detectKey(w).all })),
    [occurrences],
  )
  const detection = keys.global

  /*
    One record per paste, once the stages above have run for it (ADR-013).
    Keyed on the paste, not on the analysis, so correcting the key by hand
    does not report the same sheet again. A profile and the timings, never
    the sheet (Stage A).
  */
  const sheetProfile = useMemo(() => profile(submitted, song, occurrences.map((o) => o.symbol)), [submitted, song, occurrences])
  useEffect(() => {
    if (!submitted.trim()) return
    reportAnalysis({
      profile: sheetProfile,
      timings: takeTimings(),
      key: empty ? null : `${keys.home.tonic} ${keys.home.mode}`,
      confidence: empty ? null : detection.confidence,
      locale,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted])

  /** What the ribbon shows: detection, with any hand-set section overriding it. */
  const shownKeys = useMemo(
    () => ({
      ...keys,
      sections: keys.sections.map((s) =>
        keyOverrides.has(s.sectionIndex)
          ? { ...s, centre: keyOverrides.get(s.sectionIndex)!, isModulation: false }
          : s,
      ),
    }),
    [keys, keyOverrides],
  )
  const moments = useMemo(() => findMoments(chords, ambiguous), [chords, ambiguous])
  /*
    Phase 82, block 7: another way to hear it. Additive — the key, the
    numerals and the relationships above are untouched — and each rule has
    its own flag, on only if it passed the held-out false-alarm budget.
  */
  const shownReading = useMemo(() => {
    if (!flag('readings') || empty) return null
    const found = findReadings(chords, keys, sectionNames, { override: override !== null, enabled: { r1: flag('readings.r1'), r2: flag('readings.r2'), r3: flag('readings.r3') } })
    return displayedReading(found, existingAlt(keys), ambiguous)
  }, [chords, keys, sectionNames, override, ambiguous, empty])
  const readingForPopover = useMemo(
    () => (shownReading?.kind === 'reading' ? { text: readingLine(shownReading.reading, locale, prefs.explainLevel as 1 | 2 | 3), rule: shownReading.reading.rule, concept: shownReading.reading.concept } : null),
    [shownReading, locale, prefs.explainLevel],
  )
  /** The whole song in a paragraph: key, shape, and what is worth a look. */
  /*
    `locale` is a dependency even though `summarise` does not take it: it reads
    the current language internally, so without it here the brief stays frozen
    in whatever language it was first built in. Which is exactly what it did.
  */
  const brief = useMemo(
    () => summarise(songFacts(chords, keys, moments)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chords, keys, moments, locale],
  )
  /*
    What the engine's findings are called (phase 75's registry), read here so
    both the key popover and the drawer say the same thing about the same
    chord. The badge row that used to carry this is gone: it was a full-width
    strip announcing one fact that, once read, never changed.
  */
  const detections = useMemo(() => detectConcepts(chords, sectionNames), [chords, sectionNames])
  const songTrick = useMemo(() => badgeFor(detections)?.concept ?? null, [detections])
  /** Gallery polish, block 1: the song at a glance, always on screen; the ⓘ popover retires with it. */
  const overview = useMemo(() => (flag('overview') && !empty ? overviewFor(chords, keys, detections, moments) : null), [chords, keys, detections, moments, empty])
  /*
    Song-notes pilot (C6): notes written from the chart — the gallery's cached
    set when the server sent one for this chart, else written here, which is
    also every private song's path. The chart as it sounds, so a transposed
    view gets notes about the chords on screen. Other languages (phase 92)
    behind their own flag, written here in the visitor's language.
  */
  const songNotes = useSongNotes(
    flag('notes') && (locale === 'en' || flag('notes.i18n')) && !empty,
    sounding,
    override ? `${override.tonic} ${override.mode}` : null,
    galleryId && demo && transposeBy === 0 ? galleryLiner : null,
    locale,
    prefs.solfegeChords ?? usesSolfege(locale),
  )
  const conceptsAt = useCallback(
    (ordinal: number | null): ConceptId[] => {
      if (ordinal === null) return []
      const here = [...new Set(detections.filter((d) => d.ordinal === ordinal).map((d) => d.concept))]
      // Nothing at this chord: the song's own trick is still the useful answer
      // to "what should I take away from this", which is what the tab is for.
      return here.length > 0 ? here : songTrick ? [songTrick] : []
    },
    [detections, songTrick],
  )

  const selectedChord = selected === null ? null : (chords[selected] ?? null)
  /*
    Gallery polish 2, A: the song's chords from outside the key, beside the
    key's own in the strip — every one, in playing order. A click sounds it
    and goes to where the song first plays it, like a diatonic pill.
  */
  const outsidePills = useMemo(() => {
    if (!flag('strip.outside') || empty) return undefined
    const seen = new Map<string, number>()
    chords.forEach((c, i) => {
      if (!c.isDiatonic && !seen.has(c.symbol)) seen.set(c.symbol, i)
    })
    return [...seen].map(([symbol, i]) => ({
      symbol,
      numeral: chords[i].romanNumeral,
      active: selectedChord?.symbol === symbol,
      onPick: () => {
        audio.current?.play(stackPitches(chords[i].notes))
        setSelected(i)
        openDrawer()
      },
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chords, empty, selectedChord])
  /** The section the transport plays: the selected chord's, else the first. */
  const loopSectionIndex = selectedChord?.occurrence.sectionIndex ?? chords[0]?.occurrence.sectionIndex ?? 0

  /** The chords the section's key offers, marked with the ones it plays. */
  const paletteCentre = selectedChord
    ? sectionCentre(selectedChord.occurrence)
    : centre
  const palette = useMemo(
    () =>
      markUsed(
        diatonicChords(paletteCentre),
        chords
          .filter(
            (c) =>
              !selectedChord ||
              c.occurrence.sectionIndex === selectedChord.occurrence.sectionIndex,
          )
          .map((c) => c.root),
      ),
    [paletteCentre, chords, selectedChord],
  )

  /**
   * What notes attach to. Derived the same way storage groups versions, so a
   * note written on one save of a song is still there on the next.
   */
  // The song index arrives as its own chunk (see lib/identifyLazy.ts); the key
  // below is recomputed once it lands so a corpus song gets its name.
  const [identifyReady, setIdentifyReady] = useState(false)
  useEffect(() => {
    void loadIdentify().then(() => setIdentifyReady(true))
  }, [])

  const songKey = useMemo(() => {
    const trimmed = submitted.trim()
    if (!trimmed) return null
    const print = fingerprint(trimmed)
    const stored =
      songs.find((s) => s.id === currentId) ?? songs.find((s) => fingerprint(s.sheet) === print)
    if (stored) return stored.songKey ?? fingerprint(stored.sheet)
    const named = identifySong(occurrences.map((o) => o.symbol))
    if (named) return `id:${named.title.toLowerCase()}`
    // An edited sheet is still the same song, so its notes still belong to it.
    return songKeyFor(occurrences.map((o) => o.symbol), songs, print)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted, songs, currentId, occurrences, identifyReady])

  const songTitle = useMemo(
    () =>
      songs.find((s) => s.id === currentId)?.title ||
      demoTitle ||
      song.title ||
      titleFor(submitted) ||
      'Untitled sheet',
    [songs, currentId, demoTitle, song.title, submitted],
  )

  /**
   * Notes re-attach themselves to the sheet on every parse: they remember the
   * chords around them, not a position, so inserting a verse moves them rather
   * than orphaning them. See lib/notes.ts.
   */
  const resolved = useMemo(
    () => resolveNotes(notes.filter((n) => n.songKey === songKey), originalOccurrences),
    [notes, songKey, originalOccurrences],
  )
  const chordNotes = useMemo(
    () =>
      new Map(
        resolved
          .filter((r) => r.anchor.kind === 'chord' && r.index !== null)
          .map((r) => [r.index!, r.text] as const),
      ),
    [resolved],
  )
  const sectionNotes = useMemo(
    () =>
      new Map(
        resolved
          .filter((r) => r.anchor.kind === 'section' && r.index !== null)
          .map((r) => [r.index!, r.text] as const),
      ),
    [resolved],
  )

  /**
   * The song as canonical numerals — the form the corpus is searched in. A
   * ii-V-I in F and one in Bb are the same three symbols here, which is why
   * matching is transposition-invariant without the search doing any work.
   */
  const numerals = useMemo(
    () => canonicalise(chords.map((c) => c.romanNumeral)),
    [chords],
  )
  /** The move around the selected chord: into it and out of it. */
  const moveStart = selected === null ? 0 : Math.max(0, Math.min(selected - 1, chords.length - 3))
  const [movesLib, setMovesLib] = useState<MovesLib | null>(null)
  useEffect(() => {
    if (selected === null || movesLib) return
    let live = true
    void import('./lib/moves').then((m) => live && setMovesLib(m))
    return () => {
      live = false
    }
  }, [selected, movesLib])
  const elsewhere = useMemo(
    () =>
      selected === null || chords.length < 3 || !movesLib
        ? 0
        : movesLib.countMoves({ context: numerals, start: moveStart, length: 3 }),
    [numerals, moveStart, selected, chords.length, movesLib],
  )

  const writeNote = useCallback(
    (kind: 'chord' | 'section', at: number, text: string) => {
      if (!songKey) return
      const existing = resolved.find((r) => r.anchor.kind === kind && r.index === at)
      const anchor =
        kind === 'chord' ? anchorForChord(occurrences, at) : anchorForSection(occurrences, at)
      putNoteInLibrary(songKey, songTitle, anchor, text, existing?.id)
    },
    [songKey, songTitle, occurrences, resolved],
  )

  /**
   * Analyse a sheet: what the Analyse button does, and what opening a shared
   * link does with the song it carries. `centre` is a hand-set key that came
   * with a link; `title` the name it was shared under.
   */
  const submit = useCallback(
    (text: string, opts: { centre?: TonalCentre; title?: string; artist?: string; keep?: boolean } = {}) => {
      setSubmitted(text)
      if (opts.keep !== false) touched.current = true
      // A different song: its corrections are its own (R07). Sections are
      // numbered per sheet, so a fix for "section 0" of one song is nonsense
      // for the next; the open section dialog goes with them.
      resetCorrections()
      loopRef.current?.stop()
      setTransposeBy(0)
      setCapo(0)
      setDemo(opts.keep === false)
      setDemoTitle(opts.keep === false ? (opts.title ?? null) : null)
      setDemoArtist(opts.artist ?? '')
      // Land on the first chord rather than an empty panel — everything the tool
      // knows lives in that panel. Not on a phone, though: there the panel is
      // the whole screen, so preselecting would hide the song behind it the
      // instant you pressed Analyse.
      setSelected(narrow ? null : 0)
      setDrawerOpen(false)
      setOverride(opts.centre ?? null)
      setCollapsed(true)
      // Kept without being asked. Losing a song because you forgot to press Save
      // is not a mistake worth being able to make. The landing page's song is
      // the one exception: shown, not kept.
      if (opts.keep === false) return
      // A song of the visitor's own (B1): the paste invitation on the example has done its job.
      try {
        localStorage.setItem(ANALYSED_OWN, '1')
      } catch {
        /* private mode: the invitation simply stays */
      }
      setAnalysedOwn(true)
      const symbols = flattenChords(parseSong(text)).map((o) => o.symbol)
      const named = identifySong(symbols)
      // Only two things can name a song for certain: the sheet declaring its own
      // title, and a corpus match. Anything else is a guess, and a guess sitting
      // in the library under a name you do not recognise is worse than Unnamed.
      const kept = rememberSong(
        text,
        opts.title ?? named?.title ?? parseSong(text).title ?? UNNAMED,
        undefined,
        named ? `id:${named.title.toLowerCase()}` : undefined,
        named ? { source: named.source, confidence: named.confidence } : undefined,
        symbols,
      )
      adoptSongs(kept)
      rememberOpened(kept[0]?.id ?? null)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [narrow],
  )
  const analyse = useCallback(() => submit(sheet), [submit, sheet])

  /*
    A shared link. The song is in the fragment, which the server never saw;
    it is opened the way a paste is — analysed, kept — and the address bar is
    left as it is: the app never writes to it (D32, still).
  */
  useEffect(() => {
    const found = sharedInAddress()
    const entry = galleryInAddress()
    let cancelled = false
    if (entry) {
      /*
        A gallery page (phase 71): the entry's chords, opened the way the
        landing song is — analysed and on screen, not kept — with a banner
        saying it is chords only and the words are the visitor's to paste.
      */
      void openEntry(entry).then((opened) => {
        if (cancelled || !opened) return
        setGalleryId(entry)
        setGalleryLiner(opened.liner ?? null)
        // A gallery link shared with its flight (D493): open on it, for this visit.
        const asked = flightInAddress()
        if (asked && flag('flight')) {
          setLinkFlight(asked.format)
          setLoopBpm(asked.bpm)
        }
        setSheet(opened.sheet)
        submit(opened.sheet, { centre: opened.centre ?? undefined, title: opened.title, artist: opened.artist ?? '', keep: false })
        // A deep link from a concept page (phase 75): land on the chord where it happens.
        const at = atInAddress()
        if (at !== null) {
          setSelected(at)
          // Landed from a concept page's "real songs" list: the reader asked to
          // see this chord, so the drawer opens with it. Not on a phone, where
          // the drawer is the whole screen and would hide the song on arrival.
          if (!narrow) openDrawer()
        }
      })
    } else if (found) {
      // Kept on open, so it waits for the song index: a shared corpus song is named.
      void Promise.all([openShared(found), loadIdentify()]).then(([shared]) => {
        if (cancelled || !shared) return
        if (shared.flight && flag('flight')) {
          setLinkFlight(shared.flight.format)
          setLoopBpm(shared.flight.bpm)
        }
        setSheet(shared.sheet)
        submit(shared.sheet, { centre: shared.centre, title: shared.title })
      })
    } else {
      /*
        No song in the address: the landing page. Open the owner's song as
        a worked example (D368) — analysed and on screen, not kept — so the
        first thing anyone sees is what the app does. If it cannot be
        fetched, the empty screen is what it always was; if the visitor got
        there first, the example is not shown at all (R12).
      */
      /*
        Phase 82 (ui.toolbar): the song you last had open comes back, by its
        remembered id — not whichever was saved last. Block 6 (home): the
        worked example is a bundled chords-only chart, no request.
      */
      const last = flag('ui.toolbar') ? lastOpened() : null
      const lastSong = last ? loadSongsNow().find((s) => s.id === last) : undefined
      if (lastSong) {
        handleOpenRef.current(lastSong)
      } else if (flag('home')) {
        setSheet(WORKED_EXAMPLE.sheet)
        submit(WORKED_EXAMPLE.sheet, { title: WORKED_EXAMPLE.title, artist: WORKED_EXAMPLE.artist, keep: false })
      } else
      void openShared(LANDING).then((shared) => {
        if (cancelled || !shared || touched.current) return
        setSheet(shared.sheet)
        submit(shared.sheet, { centre: shared.centre, title: shared.title, keep: false })
      })
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const clear = useCallback(() => {
    setSheet('')
    setSubmitted('')
    setSelected(null)
    setDrawerOpen(false)
    resetCorrections()
    openSongId(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** "+ New song" (header redesign): a clean sheet and the editor open. The worked example steps aside. */
  const newSong = useCallback(() => {
    touched.current = true
    clear()
    setDemo(false)
    setDemoTitle(null)
    setDemoArtist('')
    setGalleryId(null)
    setCollapsed(false)
    rememberOpened(null)
  }, [clear])

  /** "Save version": keep another copy of the chords on screen under the same name, without asking. */
  const saveVersion = useCallback(() => {
    const current = songs.find((s) => s.id === currentId)?.title ?? song.title ?? titleFor(submitted) ?? UNNAMED
    const named = identifySong(occurrences.map((o) => o.symbol))
    const next = explicitSave(
      submitted,
      current,
      override ? { tonic: override.tonic, mode: override.mode } : undefined,
      named ? `id:${named.title.toLowerCase()}` : undefined,
      named ? { source: named.source, confidence: named.confidence } : undefined,
      occurrences.map((o) => o.symbol),
    )
    adoptSongs(next)
  }, [songs, currentId, song.title, submitted, occurrences, override])

  /** Save asks for the name; the guess is only ever the pre-fill. */
  const [naming, setNaming] = useState<string | null>(null)
  const askToSave = useCallback(() => {
    const current = songs.find((s) => s.id === currentId)?.title
    setNaming(
      current && current !== UNNAMED ? current : (song.title ?? titleFor(submitted) ?? ''),
    )
  }, [songs, currentId, song.title, submitted])

  const handleSave = useCallback(
    (chosen: string) => {
    const named = identifySong(occurrences.map((o) => o.symbol))
    const next = explicitSave(
      submitted,
      chosen.trim() || UNNAMED,
      override ? { tonic: override.tonic, mode: override.mode } : undefined,
      named ? `id:${named.title.toLowerCase()}` : undefined,
      named ? { source: named.source, confidence: named.confidence } : undefined,
      occurrences.map((o) => o.symbol),
    )
    adoptSongs(next)
    setNaming(null)
    },
    [occurrences, override, submitted],
  )

  const handleOpen = useCallback((s: StoredSong) => {
    touched.current = true
    setSheet(s.sheet)
    setSubmitted(s.sheet)
    resetCorrections() // the saved song's own home key is restored just below; section fixes were the last song's (R07)
    setDemo(false)
    setDemoTitle(null)
    setDemoArtist('')
    setGalleryId(null)
    openSongId(s.id)
    rememberOpened(s.id)
    setSelected(narrow ? null : 0)
    setDrawerOpen(false)
    setCollapsed(true)
    setOverride(
      s.centre && MODES.includes(s.centre.mode as ModeName)
        ? { tonic: s.centre.tonic, mode: s.centre.mode as ModeName }
        : null,
    )
  }, [narrow])
  handleOpenRef.current = handleOpen

  // ------------------------------------------------ phase 82: the toolbar ---
  const words = publishStrings(locale)
  const current = songs.find((s) => s.id === currentId) ?? null
  const isPlaceholderName = (t: string | null | undefined) => !t || t === UNNAMED || t === 'Untitled sheet'
  /** What the toolbar calls the song: a real name or nothing — never "Untitled". */
  const barTitle = current ? (isPlaceholderName(current.title) ? '' : current.title) : isPlaceholderName(demoTitle) ? (song.title ?? '') : (demoTitle ?? '')
  const barArtist = current ? (current.artist ?? '') : demoArtist
  // A name the sheet itself suggests, or nothing: titleFor falls back to the opening chords, which are not a name.
  const guessedTitle = titleFor(submitted) ?? ''
  const guessed = guessNames(guessedTitle && !isChordLine(guessedTitle) && !/^[A-G][#b]?\S*(\s+[A-G][#b]?\S*)*$/.test(guessedTitle) ? guessedTitle : '')

  const renameFromBar = useCallback(
    (title: string, artist: string) => {
      if (current) {
        if (title && title !== current.title) renameSongTitle(current.id, title)
        if (artist !== (current.artist ?? '')) updateSong(current.id, { artist })
        reloadLibrary()
      } else {
        setDemoTitle(title || null)
        setDemoArtist(artist)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current],
  )

  const submitPublish = useCallback(
    async (f: Fields) => {
      const symbols = occurrences.map((o) => o.symbol)
      const named = identifySong(symbols)
      const out = await saveAndPublish({
        sheet: submitted,
        title: f.title,
        artist: f.artist,
        centre: override,
        songKey: named ? `id:${named.title.toLowerCase()}` : undefined,
        identified: named ? { source: named.source, confidence: named.confidence } : undefined,
        publish: f.publish,
        remixOf: demo && galleryId ? galleryId : undefined,
      })
      lastSaved.current = out.saved
      reloadLibrary()
      openSongId(out.saved.id)
      rememberOpened(out.saved.id)
      touched.current = true
      setDemo(false)
      setDemoTitle(null)
      setDemoArtist('')
      setGalleryId(null)
      return out.publish
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [occurrences, submitted, override, demo, galleryId],
  )
  const publishAgain = useCallback(
    async (f: Fields, asNewVersion: boolean) => {
      const saved = lastSaved.current ?? current
      if (!saved) return { kind: 'failed' as const }
      const r = await publishSaved(loadSongsNow().find((s) => s.id === saved.id) ?? saved, { title: f.title, artist: f.artist, centre: override, asNewVersion })
      reloadLibrary()
      return r
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current, override],
  )
  /** Thumbs (block 4): on a gallery page, and on your own song once it is published. */
  const thumbsFor = galleryId && demo ? galleryId : current?.galleryEntryId && current.publishState !== 'none' ? current.galleryEntryId : null
  const unpublishCurrent = useCallback(async () => {
    const saved = lastSaved.current ?? current
    if (!saved) return false
    const ok = await unpublishEntry(loadSongsNow().find((s) => s.id === saved.id) ?? saved)
    reloadLibrary()
    return ok
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  const openSave = useCallback(() => {
    if (flag('ui.save-dialog')) setPublishing('save')
    else askToSave()
  }, [askToSave])
  const saveShortcut = useRef<(() => void) | null>(null)
  saveShortcut.current = flag('ui.save-dialog') && !empty ? () => setPublishing('save') : null

  const deleteCurrent = useCallback(() => {
    if (!current) return
    const published = Boolean(publishedRecord(current, songs)?.galleryEntryId)
    removeSong(current.id)
    clear()
    rememberOpened(null)
    setUndo({ song: current, published })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, songs])
  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), 10_000)
    return () => clearTimeout(t)
  }, [undo])
  const undoDelete = useCallback(() => {
    if (!undo) return
    storeSong(undo.song)
    reloadLibrary()
    handleOpen(undo.song)
    setUndo(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undo, handleOpen])

  /** An example card on the front page (block 6): shown, not kept, like the worked example. */
  const openExample = useCallback(
    (e: Example) => {
      touched.current = true
      setGalleryId(null)
      openSongId(null)
      setSheet(e.sheet)
      submit(e.sheet, { title: e.title, artist: e.artist, keep: false })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [submit],
  )

  /**
   * Full screen. Chrome off, type up, screen awake.
   *
   * A different posture, not a different app: same components, one scale
   * factor and a lot of chrome hidden. Only where there is a song — filling
   * the screen with an empty paste box would hide the paste box.
   */
  const fullscreen = useFullscreen()
  const stand = fullscreen.on && !empty

  useEffect(() => {
    if (!stand) return
    return keepAwake()
  }, [stand])

  /*
    You are mid-song and the connection drops. Coming back to the top of the
    sheet is the difference between a tool on a stand and a tool you put down.
  */
  const scroller = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!stand || empty) return
    const el = scroller.current
    if (!el) return
    el.scrollTop = recallScroll()
    let queued = 0
    const onScroll = () => {
      cancelAnimationFrame(queued)
      queued = requestAnimationFrame(() => rememberScroll(el.scrollTop))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(queued)
      el.removeEventListener('scroll', onScroll)
    }
  }, [stand, empty, submitted])

  /**
   * Select a chord and sound it.
   *
   * One function for the card, the pill and the arrow keys, because they are
   * three ways of asking the same question and had drifted into three
   * slightly different answers.
   */
  const pick = useCallback(
    (i: number) => {
      setSelected(i)
      if (audio.current?.enabled) {
        const v = findVoicings(tuningById(prefs.tuningId), chords[i]?.notes ?? [])[0]
        if (v) audio.current.play(v.pitches)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chords, prefs.tuningId],
  )

  /*
    Phase 89, flag stack_view: the stack view, in place of the chord map when
    chosen, and on a gallery page under the overview. A row plays the notes it
    shows (not the guitar voicing the map plays), a square plays its note.
  */
  /** Chord flight in place of the map (flag `flight`); the sheet still wins, and the flight wins over the stack. */
  const flightOn = flag('flight') && prefs.flight && !prefs.sheet
  const stackOn = flag('stack_view') && prefs.stack && !prefs.sheet && !flightOn
  const stackShown = flag('stack_view') && !flag('ui.map-views') && (stackOn || !!galleryId)
  const stackData = useMemo(
    () => (stackShown ? stackSections(chords, sectionNames, (i) => centreForSection(shownKeys, i)) : []),
    [stackShown, chords, sectionNames, shownKeys],
  )
  const playStackRow = useCallback((i: number, pitches: string[]) => {
    setSelected(i)
    audio.current?.play(pitches)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const playStackNote = useCallback((pitch: string) => audio.current?.play([pitch]), [])
  // Phase 90: the stack reads against the one piano (C3–B4), so it is voiced inside it.
  const mvStack = flag('ui.map-views') && prefs.stack && !prefs.sheet && !narrow && !flightOn
  /** Phase 91, block 7: a phone gets the stack too, folded to one octave. */
  const phoneStack = flag('ui.map-views') && phone && prefs.stack && !prefs.sheet && !flightOn
  const flightSymbols = useMemo(() => chords.map((c) => c.symbol), [chords])
  const flightId = galleryId ?? currentId ?? `sheet:${flightSymbols.length}:${flightSymbols.slice(0, 12).join(' ')}`
  /** What a private link carries: with flag `flight`, the flight to open on, in this frame and at this pace (D493). */
  const sendFlight: SharedFlight | undefined = flag('flight') ? { format: prefs.flightFormat, bpm: loopBpm } : undefined
  const shareBody: Shared = { sheet: submitted, title: songTitle, centre: override ?? undefined, flight: sendFlight }
  /*
    Video + link (flag flight.video, D493): the song's flight as a reel with
    its chords strummed, made on this device. Every module it needs, and
    Mediabunny, is fetched when the first reel is asked for.
  */
  const reelHooks: ReelHooks | undefined =
    flag('flight') && flag('flight.video') && reelSupported() && flightSymbols.length > 0
      ? {
          make: async (onProgress, signal) => {
            const [reel, labels, words, tl] = await Promise.all([import('./lib/flight/reel'), import('./lib/flight/labels'), import('./lib/i18n/flight'), import('./lib/flight/timeline')])
            const timeline = tl.timelineFromSymbols(flightId, flightSymbols, { bpm: loopBpm })
            const made = await reel.makeReel({
              timeline,
              format: prefs.flightFormat,
              pitches: chords.map((c) => (c.notes.length > 0 ? stackPitches(c.notes) : null)),
              labels: labels.flightLabels(locale, chordName, words.flightStrings(locale).unknown),
              title: songTitle === UNNAMED ? '' : songTitle,
              site: 'distonic.app',
              onProgress,
              signal,
            })
            return made.ok ? { ok: true, file: made.file, seconds: reel.planReel(timeline, prefs.flightFormat)?.seconds ?? 0 } : made
          },
          share: (file, url) => shareReel(file, url, `${songTitle} — Distonic`),
        }
      : undefined
  /** The gallery share panels' additions: the flight the link opens on, and the reel. */
  const shareExtras = { flight: sendFlight, reel: reelHooks }
  const flightView = flightOn ? (
    <Suspense fallback={<div className="mx-auto aspect-[9/16] w-full max-w-[320px] animate-pulse rounded-xl bg-[#070c15]" data-flight-loading />}>
      <ChordFlight
        songId={flightId}
        symbols={flightSymbols}
        selected={selected}
        onSelect={setSelected}
        format={prefs.flightFormat}
        onFormat={(f) => (linkFlight ? setLinkFlight(f) : setPref('flightFormat', f))}
        bpm={loopBpm}
        onBpm={(b) => {
          setLoopBpm(b)
          loopRef.current?.setTempo(b)
        }}
        transport={loopPlaying ? loopStep : null}
      />
    </Suspense>
  ) : null
  /** Phase 91, 640–1023px: the piano takes the full width, except under the stack, whose rows read against its keys. */
  const pianoBare = tablet && !mvStack
  const [mvRef, keyW] = useKeyWidth(narrow, pianoBare ? 0 : GUTTER)
  const mvSections = useMemo(
    () => (mvStack || phoneStack ? stackSections(chords, sectionNames, (i) => centreForSection(shownKeys, i), PIANO) : []),
    [mvStack, phoneStack, chords, sectionNames, shownKeys],
  )
  const mvLit = useMemo(() => {
    const symbol = preview?.symbol ?? selectedChord?.symbol
    return symbol ? (voiceChord(symbol, null, PIANO)?.notes.map((n) => n.midi) ?? []) : []
  }, [preview, selectedChord])
  const mvInKey = useMemo(() => [...(scalePcs(paletteCentre.tonic, paletteCentre.mode) ?? [])], [paletteCentre])

  const stackView = (
    <StackView sections={stackData} selected={selected} compact={size === 'sm'} onPlayRow={playStackRow} onPlayNote={playStackNote} />
  )

  /** Play the section under the cursor — the strip's one green button. */
  const playSection = useCallback(() => {
    if (!audioOn) {
      setAudioOn(true)
      audio.current?.enable()
    }
    const inSection = chords
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => c.occurrence.sectionIndex === loopSectionIndex)
    const loop = loopRef.current!
    const run = ++loopRun.current
    let bar = 0
    loop.onStep = (k) => {
      setSelected(inSection[k]?.i ?? null)
      // Every bar, even the same chord again: the flight re-anchors on it. Next is where the loop goes — on, back to the top, or nowhere.
      const next = nextInLoop(inSection.map((x) => x.i), k, loopRepeatNow.current)
      if (inSection[k]) setLoopStep({ run, step: ++bar, index: inSection[k].i, next })
    }
    loop.start(inSection.map(({ c }) => stackPitches(c.notes)), { bpm: loopBpm, loop: loopRepeat })
    setLoopPlaying(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioOn, chords, loopSectionIndex, loopBpm, loopRepeat])

  /**
   * A pill clicked: go to that chord where the song plays it.
   *
   * A pill for a chord the song never uses has nowhere to go, so it sounds
   * and stays where it is — which is the honest answer, and the reason the
   * unused pills are grey.
   */
  const pickPaletteChord = useCallback(
    (c: PaletteChord) => {
      audio.current?.play(stackPitches(c.notes))
      const want = Note.chroma(c.notes[0])
      const inSection = selectedChord?.occurrence.sectionIndex
      const at =
        chords.findIndex(
          (x) => Note.chroma(x.root) === want && x.occurrence.sectionIndex === inSection,
        ) ?? -1
      const found = at >= 0 ? at : chords.findIndex((x) => Note.chroma(x.root) === want)
      if (found < 0) return
      setSelected(found)
      openDrawer()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chords, selectedChord],
  )

  /** The trick, soundable: the tonic, then the chord that does the interesting thing. */
  const hearTrick = useMemo(() => {
    const d = detections.length > 0 ? (badgeFor(detections) ?? null) : null
    const at = d ? chords[d.ordinal] : null
    if (!at) return null
    const tonic = diatonicChords(centre)[0]
    return {
      chord: at.symbol,
      tonic: tonic.symbol,
      play: () => {
        audio.current?.enable()
        audio.current?.play(stackPitches(tonic.notes))
        setTimeout(() => audio.current?.play(stackPitches(at.notes)), 850)
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detections, chords, centre])

  // Read by the one keyboard handler, which is registered once.
  /*
    From 900px the explanation is a rail of the stage, always on screen and
    showing the selected chord — a song opens with its first chord selected,
    so it opens explained (D395). Only a phone opens and closes it. There is
    nothing to close here, so Escape has one layer fewer to unwind. `stand`
    is full-screen mode, which has no room for a rail.
  */
  /*
    Phase 90 (ui.map-views): one layout for Map, Stack and Sheet — piano and
    chords on the left, the overview and the chord's explanation in a 300px
    panel on the right (below on a phone). The explanation is always docked
    there; the slide-over drawer is not used.
  */
  const mapViews = flag('ui.map-views')
  const docked = mapViews ? !stand && !empty : size !== 'sm' && !stand && !prefs.sheet && !empty
  nav.current = { selected, count: chords.length, drawer: drawerOpen && selectedChord !== null && !docked }

  const failedToParse = submitted.trim() !== '' && empty
  const drawerShown = drawerOpen && selectedChord !== null && !stand && !docked
  /** What the keyboard lights: a pill being pointed at wins over the selection. */
  const pianoNotes = preview ? preview.notes : (selectedChord?.notes ?? [])
  const pianoNonKey = preview ? [] : (selectedChord?.nonKeyNotes ?? [])
  const sectionName = song.sections[loopSectionIndex]?.name ?? ''

  /*
    The chord explanation. One element, two homes: the stage's rail from
    900px, the phone's sheet below that. `extra` is the only difference.
  */
  const explain = (extra: { inline: true; sheet?: { piano: React.ReactNode; narrow: boolean } } | { fullScreen: boolean; width: number }) =>
    selectedChord && (
      <ChordDrawer
        chord={selectedChord}
        centre={centre}
        home={keys.home}
        colourMode={prefs.colourMode}
        level={prefs.explainLevel as Level}
        tuningId={prefs.tuningId}
        capo={capo}
        onTuningChange={(id: string) => setPref('tuningId', id)}
        onClose={() => setDrawerOpen(false)}
        section={keys.sections.find((x) => x.sectionIndex === selectedChord.occurrence.sectionIndex)}
        sectionChords={chords.filter(
          (c) => c.occurrence.sectionIndex === selectedChord.occurrence.sectionIndex,
        )}
        next={selected === null ? undefined : chords[selected + 1]}
        prev={selected === null ? undefined : chords[selected - 1]}
        ambiguity={
          selected === null
            ? undefined
            : ambiguous.find((a) => selected >= a.startIndex && selected < a.endIndex)
        }
        onPlay={(pitches: string[]) => audio.current?.play(pitches)}
        onVoicingChange={(pitches: string[]) => {
          voicingPitches.current = pitches
        }}
        note={selected === null ? '' : (chordNotes.get(selected) ?? '')}
        onNote={(text: string) => {
          if (selected !== null) writeNote('chord', selected, text)
        }}
        sectionNote={sectionNotes.get(selectedChord.occurrence.sectionIndex) ?? ''}
        onSectionNote={(text: string) => {
          writeNote('section', selectedChord.occurrence.sectionIndex, text)
        }}
        showKeyDial={prefs.showKeyDial}
        concepts={conceptsAt(selected)}
        elsewhere={elsewhere}
        linerNote={!songNotes && flag('liner') && galleryId && demo ? chordNote(linerFor(galleryLiner, locale), selectedChord.symbol, selectedChord.occurrence.sectionName) : null}
        inPlace={songNotes ? (chordNote(songNotes, selectedChord.symbol, selectedChord.occurrence.sectionName)?.text ?? null) : null}
        onElsewhere={() => setFinding(moveStart)}
        {...extra}
      />
    )

  /** The overview, the gallery's votes: above the piano, or (phase 90) at the top of the panel. */
  const overviewTop =
    overview || (flag('votes') && thumbsFor) ? (
      <>
        {overview && (
          <Overview
            data={overview}
            reading={readingForPopover}
            hideOutside={flag('strip.outside')}
            liner={songNotes ?? (flag('liner') && galleryId && demo ? linerFor(galleryLiner, locale) : null)}
            moveSentence={songNotes && overview.move ? (chordNote(songNotes, overview.move.symbol, overview.move.section)?.text ?? null) : null}
            mobile={phone}
            aside={flag('votes') && thumbsFor && flag('thumbs.inline') ? <Thumbs key={thumbsFor} entryId={thumbsFor} inline /> : undefined}
          />
        )}
        {/* Small, and right after the song's overview (2026-09-28), not under the whole map. */}
        {flag('votes') && thumbsFor && !(overview && flag('thumbs.inline')) && <Thumbs key={thumbsFor} entryId={thumbsFor} />}
        {galleryId && stackShown && !stackOn && <div className="mt-4">{stackView}</div>}
      </>
    ) : undefined

  /** The key pill and its override menu: on the context strip, or (phase 91) under the phone's scale strip. */
  const keySlot = (
    <KeyOverride
      compact
      correct={<ReportWrong asRow chords={chords} keys={keys} detectedLabel={localKey(centre)} sheet={submitted} profile={sheetProfile} confidence={empty ? null : detection.confidence} />}
      detection={detection}
      centre={centre}
      confidence={override ? 1 : keys.homeConfidence}
      overridden={override !== null}
      onChange={setOverride}
      disagreements={keys.sections.filter((s) => s.passesDisagree)}
      hereCentre={
        selectedChord && !override &&
        keys.sections.find(
          (x) => x.sectionIndex === selectedChord.occurrence.sectionIndex,
        )?.isModulation
          ? paletteCentre
          : null
      }
    />
  )

  if (flag('home.hero') && flag('home') && demo && !galleryId && !homeDismissed && !stand) {
    return <HomePage
      onPaste={() => {
        setHomeDismissed(true)
        newSong()
        requestAnimationFrame(() => document.getElementById('sheet')?.focus())
      }}
      onExample={(example) => {
        setHomeDismissed(true)
        openExample(example)
      }}
    />
  }

  return (
    <div className="bg-grid flex h-full flex-col bg-[#0b0e12]">
      {unreadable.length > 0 && (
        <div role="alert" className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#ffb020]/40 bg-[#ffb020]/10 px-3 py-2 text-[12.5px] text-[#e6ebf5] sm:px-5">
          <span>{t.unreadableStored}</span>
          <span className="flex gap-2">
            <button type="button" onClick={exportUnreadable} className="cursor-pointer rounded border border-[#ffb020] px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#ffb020] uppercase hover:bg-[#ffb020]/10">
              {t.exportFile}
            </button>
            <button type="button" onClick={clearRecoverable} aria-label={t.close} className="cursor-pointer px-1 font-mono text-[12px] text-[#6b7488] hover:text-[#e6ebf5]">
              {'\u2715'}
            </button>
          </span>
        </div>
      )}
      {shareOpen && (
        <ShareDialog
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          onPrivateLink={async () => {
            const url = await makeLink(shareBody)
            if (!url) return 'too-long'
            return shareLink(url, `${songTitle} — Distonic`)
          }}
          onPublish={(title, artist) => publishToGallery({ song, title, artist, centre: override ?? null })}
          initialTitle={guessNames(songTitle === UNNAMED ? (titleFor(submitted) ?? '') : songTitle).title}
          initialArtist={guessNames(songTitle === UNNAMED ? (titleFor(submitted) ?? '') : songTitle).artist}
          video={reelHooks ? { ...reelHooks, link: () => makeLink(shareBody) } : undefined}
        />
      )}
      {publishing && (
        <ShareExtrasContext.Provider value={shareExtras}>
          <PublishDialog
            mode={publishing}
            initialTitle={barTitle || guessed.title}
            initialArtist={barArtist || guessed.artist}
            onClose={() => setPublishing(null)}
            onSubmit={(f) => submitPublish(publishing === 'share' ? { ...f, publish: true } : f)}
            onPublishAgain={publishAgain}
            onUnpublish={unpublishCurrent}
            autoSubmit={publishing === 'share' && Boolean(barTitle) && Boolean(barArtist)}
          />
        </ShareExtrasContext.Provider>
      )}
      {sharingId && (
        <ShareExtrasContext.Provider value={shareExtras}>
          <ShareOnly url={`https://distonic.app/g/${sharingId}`} title={barTitle || songTitle} onClose={() => setSharingId(null)} />
        </ShareExtrasContext.Provider>
      )}
      {undo && (
        <div role="status" className="fixed bottom-4 left-1/2 z-[75] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded border border-[#2b3243] bg-[#0d0f14] px-4 py-2.5 text-[13px] text-[#e6ebf5] shadow-lg" data-undo-toast>
          <span>{undo.published ? words.removedPublished : words.removed}</span>
          <button type="button" onClick={undoDelete} className="cursor-pointer font-semibold text-[#7ad898] hover:underline">
            {words.undo}
          </button>
        </div>
      )}
      {persistFailed && !persistFailed.ok && (
        <div role="alert" className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#ffb020]/40 bg-[#ffb020]/10 px-3 py-2 text-[12.5px] text-[#e6ebf5] sm:px-5">
          <span>
            {persistFailed.reason === 'full' ? t.persistFull : persistFailed.reason === 'quota' ? t.persistQuota : t.persistUnavailable}
          </span>
          <span className="flex gap-2">
            {persistFailed.reason !== 'full' && (
              <button
                type="button"
                onClick={() => {
                  const r = retryLastWrite()
                  setPersistFailed(r.ok ? null : r)
                }}
                className="cursor-pointer rounded border border-[#ffb020] px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#ffb020] uppercase hover:bg-[#ffb020]/10"
              >
                {t.persistRetry}
              </button>
            )}
            <button
              type="button"
              onClick={downloadLibrary}
              className="cursor-pointer rounded border border-[#1e232e] px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#9aa4b8] uppercase hover:border-[#2b3243]"
            >
              {t.exportFile}
            </button>
            <button type="button" onClick={() => setPersistFailed(null)} aria-label={t.close} className="cursor-pointer px-1 font-mono text-[12px] text-[#6b7488] hover:text-[#e6ebf5]">
              {'\u2715'}
            </button>
          </span>
        </div>
      )}
      {stand ? (
        <div className="fixed top-2 right-2 z-40 flex items-center gap-2">
          {/* The one view control that survives full screen: which way to read. */}
          <ViewToggle sheet={prefs.sheet} onChange={(v) => setView('sheet', v)} stack={prefs.stack} onStack={(v) => setView('stack', v)} stackHidden={narrow} flight={prefs.flight} onFlight={(v) => setView('flight', v)} floating />
          <button
            type="button"
            onClick={fullscreen.exit}
            title={t.leaveFullScreen}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-[#2b3243] bg-[#0d0f14]/90 font-mono text-[13px] text-[#6b7488] hover:text-[#e6ebf5]"
            aria-label={t.leaveFullScreen}
          >
            {'\u2715'}
          </button>
        </div>
      ) : (
      <Header
        title={songTitle}
        onRenameCurrent={(t: string) => {
          if (currentId) renameSongTitle(currentId, t)
        }}
        demo={demo}
        onNewSong={newSong}
        onKeepInLibrary={askToSave}
        onSaveVersion={saveVersion}
        onDeleteCurrent={currentId ? () => { removeSong(currentId); clear() } : undefined}
        persisted={persistFailed ?? lastWrite()}
        onShare={async () => {
          // A gallery page is already public: share its own address, no dialog.
          if (galleryId && demo) return shareLink(`https://distonic.app/g/${galleryId}`, `${songTitle} — Distonic`)
          setShareOpen(true)
          return 'shared'
        }}
        onEditChords={() => setCollapsed(false)}
        colourMode={prefs.colourMode}
        onColourMode={(m) => setPref('colourMode', m)}
        orientation={prefs.orientation}
        onOrientation={(o) => setPref('orientation', o)}
        canOrient={false}
        solfegeChords={prefs.solfegeChords ?? usesSolfege(locale)}
        onSolfegeChords={(v) => setPref('solfegeChords', v)}
        showKeyDial={prefs.showKeyDial}
        onShowKeyDial={(v) => setPref('showKeyDial', v)}
        sheetOn={prefs.sheet}
        onSheet={(v) => setView('sheet', v)}
        stackOn={prefs.stack}
        onStack={(v) => setView('stack', v)}
        flightOn={prefs.flight}
        onFlight={(v) => setView('flight', v)}
        stackHidden={narrow && !(phone && flag('ui.map-views'))}
        onFullScreen={fullscreen.enter}
        momentCount={moments.length}
        railOpen={railOpen}
        onToggleRail={toggleRail}
        noteCount={notes.length}
        notesOpen={notesOpen}
        onToggleNotes={toggleNotes}
        audioOn={audioOn}
        onToggleAudio={() => {
          const next = !audioOn
          setAudioOn(next)
          if (next) audio.current?.enable()
          else audio.current?.disable()
        }}
        songs={songs}
        currentId={currentId}
        onOpen={handleOpen}
        onDelete={removeSong}
        onRename={renameSongTitle}
        onAbout={() => setAboutOpen(true)}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onImported={() => {
          reloadLibrary()
        }}
        hasSong={!empty}
        phone={phone ? { backHref: phoneBack(galleryId && demo ? galleryId : null), keyLabel: localKey(centre), stripOpen, onToggleStrip: toggleStrip } : undefined}
        toolbar={
          flag('ui.toolbar')
            ? {
                title: barTitle,
                artist: barArtist,
                hasSong: !empty,
                onNewSong: newSong,
                onRename: renameFromBar,
                onSave: openSave,
                onShare: () => {
                  if (flag('ui.share')) {
                    // Already public — a gallery page, or your own published song: only the share options (owner, 2026-09-28).
                    const live = galleryId && demo ? galleryId : current?.galleryEntryId && current.publishState !== 'none' ? current.galleryEntryId : null
                    if (live) setSharingId(live)
                    else setPublishing('share')
                  } else if (galleryId && demo) void shareLink(`https://distonic.app/g/${galleryId}`, `${songTitle} — Distonic`)
                  else setShareOpen(true)
                },
                onEdit: () => setCollapsed(false),
                onDelete: current ? deleteCurrent : undefined,
                heading: !(demo && !galleryId),
              }
            : undefined
        }
      />
      )}

      {/*
        The editor, and only the editor.

        This panel used to carry five more bands in slots — the key chip, the
        chords of the key, the brief, the transport, the transpose row — all of
        them permanently on screen above the song. They are the context strip
        and the key popover now.
      */}
      {!stand && (!collapsed || empty) && (
      <PastePanel
        narrow={narrow}
        value={sheet}
        onChange={(v) => {
          touched.current = true
          setSheet(v)
        }}
        onAnalyse={analyse}
        onClear={clear}
        onCancelEdit={() => setCollapsed(true)}
        warnings={song.warnings}
        hasSong={!empty}
        songs={songs}
        currentId={currentId}
        onRename={renameSongTitle}
        onOpenSong={handleOpen}
      />
      )}

      {/* Row 2 — the song on screen, in one line. */}
      {!stand && !empty && collapsed && !phone && (
        <ContextStrip
          keySlot={keySlot}
          keyPopover={
            overview ? null : <KeyPopover
              keyName={localKey(paletteCentre)}
              brief={brief}
              trick={songTrick}
              onHearTrick={hearTrick}
              reading={readingForPopover}
            />
          }
          palette={palette}
          colourMode={prefs.colourMode}
          activeRoot={preview ? preview.notes[0] : (selectedChord?.root ?? null)}
          onPreview={setPreview}
          onPlayChord={(notes) => audio.current?.play(stackPitches(notes))}
          onPickChord={pickPaletteChord}
          playing={loopPlaying}
          onPlay={playSection}
          onStop={() => loopRef.current?.stop()}
          bpm={loopBpm}
          onTempo={(b) => {
            setLoopBpm(b)
            loopRef.current?.setTempo(b)
          }}
          transposeBy={transposeBy}
          onTranspose={(k) => setTransposeBy(Math.max(TRANSPOSE_MIN, Math.min(TRANSPOSE_MAX, k)))}
          capo={capo}
          onCapo={(n) => setCapo(Math.max(0, Math.min(CAPO_MAX, n)))}
          repeat={loopRepeat}
          onRepeat={(v) => {
            setLoopRepeat(v)
            loopRef.current?.setLoop(v)
          }}
          soundingKey={localKey(centre)}
          shapeKeyLabel={capo > 0 ? localKey(shapeKey(centre, capo)) : null}
          sectionName={sectionName}
          compactPills={size !== 'lg'}
          outside={outsidePills}
          outsideLabel={overviewWords(locale).outside.replace(/\s*[:：]\s*$/, '')}
        />
      )}

      {/* Phase 91, block 2: the phone's scale strip, opened from the key pill. */}
      {!stand && !empty && collapsed && phone && stripOpen && (
        <ScaleStrip palette={palette} colourMode={prefs.colourMode} activeRoot={selectedChord?.root ?? null} onPickChord={pickPaletteChord} outside={outsidePills} keySlot={keySlot} />
      )}

      {/* One band, on the worked example, until it is dismissed (B1). */}
      {!stand && !empty && demo && !galleryId && !analysedOwn && !flag('home') && !phone && <Onboarding />}
      {/* Phase 82, block 6: Paste first, three examples, the gallery moving. Phase 91, block 0: on a phone, only in the New song flow. */}
      {!stand && demo && !galleryId && flag('home') && !flag('home.hero') && !phone && <HomeBand onPaste={newSong} onExample={openExample} newcomer={!analysedOwn} />}
      {!stand && !empty && demo && !galleryId && !analysedOwn && flag('home') && !flag('home.hero') && phone && (
        <section className="shrink-0 border-b border-[#1e2530] bg-[#0d1117] px-3 py-2.5">
          <HomeIntro newcomer />
        </section>
      )}
      {!stand && empty && phone && flag('home') && !flag('home.hero') && <HomeBand onPaste={newSong} onExample={openExample} />}

      {/*
        Arriving from a concept page with `?learn=<id>`: every place that
        concept happens, one tap away. A deep-link mode, so it is the one thing
        that puts a third band above the stage — and only for the reader who
        asked for it.
      */}
      {!stand && !empty && learnFilter && (
        <TrickBadge
          chords={chords}
          sectionNames={sectionNames}
          onSelect={(i) => {
            pick(i)
            openDrawer()
          }}
          filter={learnFilter}
        />
      )}

      <main ref={scroller} className="relative flex min-h-0 flex-1 flex-col overflow-x-clip">
        {empty ? (
          <Empty
            failed={failedToParse}
            onSample={(s) => setSheet(s)}
            songs={songs}
            onOpen={handleOpen}
          />
        ) : mapViews && phone ? (
          /*
            Phase 91, block 4: the phone. The insight, then the chords — no
            pinned piano (the sheet has the only one) and no side panel. The
            play bar covers the last 56px, so the column ends that much lower.
          */
          <div ref={setPhoneScroller} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-4" style={{ paddingBottom: 'calc(72px + env(safe-area-inset-bottom, 0px))' }} data-mv-layout data-phone-layout>
            {overviewTop}
            {prefs.sheet ? (
              <SheetView song={song} chords={chords} selected={selected} onSelect={(i: number) => { pick(i); openDrawer() }} colourMode={prefs.colourMode} solfegeChords={prefs.solfegeChords ?? usesSolfege(locale)} scale={1} />
            ) : flightView ? (
              <div className="pb-4">{flightView}</div>
            ) : phoneStack ? (
              <StackRows
                sections={mvSections}
                chords={chords}
                sectionNames={sectionNames}
                keyW={28}
                selected={selected}
                colourMode={prefs.colourMode}
                onRow={(i, pitches) => {
                  playStackRow(i, pitches)
                  openDrawer()
                }}
                onNote={playStackNote}
                fold={{ gutter: 64, keyW: Math.max(16, Math.min(28, Math.floor(((typeof innerWidth === 'number' ? innerWidth : 390) - 32 - 64) / 12))) }}
              />
            ) : (
              <PhoneMap chords={chords} sectionNames={sectionNames} selected={selected} colourMode={prefs.colourMode} onSelect={(i) => { pick(i); openDrawer() }} />
            )}
            {/* The gallery's Report link, without the footer's blurb: a gallery page must keep a way to flag it on a phone too. */}
            {galleryId && demo && (
              <div className="mt-6 border-t border-[#1e2530] pt-1">
                <a href={`mailto:contact@example.invalid?subject=${encodeURIComponent(`Distonic gallery: report ${galleryId}`)}`} className="inline-flex min-h-[44px] items-center text-[14px] text-[#7b8593] underline decoration-dotted hover:text-[#a7b0bd]" data-report>
                  {words.report}
                </a>
              </div>
            )}
          </div>
        ) : mapViews ? (
          <div className={narrow ? 'min-h-0 flex-1 overflow-y-auto' : 'flex min-h-0 flex-1'} data-mv-layout>
            <div ref={mvRef} className={`min-w-0 flex-1 px-4 pt-5 pb-8 sm:px-8 ${narrow ? '' : 'min-h-0 overflow-y-auto'}`} data-mv-left>
              {/* The owner's call (2026-10-02): the overview above the piano, not in the panel. */}
              {/* The owner, 2026-10-02: the overview's height is capped; the rest scrolls inside it. */}
              {overviewTop && <div className="mb-3 max-h-[176px] overflow-y-auto pr-2" data-mv-overview>{overviewTop}</div>}
              <Piano
                height={narrow ? 100 : 88}
                bare={pianoBare}
                keyW={keyW}
                lit={mvLit}
                inKey={mvInKey}
                onKey={(pitch) => audio.current?.play([pitch])}
                gutter={<PianoGutter chord={selectedChord} hint={mvStack ? '' : t.mvKeyHint} />}
              />
              {prefs.sheet ? (
                <div className="mt-5">
                  <SheetView
                    song={song}
                    chords={chords}
                    selected={selected}
                    onSelect={(i: number) => {
                      pick(i)
                      if (tablet) openDrawer()
                    }}
                    colourMode={prefs.colourMode}
                    solfegeChords={prefs.solfegeChords ?? usesSolfege(locale)}
                    scale={stand ? 1.5 : 1}
                  />
                </div>
              ) : flightView ? (
                <div className="mt-5">{flightView}</div>
              ) : mvStack ? (
                <>
                  <StackLegend />
                  <StackRows
                    sections={mvSections}
                    chords={chords}
                    sectionNames={sectionNames}
                    keyW={keyW}
                    selected={selected}
                    colourMode={prefs.colourMode}
                    onRow={playStackRow}
                    onNote={playStackNote}
                  />
                </>
              ) : (
                <div className="mt-5 overflow-x-auto">
                  <CompactMap chords={chords} sectionNames={sectionNames} selected={selected} colourMode={prefs.colourMode} onSelect={(i) => { pick(i); if (tablet) openDrawer() }} narrow={narrow} fluid={tablet} />
                </div>
              )}
              {galleryId && demo && (
                <p className="mt-8 text-[11px] text-[#6b7488]" data-gallery-footer>
                  {words.galleryFooter}{' '}
                  <a href={`mailto:contact@example.invalid?subject=${encodeURIComponent(`Distonic gallery: report ${galleryId}`)}`} className="text-[#6b7488] underline decoration-dotted hover:text-[#a7b0bd]" data-report>
                    {words.report}
                  </a>
                </p>
              )}
            </div>
            {!tablet && !narrow && <PanelResizer width={panelW} onWidth={setPanelW} />}
            {!tablet && <aside className={narrow ? 'border-t border-[#1e2530] px-4 pt-4 pb-8' : 'flex min-h-0 shrink-0 flex-col overflow-y-auto px-4 pt-5'} style={narrow ? undefined : { width: panelW }} data-mv-panel>
              <div className="min-h-[200px]">
                {explain({ inline: true }) ?? (
                  <div className="flex h-full items-center justify-center px-6 py-10 text-center font-mono text-[12px] text-[#4e5a6b]" data-explain-placeholder>
                    {t.clickChordForTheory}
                  </div>
                )}
              </div>
            </aside>}
          </div>
        ) : prefs.sheet ? (
          <div className="rise min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-2 sm:px-6">
            {overview && <Overview data={overview} reading={readingForPopover} />}
            <SheetView
              song={song}
              chords={chords}
              selected={selected}
              onSelect={(i: number) => {
                pick(i)
                openDrawer()
              }}
              colourMode={prefs.colourMode}
              solfegeChords={prefs.solfegeChords ?? usesSolfege(locale)}
              scale={stand ? 1.5 : 1}
            />
          </div>
        ) : (
          <Stage
            chordNotes={pianoNotes}
            nonKeyNotes={pianoNonKey}
            onNote={(chroma: number) => audio.current?.play([`${PITCHES[chroma]}4`])}
            // Gallery polish, block 2: 140px on a desk, 110 on a phone; full screen keeps its size.
            pianoHeight={stand ? 300 : flag('stage.compact') ? (size === 'sm' ? 110 : 140) : size === 'sm' ? 160 : 220}
            showHint={!hintSeen && !stand && !docked}
            caption={flag('ui.toolbar') ? words.chordMap : undefined}
            top={overviewTop}
            aside={
              docked
                ? (explain({ inline: true }) ?? (
                    <div
                      className="flex h-full items-center justify-center px-6 text-center font-mono text-[12px] text-[#4e5a6b]"
                      data-explain-placeholder
                    >
                      {t.clickChordForTheory}
                    </div>
                  ))
                : undefined
            }
          >
            {flightView ?? (stackOn ? stackView : <ChordMap
              chords={chords}
              sectionNames={sectionNames}
              keys={shownKeys}
              home={centre}
              colourMode={prefs.colourMode}
              selected={selected}
              notes={chordNotes}
              ambiguous={ambiguous}
              readingSpans={shownReading?.highlights}
              keyOverrides={keyOverrides}
              onEditKey={setEditingSection}
              compact={size === 'sm'}
              dense={flag('stage.compact')}
              onSelect={(i) => {
                pick(i)
                openDrawer()
              }}
            />)}
            {/* Gallery polish, block 3: the gallery page's one line of small print, with Report after it. */}
            {galleryId && demo && (
              <p className="mt-8 text-[11px] text-[#6b7488]" data-gallery-footer>
                {words.galleryFooter}{' '}
                <a href={`mailto:contact@example.invalid?subject=${encodeURIComponent(`Distonic gallery: report ${galleryId}`)}`} className="text-[#6b7488] underline decoration-dotted hover:text-[#a7b0bd]" data-report>
                  {words.report}
                </a>
              </p>
            )}
          </Stage>
        )}

        {/*
          The side panels overlay the stage rather than sitting beside it.
          The piano is promised the full width, and a promise that holds only
          while nothing else is open is not one.
        */}
        {!empty && !narrow && notesOpen && (
          <div className="absolute top-0 right-0 bottom-0 z-30 flex">
            <NotesIndex
              notes={notes}
              currentSongKey={songKey}
              onJump={(n) => {
                const hit = resolved.find((r) => r.id === n.id)
                if (hit?.index === null || hit === undefined) return
                if (hit.anchor.kind === 'chord') setSelected(hit.index)
                else {
                  const first = chords.findIndex(
                    (c) => c.occurrence.sectionIndex === hit.index,
                  )
                  if (first >= 0) setSelected(first)
                }
              }}
              onDelete={removeNote}
              onClose={closeNotes}
            />
          </div>
        )}

        {!empty && !narrow && railOpen && (
          <div className="absolute top-0 right-0 bottom-0 z-30 flex">
            <MomentRail
              moments={moments}
              selectedIndex={selected}
              onSelect={(i) => {
                pick(i)
                closeRail()
              }}
              onClose={closeRail}
            />
          </div>
        )}

        <DrawerPresence>
          {drawerShown && explain({ fullScreen: size === 'sm', width: size === 'md' ? 440 : 520 })}
        </DrawerPresence>
        {/* Phase 91, block 5: below 1024px the chord's detail is a sheet from the bottom. */}
        {(phone || tablet) && !stand && !empty && selectedChord && drawerOpen && (
          <Suspense fallback={null}>
            <SheetForChord
              open
              onClose={() => setDrawerOpen(false)}
              label={t.chordDetail}
              scroller={phone ? phoneScroller : null}
              swapKey={selected}
              root={Note.chroma(selectedChord.root) ?? 0}
              notes={selectedChord.notes.map((n) => Note.chroma(n) ?? 0)}
              onKey={(pitch) => audio.current?.play([pitch])}
              render={(piano, sheetNarrow) => explain({ inline: true, sheet: { piano, narrow: sheetNarrow } })}
            />
          </Suspense>
        )}
      </main>

      {/* Phase 91, block 6: the phone's transport, pinned to the bottom. */}
      {phone && !stand && !empty && collapsed && (
        <PlayBar
          playing={loopPlaying}
          onPlay={playSection}
          onStop={() => loopRef.current?.stop()}
          bpm={loopBpm}
          onTempo={(b) => {
            setLoopBpm(b)
            loopRef.current?.setTempo(b)
          }}
          repeat={loopRepeat}
          onRepeat={(v) => {
            setLoopRepeat(v)
            loopRef.current?.setLoop(v)
          }}
          sectionName={sectionName}
          transposeBy={transposeBy}
          onTranspose={(k) => setTransposeBy(Math.max(TRANSPOSE_MIN, Math.min(TRANSPOSE_MAX, k)))}
          capo={capo}
          onCapo={(n) => setCapo(Math.max(0, Math.min(CAPO_MAX, n)))}
          soundingKey={localKey(centre)}
          shapeKeyLabel={capo > 0 ? localKey(shapeKey(centre, capo)) : null}
        />
      )}

      {aboutOpen && <About onClose={() => setAboutOpen(false)} />}

      {naming !== null && (
        <NamePrompt
          initial={naming}
          onCancel={() => setNaming(null)}
          onSave={handleSave}
        />
      )}

      {finding !== null && (
        <Suspense fallback={null}>
          <MoveFinder
            context={numerals}
            labels={chords.map((c) => c.romanNumeral)}
            songTitle={songTitle}
            start={finding}
            onClose={() => setFinding(null)}
          />
        </Suspense>
      )}

      {editingSection !== null && (
        <SectionKeyPicker
          current={
            keyOverrides.get(editingSection) ?? centreForSection(keys, editingSection)
          }
          detected={centreForSection(keys, editingSection)}
          overridden={keyOverrides.has(editingSection)}
          name={
            keys.sections.find((s) => s.sectionIndex === editingSection)?.name ?? 'Section'
          }
          onPick={(c) => pickSectionKey(editingSection, c)}
          onClose={() => setEditingSection(null)}
        />
      )}
    </div>
  )
}

/**
 * What is this called?
 *
 * Nothing in a chord sheet reliably says. The corpus knows 1,089 songs and
 * stops around 1991, and reading a title off the text is a guess that lands in
 * the library looking like a name. So Save asks, with the guess pre-filled and
 * selected — accept it with Enter, or type over it.
 */
function NamePrompt({
  initial,
  onSave,
  onCancel,
}: {
  initial: string
  onSave: (title: string) => void
  onCancel: () => void
}) {
  const { t } = useLocale()
  const [value, setValue] = useState(initial)
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
      onClick={onCancel}
    >
      <form
        role="dialog"
        aria-label={t.nameThisSong}
        className="w-full max-w-sm rounded border border-[#2b3243] bg-[#0d0f14] p-4"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          onSave(value)
        }}
      >
        <label
          htmlFor="song-name"
          className="font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase"
        >
          what is this called?
        </label>
        <input
          id="song-name"
          autoFocus
          value={value}
          placeholder={UNNAMED}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              onCancel()
            }
          }}
          className="mt-2 w-full rounded border border-[#1e232e] bg-[#0a0c10] px-2.5 py-2 text-[14px] text-[#e6ebf5] outline-none focus:border-[#3ddc97]/60"
        />
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-[#9aa4b8] uppercase hover:text-[#e6ebf5]"
          >
            cancel
          </button>
          <button
            type="submit"
            className="cursor-pointer rounded border border-[#3ddc97] bg-[#3ddc97]/10 px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-[#3ddc97] uppercase"
          >
            {t.save}
          </button>
        </div>
      </form>
    </div>
  )
}

/** The song's name, editable in place. */

const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

/** Set one section's key by hand, without touching the rest of the song. */
function SectionKeyPicker({
  current,
  detected,
  overridden,
  name,
  onPick,
  onClose,
}: {
  current: TonalCentre
  detected: TonalCentre
  overridden: boolean
  name: string
  onPick: (c: TonalCentre | null) => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded border border-[#2b3243] bg-[#0d0f14] p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase">
          key for {name}
        </div>
        <div className="mt-1 mb-3 text-[13px] text-[#6b7488]">
          Detected {localKey(detected)}. Detection picks the wrong chord as home
          in roughly one song in five — if you hear it differently, you are
          probably right.
        </div>

        <div className="grid grid-cols-6 gap-1">
          {ROOTS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onPick({ tonic: r, mode: current.mode })}
              className={`cursor-pointer rounded border py-1.5 font-mono text-[11.5px] transition-colors ${
                r === current.tonic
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
              onClick={() => onPick({ tonic: current.tonic, mode: m })}
              className={`cursor-pointer rounded border py-1.5 text-[11px] capitalize transition-colors ${
                m === current.mode
                  ? 'border-[#3ddc97] bg-[#3ddc97]/10 text-[#3ddc97]'
                  : 'border-[#1e232e] text-[#9aa4b8] hover:border-[#2b3243]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          {overridden && (
            <button
              type="button"
              onClick={() => onPick(null)}
              className="flex-1 cursor-pointer rounded border border-[#1e232e] py-1.5 text-[12px] text-[#9aa4b8] hover:text-[#e6ebf5]"
            >
              Back to detected
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 cursor-pointer rounded bg-[#1a1f29] py-1.5 text-[12px] text-[#e6ebf5]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Map or sheet. A segmented pair rather than a switch, because neither is the
 * "on" state — they are two ways of looking at the same song, and the one
 * you are not using should read as a place to go, not a thing to turn off.
 */



function Empty({
  failed,
  onSample,
  songs,
  onOpen,
}: {
  failed: boolean
  onSample: (s: string) => void
  songs: StoredSong[]
  onOpen: (s: StoredSong) => void
}) {
  const { t } = useLocale()
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-8 py-6 text-center">
      {failed ? (
        <>
          <div className="text-[12px] text-[#ff4d6d]">{t.noChordsFound}</div>
          <p className="max-w-[46ch] text-[13.5px] leading-relaxed text-[#9aa4b8]">{t.noChordsFoundBody}</p>
        </>
      ) : (
        <>
          {/* The product's one line (phase 73 A5), then the example and what it shows. */}
          <p className="max-w-[40ch] text-[17px] leading-snug font-medium text-[#e6ebf5]">{t.tagline}</p>
          <div className="text-[12px] text-[#3d4552]">{t.landingExample}</div>
          <p className="max-w-[52ch] text-[13.5px] leading-relaxed text-[#6b7488]">{t.landingWhatYouGet}</p>
          <p className="max-w-[52ch] text-[12.5px] leading-relaxed text-[#4c5567]">{t.landingBlurb}</p>
        </>
      )}
      {songs.length > 0 && (
        <div className="w-full max-w-[52rem]">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#4c5567] uppercase">
              your songs — most recent first
            </span>
            <span className="font-mono text-[10px] text-[#3d4552]">
              {songs.length} kept from past pastes
            </span>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {songs.slice(0, 8).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpen(s)}
                title={new Date(s.savedAt).toLocaleString()}
                className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 text-left transition-colors hover:border-[#3ddc97]/50"
              >
                <span className="text-[12.5px] text-[#e6ebf5]">{s.title}</span>
                {s.auto === false && <span className="ml-1.5 text-[9px] text-[#3ddc97]">★</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {!failed && <ReadingKey />}

      <div className="mt-1 flex flex-wrap justify-center gap-2">
        {SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSample(s.sheet)}
            className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 text-[12px] text-[#9aa4b8] transition-colors hover:border-[#3ddc97]/50 hover:text-[#e6ebf5]"
          >
            {s.title}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * A name for an untitled sheet.
 *
 * The first line is usually a section header, so naming from it made every
 * auto-kept song "Verse". A ChordPro title wins; failing that, the opening
 * chords, which are at least distinguishing.
 */
