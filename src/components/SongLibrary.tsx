import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { forgetEverything, libraryEntries, type LibraryEntry } from '../lib/storage'
import { fill } from '../lib/i18n/chrome'
import { useLocale } from '../lib/i18n/useLocale'
import { downloadLibrary, ImportError, importLibrary } from '../lib/backup'
import { justLanded, syncOpen, useSync } from '../lib/sync/useSync'
import { SYNC_ENABLED } from '../lib/flags'
import { SyncPanelView } from './SyncPanel'
import type { StoredSong } from '../lib/storage'

export interface SongLibraryProps {
  songs: StoredSong[]
  currentId: string | null
  onOpen: (song: StoredSong) => void
  onDelete: (id: string) => void
  onRename: (id: string, title: string) => void
  /** Re-read from storage after an import, a sync pull, or a delete-all. */
  onImported: () => void
  /** Header redesign: rows at the top of the popover — Gallery, All notes — owned by the header. */
  extra?: ReactNode
  /** Where the popover opens from. */
  align?: 'left' | 'right'
  /** The trigger's word; "Library" by default, "My songs" on the compact nav (B2). */
  label?: string
}

/**
 * The library: one row per song, and below the list the two things you can
 * do with the whole of it — sync it, or move it as a file.
 *
 * One row per *song*, not per save. Every analysis is kept, so a song pasted
 * three times is three versions of one thing; showing three rows with one
 * name taught people the library was full of duplicates. Versions fold under
 * the newest, with a count, and are all reachable from it.
 *
 * Sync lives here rather than in a settings screen because this is where the
 * question "where are my songs?" gets asked, and where the answer changes.
 * The hook is held at this level so the panel can open itself the moment a
 * person comes back from the sign-in link, and sees their songs arrive rather
 * than an empty paste box.
 */
