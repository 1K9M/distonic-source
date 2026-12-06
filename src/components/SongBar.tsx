import { useRef, useState } from 'react'
import { publishStrings } from '../lib/i18n/publish'
import { useLocale } from '../lib/i18n/useLocale'
import { Suggest } from './Suggest'
import { flag } from '../lib/flags'

/**
 * The song's own toolbar (phase 82, block 0): ＋ New song · Title — Artist ·
 * Save · Share · Edit · Delete, left to right, in the header row.
 *
 * New song, Save and Share keep their words at every width — an icon alone
 * does not explain itself on a phone — and Edit and Delete are icons with a
 * tooltip. Delete is the quiet one and only exists for a song in this
 * browser's library. Title and artist are two targets: click either to edit
 * it in place, with suggestions. A song nobody has named shows what to do
 * ("Name this song — Add artist"), never "Untitled".
 */

export interface SongBarProps {
  title: string
  artist: string
  /** No song on screen (the paste box): the name and the song buttons stand aside. */
  hasSong: boolean
  onNewSong: () => void
  onRename: (title: string, artist: string) => void
  onSave: () => void
  onShare: () => void
  onEdit: () => void
  /** Present only when the song is in this browser's library. */
  onDelete?: () => void
  /** The song's name is the page's heading (D494): everywhere but the front page, whose home band has its own. */
  heading?: boolean
}

const labelled = 'flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded px-3 text-[13px] font-medium transition-colors sm:min-h-[32px]'
const icon = 'flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded text-[15px] text-[#7b8593] transition-colors hover:bg-[#141a21] hover:text-[#e6e9ee] sm:h-[32px] sm:w-[32px]'
/** The one accent: Save's green, filled, a lighter hover, and a ring you can see from the keyboard. */
export const ACCENT = 'bg-[#7ad898] font-semibold text-[#0b0e12] hover:bg-[#8be0a4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6e9ee] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1117]'
const field = 'w-[9rem] min-w-0 rounded border border-[#1e2530] bg-[#0b0e12] px-2 py-1 text-[14px] text-[#e6e9ee] outline-none focus:border-[#7ad898] sm:w-[12rem]'

export function SongBar(p: SongBarProps) {
  const { locale } = useLocale()
  const w = publishStrings(locale)
  const [editing, setEditing] = useState<'title' | 'artist' | null>(null)
  const [draftTitle, setDraftTitle] = useState(p.title)
  const [draftArtist, setDraftArtist] = useState(p.artist)
  const live = useRef<'title' | 'artist' | null>(null)
  live.current = editing
  // Leaving the field keeps what was typed — after a moment, so a click on a suggestion lands first.
  const leave = (which: 'title' | 'artist') => () => setTimeout(() => {
    if (live.current === which) commit()
  }, 150)

  const begin = (which: 'title' | 'artist') => {
    setDraftTitle(p.title)
    setDraftArtist(p.artist)
    setEditing(which)
  }
  function commit(t = draftTitle, a = draftArtist) {
    live.current = null
    setEditing(null)
    if (t.trim() !== p.title || a.trim() !== p.artist) p.onRename(t.trim(), a.trim())
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1" data-song-bar>
      {/* Gallery polish, block 4: filled in the accent (Save's green), a visible focus ring. */}
      <button
        type="button"
        onClick={p.onNewSong}
        className={`${labelled} ${flag('ui.accent-new-song') ? ACCENT : 'border border-[#2b3243] text-[#e6e9ee] hover:border-[#7ad898]'}`}
        data-new-song
        data-accent={flag('ui.accent-new-song') ? '1' : undefined}
      >
        <span aria-hidden>＋</span>
        {w.newSong}
      </button>
      {p.hasSong && (
        <>
          <Name heading={p.heading} className="flex min-w-0 items-center gap-1 px-1 text-[14px]">
            {editing === 'title' ? (
              <Suggest
                kind="title"
                label={w.editTitle}
                autoFocus
                value={draftTitle}
                artist={draftArtist}
                onChange={setDraftTitle}
                onPick={(x) => {
                  const a = x.artist && !draftArtist.trim() ? x.artist : draftArtist
                  setDraftArtist(a)
                  commit(x.title ?? draftTitle, a)
                }}
                onEnter={() => commit()}
                onEscape={() => setEditing(null)}
                onBlur={leave('title')}
                placeholder={w.titlePlaceholder}
                className={field}
              />
            ) : (
              <button type="button" onClick={() => begin('title')} title={w.editTitle} className={`max-w-[40vw] cursor-text truncate rounded px-1 py-0.5 text-left hover:bg-[#141a21] sm:max-w-[18rem] ${p.title ? 'font-medium text-[#e6e9ee]' : 'text-[#6b7488] italic'}`} data-song-title>
                {p.title || w.titlePlaceholder}
              </button>
            )}
            <span aria-hidden className="text-[#4e5a6b]">
              —
            </span>
            {editing === 'artist' ? (
              <Suggest
                kind="artist"
                label={w.editArtist}
                autoFocus
                value={draftArtist}
                offerUnknown
                onChange={setDraftArtist}
                onPick={(x) => commit(draftTitle, x.artist ?? draftArtist)}
                onEnter={() => commit()}
                onEscape={() => setEditing(null)}
                onBlur={leave('artist')}
                placeholder={w.artistPlaceholder}
                className={field}
              />
            ) : (
              <button type="button" onClick={() => begin('artist')} title={w.editArtist} className={`max-w-[30vw] cursor-text truncate rounded px-1 py-0.5 text-left hover:bg-[#141a21] sm:max-w-[14rem] ${p.artist ? 'text-[#a7b0bd]' : 'text-[#6b7488] italic'}`} data-song-artist>
                {p.artist || w.artistPlaceholder}
              </button>
            )}
          </Name>
          <button type="button" onClick={p.onSave} className={`${labelled} ${ACCENT}`} data-save>
            {w.save}
          </button>
          <button type="button" onClick={p.onShare} className={`${labelled} border border-[#2b3243] text-[#e6e9ee] hover:border-[#7ad898]`} data-share>
            {w.share}
          </button>
          <button type="button" onClick={p.onEdit} aria-label={w.edit} title={w.edit} className={icon} data-edit>
            <span aria-hidden>✎</span>
          </button>
          {p.onDelete && (
            <button type="button" onClick={p.onDelete} aria-label={w.delete} title={w.delete} className={`${icon} text-[#4e5a6b]`} data-delete>
              <span aria-hidden>🗑</span>
            </button>
          )}
        </>
      )}
    </div>
  )
}

/** The title and artist: an h1 when they name the page, a div otherwise; the same box either way. */
export function Name({ heading, className, children }: { heading?: boolean; className: string; children: React.ReactNode }) {
  return heading ? (
    <h1 className={className} data-song-name>
      {children}
    </h1>
  ) : (
    <div className={className} data-song-name>
      {children}
    </div>
  )
}
