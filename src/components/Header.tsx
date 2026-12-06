import { useState } from 'react'
import { donateUrl } from '../lib/donate'
import { flag } from '../lib/flags'
import { fill } from '../lib/i18n/chrome'
import { useLocale } from '../lib/i18n/useLocale'
import type { Persisted, StoredSong } from '../lib/storage'
import { UNNAMED } from '../lib/title'
import { LanguageMenu } from './LanguageMenu'
import { Mark } from './Mark'
import { Menu, MenuItem, MenuSeparator } from './Menu'
import { SongLibrary } from './SongLibrary'
import { ViewMenu, type ViewMenuProps } from './ViewMenu'
import { ACCENT, Name, SongBar, type SongBarProps } from './SongBar'
import { publishStrings } from '../lib/i18n/publish'
import { flightStrings } from '../lib/i18n/flight'

/**
 * The header, one row (song-view remodel).
 *
 * It was two: the application on top, the song underneath. Two rows of chrome
 * over a stage that is meant to fill the window is a tenth of the screen spent
 * saying where you are, so they are folded together. The order is the reading
 * order of the question people arrive with — who is this (wordmark), what am I
 * looking at (the title, with everything you do to a song inside it), what
 * else is there (Library, Browse, Learn) — then, pushed right, how it is
 * drawn, and the one green button.
 *
 * Share moved into the title menu: it is a thing you do to this song, and it
 * sat on the toolbar because the toolbar was where there was room. The beta
 * pill is gone; the app is open to anyone and has been since Stage A.
 *
 * On a phone the three navigation links fold into ≡ and the rest holds.
 */
export function ViewToggle({
  sheet,
  onChange,
  stack = false,
  onStack,
  floating = false,
  stackHidden = false,
  flight = false,
  onFlight,
}: {
  sheet: boolean
  onChange: (v: boolean) => void
  /** Phase 89: a third display, offered only with the stack_view flag. */
  stack?: boolean
  onStack?: (v: boolean) => void
  floating?: boolean
  /** Phase 90: no Stack on a phone. */
  stackHidden?: boolean
  /** Chord flight (flag `flight`): a fourth display, after Sheet. */
  flight?: boolean
  onFlight?: (v: boolean) => void
}) {
  const { t, locale } = useLocale()
  // Phase 90 (ui.map-views) makes Stack the middle option: Map | Stack | Sheet; Flight comes last.
  const mapViews = flag('ui.map-views')
  const withStack = !!onStack && (flag('stack_view') || mapViews) && !stackHidden
  const withFlight = !!onFlight && flag('flight')
  const flightOn = withFlight && flight && !sheet
  const fs = flightStrings(locale)
  const seg = (on: boolean, label: string, title: string, value: boolean | 'stack' | 'flight') => (
    <button
      type="button"
      role="radio"
      onClick={() => {
        onChange(value === true)
        onStack?.(value === 'stack')
        onFlight?.(value === 'flight')
      }}
      aria-checked={on}
      title={title}
      className={`cursor-pointer px-3 text-[13px] transition-colors ${floating ? 'min-h-[44px]' : 'min-h-[44px] sm:min-h-[32px]'} ${on ? 'bg-[#1e2530] text-[#e6e9ee]' : 'text-[#7b8593] hover:text-[#e6e9ee]'}`}
    >
      {label}
    </button>
  )
  return (
    <div role="radiogroup" aria-label={t.display} className={`flex overflow-hidden rounded border ${floating ? 'border-[#2a3340] bg-[#0d1117]/90' : 'border-[#1e2530]'}`}>
      {seg(!sheet && !flightOn && !(withStack && stack), t.mapView, t.mapTooltip, false)}
      {mapViews && withStack && seg(!sheet && !flightOn && stack, t.stackView, t.stackTooltip, 'stack')}
      {seg(sheet, t.sheetView, t.sheetTooltip, true)}
      {!mapViews && withStack && seg(!sheet && !flightOn && stack, t.stackView, t.stackTooltip, 'stack')}
      {withFlight && seg(flightOn, fs.view, fs.viewTooltip, 'flight')}
    </div>
  )
}