export function SongLibrary({ songs, currentId, onOpen, onDelete, onRename, onImported, extra, align = 'right', label }: SongLibraryProps) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  // Just back from the sign-in link: open, so the songs are seen arriving.
  useEffect(() => {
    if (SYNC_ENABLED && justLanded()) setOpen(true)
  }, [])

  const entries = useMemo(() => libraryEntries(songs), [songs])

  /**
   * Songs are kept indefinitely now, so the list is a growing archive rather
   * than a handful of bookmarks. Search appears once there are enough that
   * scrolling stops being the fastest way to find one.
   */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return entries
    return entries.filter((e) =>
      e.versions.some((s) => s.title.toLowerCase().includes(q) || s.sheet.toLowerCase().includes(q)),
    )
  }, [entries, query])
  const searchable = entries.length > 6

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const renameAll = (entry: LibraryEntry, title: string) => {
    for (const v of entry.versions) onRename(v.id, title)
  }
  const deleteAll = (entry: LibraryEntry) => {
    for (const v of entry.versions) onDelete(v.id)
  }

  return (
    <div className="relative flex items-center gap-1" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded px-2 text-[13px] transition-colors sm:min-h-[32px] ${open ? 'bg-[#161a22] text-[#e6ebf5]' : 'text-[#c3cad8] hover:bg-[#161a22] hover:text-[#e6ebf5]'}`}
      >
        {label ?? t.library}
        {entries.length > 0 && <span className="text-[11px] text-[#6b7488]">{entries.length}</span>}
        <span aria-hidden className="text-[10px] text-[#6b7488]">▾</span>
      </button>

      {open && (
        <div role="dialog" aria-label={t.libraryHeading} className={`absolute top-full z-50 mt-1.5 flex max-h-[80vh] w-[min(24rem,calc(100vw-1.5rem))] flex-col rounded border border-[#2b3243] bg-[#0d0f14] shadow-2xl shadow-black/60 ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {extra && <div className="shrink-0 border-b border-[#1e232e] p-1" onClick={(e) => { if ((e.target as HTMLElement).closest('[data-menu-close]')) setOpen(false) }}>{extra}</div>}
          <div className="shrink-0 border-b border-[#1e232e] px-3 py-2">
            <div className="text-[11px] text-[#6b7488]">
              {t.libraryHeading}
            </div>
            {searchable && (
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchLibrary}
                spellCheck={false}
                className="mt-1.5 w-full rounded border border-[#1e232e] bg-[#07080b] px-2 py-1 text-[12px] text-[#e6ebf5] outline-none placeholder:text-[#3d4552] focus:border-[#3ddc97]/50"
              />
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {entries.length === 0 ? (
              <div className="px-3 py-4 text-[12px] text-[#6b7488]">{t.libraryEmpty}</div>
            ) : filtered.length === 0 ? (
              <div className="px-3 py-4 text-[12px] text-[#6b7488]">{fill(t.libraryNoMatch, { q: query })}</div>
            ) : (
              filtered.map((entry) => {
                const s = entry.song
                const isCurrent = entry.versions.some((v) => v.id === currentId)
                return (
                  <div
                    key={s.id}
                    className={`group flex items-center gap-2 border-b border-[#1e232e] px-3 py-2 last:border-b-0 ${
                      isCurrent ? 'bg-[#12151c]' : ''
                    }`}
                  >
                    {editing === s.id ? (
                      <input
                        autoFocus
                        defaultValue={s.title}
                        aria-label={`Rename ${s.title}`}
                        onBlur={(e) => {
                          renameAll(entry, e.target.value)
                          setEditing(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur()
                          if (e.key === 'Escape') {
                            e.stopPropagation()
                            setEditing(null)
                          }
                        }}
                        className="min-w-0 flex-1 rounded border border-[#3ddc97]/50 bg-[#0a0c10] px-1.5 py-1 text-[12.5px] text-[#e6ebf5] outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onOpen(s)
                          setOpen(false)
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <div className="truncate text-[12.5px] text-[#e6ebf5]">{s.title}</div>
                        <div className="font-mono text-[10px] text-[#4c5567]">
                          {new Date(s.savedAt).toLocaleDateString()}
                          {s.centre ? ` · ${s.centre.tonic} ${s.centre.mode}` : ''}
                          {s.auto === false ? ' · saved' : ''}
                          {entry.versions.length > 1
                            ? ` · ${fill(t.libraryVersions, { n: String(entry.versions.length) })}`
                            : ''}
                        </div>
                      </button>
                    )}
                    {/*
                      Identification knows 1,089 songs from corpora that stop
                      around 1991, so for anything modern the name is a guess
                      off the sheet. A guess you cannot correct is worse than
                      no guess.
                    */}
                    <button
                      type="button"
                      onClick={() => setEditing(s.id)}
                      className="cursor-pointer px-1 font-mono text-[11px] text-[#4c5567] opacity-0 transition-opacity group-hover:opacity-100 hover:text-[#3ddc97]"
                      aria-label={`Rename ${s.title}`}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAll(entry)}
                      className="cursor-pointer px-1 font-mono text-[11px] text-[#4c5567] opacity-0 transition-opacity group-hover:opacity-100 hover:text-[#ff4d6d]"
                      aria-label={`Delete ${s.title}`}
                    >
                      ✕
                    </button>
                  </div>
                )
              })
            )}
          </div>

          {SYNC_ENABLED && <SyncSection onLibraryChanged={onImported} />}

          <div className="shrink-0 border-t border-[#1e232e] px-3 py-2.5">
            <div className="text-[11px] text-[#6b7488]">{t.librarySection}</div>
            <div className="mt-1.5">
              <Transfer onChanged={onImported} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * The library as a file: take it away, bring it back, or empty it.
 *
 * A file the person holds is the answer to a cleared cache whether or not
 * sync is on, and the only answer for someone who has not paid for it.
 * Emptying sits next to export because that is the order you want them in:
 * take a copy, then wipe. Confirmed first, and red rather than green, because
 * the one thing this must never be is an easy mis-click.
 */
function Transfer({ onChanged }: { onChanged: () => void }) {
  const { t } = useLocale()
  const file = useRef<HTMLInputElement>(null)
  const [said, setSaid] = useState<string | null>(null)

  const save = () => downloadLibrary()

  const load = async (f: File) => {
    try {
      const r = importLibrary(JSON.parse(await f.text()))
      const added = r.songsAdded + r.notesAdded
      setSaid(
        added === 0
          ? 'Nothing new — every song in that file is already here.'
          : `Added ${r.songsAdded} song${r.songsAdded === 1 ? '' : 's'}` +
            (r.notesAdded ? ` and ${r.notesAdded} note${r.notesAdded === 1 ? '' : 's'}` : '') +
            (r.songsSkipped ? `, skipped ${r.songsSkipped} already here` : '') +
            '.',
      )
      onChanged()
    } catch (e) {
      setSaid(e instanceof ImportError ? e.message : 'That file could not be read.')
    }
  }

  const btn =
    'cursor-pointer rounded px-2.5 py-1.5 text-[12.5px] transition-colors'
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          title={t.exportTooltip}
          className={`${btn} text-[#c3cad8] hover:bg-[#161a22] hover:text-[#e6ebf5]`}
        >
          {t.exportLabel}
        </button>
        <button
          type="button"
          onClick={() => file.current?.click()}
          title={t.importTooltip}
          className={`${btn} text-[#c3cad8] hover:bg-[#161a22] hover:text-[#e6ebf5]`}
        >
          {t.importLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!confirm(t.forgetAllConfirm)) return
            forgetEverything()
            onChanged()
          }}
          title={t.forgetAll}
          className={`${btn} ml-auto border-[#1e232e] text-[#6b7488] hover:border-[#ff6b6b] hover:text-[#ff6b6b]`}
        >
          {t.forgetAll}
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        aria-label={t.libraryFile}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void load(f)
          e.target.value = ''
        }}
      />
      {said && (
        <p className="mt-1.5 font-mono text-[9.5px] text-[#8b93a6]" role="status">
          {said}
        </p>
      )}
    </div>
  )
}

/** The Sync section, with its hook inside so nothing sync-shaped runs when the flag is off. */
function SyncSection({ onLibraryChanged }: { onLibraryChanged: () => void }) {
  const { t } = useLocale()
  const sync = useSync({ onLibraryChanged })
  return (
    <div className="shrink-0 border-t border-[#1e232e] px-3 py-2.5">
      <div className="text-[11px] text-[#6b7488]">{t.syncSection}</div>
      <div className="mt-1.5">
        <SyncPanelView sync={sync} open={syncOpen()} />
      </div>
    </div>
  )
}