export interface HeaderProps extends Omit<ViewMenuProps, 'sheetOn' | 'onSheet'> {
  title: string
  onRenameCurrent: (t: string) => void
  /** The worked example is on screen: nothing to keep, nothing saved. */
  demo: boolean
  hasSong: boolean
  onNewSong: () => void
  onEditChords: () => void
  onKeepInLibrary: () => void
  onSaveVersion: () => void
  /** Delete the song on screen — absent on the worked example and the gallery. */
  onDeleteCurrent?: () => void
  onShare: () => Promise<'shared' | 'copied' | 'failed' | 'too-long'>
  sheetOn: boolean
  onSheet: (v: boolean) => void
  stackOn?: boolean
  onStack?: (v: boolean) => void
  flightOn?: boolean
  onFlight?: (v: boolean) => void
  stackHidden?: boolean
  onFullScreen: () => void
  noteCount: number
  notesOpen: boolean
  onToggleNotes: () => void
  audioOn: boolean
  onToggleAudio: () => void
  songs: StoredSong[]
  currentId: string | null
  onOpen: (s: StoredSong) => void
  onDelete: (id: string) => void
  onRename: (id: string, title: string) => void
  onImported: () => void
  onAbout: () => void
  /** The last write's outcome (R08): the status text never says saved when it was not. */
  persisted: Persisted
  menuOpen: boolean
  setMenuOpen: (fn: (v: boolean) => boolean) => void
  /**
   * Phase 82 (flag ui.toolbar): the song's own toolbar replaces the title
   * menu and the green New song button; Song notes moves into ≡.
   */
  toolbar?: SongBarProps
  /**
   * Phase 91 (ui.mobile), block 1: under 640px, two rows — back · title and
   * artist · Save · ⋯, then Map | Stack | Sheet · the key pill, which opens
   * the scale strip.
   */
  /** `backHref` null: nowhere to go back to (the home page, a song opened on it) — no arrow, rather than one that reloads the page. */
  phone?: { backHref: string | null; keyLabel: string; stripOpen: boolean; onToggleStrip: () => void }
}

const plain = 'flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded px-2 text-[13px] text-[#a7b0bd] transition-colors hover:bg-[#141a21] hover:text-[#e6e9ee] sm:min-h-[32px]'
const iconOnly = 'flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded text-[15px] transition-colors hover:bg-[#141a21] sm:h-[32px] sm:w-[32px]'

export function Header(p: HeaderProps) {
  const { t } = useLocale()
  const donate = donateUrl()
  const [shared, setShared] = useState<'copied' | 'failed' | 'too-long' | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(p.title)
  const shareNow = async () => {
    const r = await p.onShare()
    if (r === 'shared') return
    setShared(r)
    setTimeout(() => setShared(null), 2000)
  }

  const libraryExtra = (
    <>
      <MenuItem href="/g">{t.gallery}</MenuItem>
      <MenuItem onClick={p.onToggleNotes} hint={p.noteCount > 0 ? p.noteCount : undefined}>{t.allNotes}</MenuItem>
    </>
  )
  // "Library 5" is already what this renders: the trigger appends the number
  // of songs, folded by name, which is the count a person means.
  const library = (align: 'left' | 'right', label?: string) => (
    <SongLibrary songs={p.songs} currentId={p.currentId} onOpen={p.onOpen} onDelete={p.onDelete} onRename={p.onRename} onImported={p.onImported} extra={libraryExtra} align={align} label={label} />
  )
  const status = p.demo || !p.hasSong ? null : p.persisted.ok ? t.savedHere : t.notSaved

  const soundButton = (
    <button
      type="button"
      onClick={p.onToggleAudio}
      aria-label={t.sound}
      aria-pressed={p.audioOn}
      title={p.audioOn ? t.soundTooltipOn : t.soundTooltipOff}
      className={`${iconOnly} ${p.audioOn ? 'text-[#e6e9ee]' : 'text-[#4e5a6b] hover:text-[#a7b0bd]'}`}
    >
      <span aria-hidden className="relative">{'♪'}{!p.audioOn && <span className="absolute inset-0 flex items-center justify-center text-[18px] leading-none">{'⁄'}</span>}</span>
    </button>
  )
  const fullScreenButton = (
    <button type="button" onClick={p.onFullScreen} aria-label={t.fullScreen} title={t.fullScreenTooltip} className={`${iconOnly} text-[#a7b0bd]`}>
      <span aria-hidden>{'⛶'}</span>
    </button>
  )
  const display = (
    <ViewMenu
      colourMode={p.colourMode}
      onColourMode={p.onColourMode}
      orientation={p.orientation}
      onOrientation={p.onOrientation}
      canOrient={p.canOrient}
      solfegeChords={p.solfegeChords}
      onSolfegeChords={p.onSolfegeChords}
      showKeyDial={p.showKeyDial}
      onShowKeyDial={p.onShowKeyDial}
      railOpen={p.railOpen}
      onToggleRail={p.onToggleRail}
      momentCount={p.momentCount}
    />
  )

  if (p.phone && p.toolbar && p.hasSong) return <PhoneHeader p={p} phone={p.phone} bar={p.toolbar} library={library('right', t.mySongs)} display={display} sound={soundButton} />

  return (
    <header className="flex min-h-[56px] shrink-0 flex-wrap items-center gap-2 border-b border-[#1e2530] bg-[#0d1117] px-3 py-2 sm:px-5" data-header>
      <a href="/" className="flex items-baseline gap-2 pr-1" aria-label="Distonic">
        <Mark />
        <span className="text-[15px] font-semibold tracking-tight text-[#e6e9ee]">Distonic.</span>
      </a>

      {p.toolbar && <SongBar {...p.toolbar} />}
      {/* The song on screen, and everything you do to it. */}
      {!p.toolbar && p.hasSong &&
        (renaming ? (
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              p.onRenameCurrent(draft)
              setRenaming(false)
            }}
          >
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  e.stopPropagation()
                  setRenaming(false)
                }
              }}
              aria-label={t.rename}
              className="min-w-0 rounded border border-[#1e2530] bg-[#0b0e12] px-2 py-1 text-[14px] text-[#e6e9ee] outline-none focus:border-[#7ad898]"
            />
            <button type="submit" className={plain}>{t.rename}</button>
          </form>
        ) : (
          <Menu
            label={<span className="max-w-[40vw] truncate text-[14px] font-medium text-[#e6e9ee] sm:max-w-[22rem]">{p.title === UNNAMED ? t.unnamed.charAt(0).toUpperCase() + t.unnamed.slice(1) : p.title}</span>}
            ariaLabel={fill(t.songActionsFor, { title: p.title === UNNAMED ? t.unnamed : p.title })}
          >
            <MenuItem onClick={() => { setDraft(p.title === UNNAMED ? '' : p.title); setRenaming(true) }}>{t.rename}</MenuItem>
            <MenuItem onClick={() => void shareNow()}>
              {shared === 'copied' ? t.shareCopied : shared === 'failed' ? t.shareFailed : shared === 'too-long' ? t.shareTooLong : t.share}
            </MenuItem>
            <MenuItem onClick={p.onSaveVersion} disabled={p.demo}>{t.duplicate}</MenuItem>
            <MenuItem onClick={p.onDeleteCurrent} disabled={!p.onDeleteCurrent}>{t.deleteSong}</MenuItem>
            <MenuSeparator />
            {/* Not in the four the remodel names, but nowhere else to live: the
                editor is how a sheet gets corrected, and keeping is how a
                shown-not-kept song becomes yours. */}
            <MenuItem onClick={p.onEditChords}>{t.editChords}</MenuItem>
            <MenuItem onClick={p.onKeepInLibrary}>{t.keepInLibrary}</MenuItem>
            <MenuItem onClick={p.onToggleNotes} hint={p.noteCount > 0 ? p.noteCount : undefined}>{t.songNotes}</MenuItem>
          </Menu>
        ))}

      <div className="hidden nav:block">{library('left')}</div>
      <a href="/g" title={t.galleryTooltip} className={`${plain} hidden nav:flex`}>
        {t.browse}
      </a>
      <a href="/learn" className={`${plain} hidden nav:flex`}>
        {t.learn}
      </a>
      {status && <span className="text-[12px] text-[#7b8593]" data-save-status>{status}</span>}

      <div className="ml-auto flex items-center gap-1">
        {p.hasSong && <ViewToggle sheet={p.sheetOn} onChange={p.onSheet} stack={p.stackOn} onStack={p.onStack} stackHidden={p.stackHidden} flight={p.flightOn} onFlight={p.onFlight} />}
        <div className="hidden items-center gap-1 nav:flex">
          {display}
          {fullScreenButton}
        </div>
        {!p.toolbar && <button type="button" onClick={p.onNewSong} className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded bg-[#7ad898] px-3 text-[13px] font-semibold text-[#0b0e12] transition-colors hover:bg-[#8be0a4] sm:min-h-[32px]" data-primary>
          <span aria-hidden>+</span>
          {t.newSong}
        </button>}
        <Menu label="" ariaLabel={t.menu} align="right" icon={<span aria-hidden className="text-[15px]">≡</span>} onOpenChange={(v) => p.setMenuOpen(() => v)}>
          {/* Under 900px the three navigation links live here instead, and
              the screen controls read fullscreen · sound · display. */}
          <div className="nav:hidden" data-compact-library>
            <div className="px-1 py-1">{library('right', t.mySongs)}</div>
            <MenuItem href="/g">{t.browse}</MenuItem>
            <MenuItem href="/learn">{t.learn}</MenuItem>
            <div className="flex items-center gap-1 px-1 py-1">{fullScreenButton}</div>
            <div className="flex items-center gap-1 px-1 py-1" data-compact-sound>{soundButton}</div>
            <div className="px-1 py-1">{display}</div>
          </div>
          {/* Wide: fullscreen and display sit in the header row itself, so the
              menu carries sound on its own — the only place that button has. */}
          <div className="hidden items-center gap-1 px-1 py-1 nav:flex" data-wide-sound>{soundButton}</div>
          {p.toolbar && p.hasSong && (
            <MenuItem onClick={p.onToggleNotes} hint={p.noteCount > 0 ? p.noteCount : undefined}>{t.songNotes}</MenuItem>
          )}
          <MenuSeparator />
          <LanguageMenu asMenuItems />
          <MenuSeparator />
          <MenuItem onClick={p.onAbout}>{t.about}</MenuItem>
          {/* D398: the donation link, only when one is set at build time. */}
          {donate && (
            <MenuItem href={donate} external hint={<span aria-hidden>↗</span>}>
              <span data-donate>{t.donate}</span>
            </MenuItem>
          )}
        </Menu>
      </div>
    </header>
  )
}

/**
 * Phase 91, block 1: the phone's header. Every handler is the desktop one;
 * only where it sits changes. Row 1 is 52px, row 2 is 52px, and both stay at
 * the top while the song scrolls under them.
 */
function PhoneHeader({ p, phone, bar, library, display, sound }: { p: HeaderProps; phone: NonNullable<HeaderProps['phone']>; bar: SongBarProps; library: React.ReactNode; display: React.ReactNode; sound: React.ReactNode }) {
  const { t, locale } = useLocale()
  const w = publishStrings(locale)
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(bar.title)
  const [artist, setArtist] = useState(bar.artist)
  const tall = '[&_[role^=menuitem]]:min-h-[44px] [&_[role^=menuitem]]:text-[15px]'
  return (
    <header className="shrink-0 border-b border-[#1e2530] bg-[#0d1117]" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }} data-header data-phone-header>
      <div className={`flex h-[52px] items-center gap-1 pr-1 ${phone.backHref === null ? 'pl-4' : 'pl-1'}`}>
        {phone.backHref !== null && (
          <a
            href={phone.backHref}
            onClick={(e) => {
              // Came here from another Distonic page: go back to it (its scroll and state included), as the arrow promises.
              if (phone.backHref !== '/g' && !e.metaKey && !e.ctrlKey) {
                e.preventDefault()
                history.back()
              }
            }}
            aria-label={t.back}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-[26px] leading-none text-[#a7b0bd] hover:bg-[#141a21]"
            data-back
          >
            <span aria-hidden>‹</span>
          </a>
        )}
        <Name heading={bar.heading} className="min-w-0 flex-1 leading-tight">
          <span className={`block truncate text-[16px] font-semibold ${bar.title ? 'text-[#e6ebf5]' : 'text-[#7b8593] italic'}`} data-song-title>
            {bar.title || w.titlePlaceholder}
          </span>
          {bar.artist && <span className="sr-only"> — </span>}
          {bar.artist && (
            <span className="block truncate text-[13px] font-normal text-[#a7b0bd]" data-song-artist>
              {bar.artist}
            </span>
          )}
        </Name>
        <button type="button" onClick={bar.onSave} className={`flex min-h-[44px] shrink-0 cursor-pointer items-center rounded px-4 text-[14px] ${ACCENT}`} data-save>
          {w.save}
        </button>
        <Menu label="" caret={false} ariaLabel={t.songMenu} align="right" icon={<span aria-hidden className="flex h-11 w-9 items-center justify-center text-[22px] leading-none">⋯</span>} onOpenChange={(v) => p.setMenuOpen(() => v)}>
          <div className={`max-h-[75dvh] min-w-[15rem] overflow-y-auto ${tall}`} data-phone-menu>
            <MenuItem onClick={bar.onShare}>{w.share}</MenuItem>
            <MenuItem
              onClick={() => {
                setTitle(bar.title)
                setArtist(bar.artist)
                setEditing(true)
              }}
            >
              {t.editNames}
            </MenuItem>
            <MenuItem onClick={bar.onEdit}>{t.editChords}</MenuItem>
            <MenuItem onClick={bar.onNewSong}>{w.newSong}</MenuItem>
            <div className="px-1 py-1">{library}</div>
            <MenuItem href="/g">{t.browse}</MenuItem>
            <MenuItem href="/learn">{t.learn}</MenuItem>
            <div className="px-1 py-1" data-phone-display>{display}</div>
            <MenuItem onClick={p.onFullScreen}>{t.fullScreen}</MenuItem>
            <MenuSeparator />
            <div className="flex items-center gap-1 px-1 py-1">{sound}</div>
            <LanguageMenu asMenuItems />
            <MenuItem onClick={p.onAbout}>{t.about}</MenuItem>
            {bar.onDelete && <MenuItem onClick={bar.onDelete}>{w.delete}</MenuItem>}
          </div>
        </Menu>
      </div>
      {editing && (
        <form
          className="flex flex-wrap items-center gap-2 px-3 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            bar.onRename(title.trim(), artist.trim())
            setEditing(false)
          }}
          data-phone-rename
        >
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-label={w.editTitle} placeholder={w.titlePlaceholder} className="min-h-[44px] min-w-0 flex-1 basis-40 rounded border border-[#1e2530] bg-[#0b0e12] px-2 text-[16px] text-[#e6e9ee] outline-none focus:border-[#7ad898]" />
          <input value={artist} onChange={(e) => setArtist(e.target.value)} aria-label={w.editArtist} placeholder={w.artistPlaceholder} className="min-h-[44px] min-w-0 flex-1 basis-40 rounded border border-[#1e2530] bg-[#0b0e12] px-2 text-[16px] text-[#e6e9ee] outline-none focus:border-[#7ad898]" />
          <button type="submit" className={`min-h-[44px] cursor-pointer rounded px-4 text-[14px] ${ACCENT}`}>{t.done}</button>
          <button type="button" onClick={() => setEditing(false)} aria-label={t.close} className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-[#a7b0bd]">✕</button>
        </form>
      )}
      <div className="flex h-[52px] items-center justify-between gap-2 px-3">
        <div className="[&_button]:min-h-[40px] [&_button]:px-3.5 [&_button]:text-[14px]">
          <ViewToggle sheet={p.sheetOn} onChange={p.onSheet} stack={p.stackOn} onStack={p.onStack} stackHidden={p.stackHidden} flight={p.flightOn} onFlight={p.onFlight} />
        </div>
        <button
          type="button"
          onClick={phone.onToggleStrip}
          aria-expanded={phone.stripOpen}
          className="flex min-h-[44px] min-w-0 cursor-pointer items-center gap-1.5 truncate rounded-full border border-[#2c5a3b] bg-[#12261a] px-3 text-[14px] font-semibold text-[#8be0a4]"
          data-phone-key-pill
        >
          <span className="truncate">{phone.keyLabel}</span>
          <span className="shrink-0 font-normal text-[#a7b0bd] max-[359px]:hidden">· {t.scaleWord}</span>
          <span aria-hidden className="shrink-0 text-[10px] text-[#a7b0bd]">{phone.stripOpen ? '▴' : '▾'}</span>
        </button>
      </div>
    </header>
  )
}
