import { useState } from 'react'
import { useLocale } from '../lib/i18n/useLocale'
import { UNNAMED } from '../lib/title'
import { SAMPLES } from '../lib/samples'
import type { StoredSong } from '../lib/storage'

export interface PastePanelProps {
  value: string
  onChange: (v: string) => void
  onAnalyse: () => void
  onClear: () => void
  /**
   * Go back without changing anything.
   *
   * Only offered when there is a song to go back to. Opening the editor from
   * the banner had exactly two ways out — Analyse, or Clear, which wipes the
   * sheet — so a reader who only wanted to look at their chords had to either
   * re-analyse or destroy them. Escape does the same thing.
   */
  onCancelEdit?: () => void
  warnings: string[]
  /** Hides the pitch once there is a song on screen. */
  hasSong: boolean
  songs: StoredSong[]
  /** The one on screen, so the list and the view are visibly the same thing. */
  currentId: string | null
  onRename: (id: string, title: string) => void
  /** A phone: the same editor, tighter. */
  narrow?: boolean
  onOpenSong: (song: StoredSong) => void
}

export function PastePanel({
  value,
  onChange,
  onAnalyse,
  onClear,
  onCancelEdit,
  warnings,
  hasSong,
  songs,
  currentId,
  onRename,
  onOpenSong,
}: PastePanelProps) {
  const { t } = useLocale()
  const [editing, setEditing] = useState<string | null>(null)

  /*
    One thing only: the box you paste into (song-view remodel).

    This used to have a second face — a collapsed band carrying the key, the
    chords of the key, the brief and the transport in slots. All four are now
    the context strip or the key popover, which is where they belong: they are
    about the song on screen, not about editing it.
  */
  return (
    <div className="max-h-[70vh] shrink-0 overflow-y-auto border-b border-[#1e232e] bg-[#0d0f14] p-3 sm:p-5">
      {/*
        Above the box, not below it. Someone arriving from a link is looking at
        a blank textarea and deciding whether to paste into it — the two things
        that decide that are what this does and where what they paste goes, and
        both were sitting under the fold.
      */}
      {!hasSong && (
        <div className="mb-4 max-w-[62ch]">
          <h1 className="text-[19px] leading-snug font-medium text-[#e6ebf5]">
            Paste the chords to a song and see what it is doing.
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#8b93a6]">
            Distonic works out the key, names what every chord is doing in it, puts
            the notes on a fretboard, and explains the interesting ones — at
            whatever depth you want.
          </p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#4c5567]">
            Whatever you paste stays in this browser. There is no account, and the
            page cannot send it anywhere — that is enforced by the browser, not
            promised in a policy.
          </p>
        </div>
      )}
      <div className="flex flex-col gap-5 lg:flex-row">
        <div className="min-w-0 max-w-3xl flex-1">
          <label
            htmlFor="sheet"
            className="mb-2 block font-mono text-[10px] tracking-[0.2em] text-[#4c5567] uppercase"
          >
            paste your chords
          </label>
          <textarea
            id="sheet"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            spellCheck={false}
            // Naming the formats told you nothing you could act on. Showing
            // both shapes does — you paste whatever you have and it reads it.
            placeholder={
              'Paste a chord sheet here — chords over words, or chords in [brackets].\n\n[Verse]\nAm        F         C         G\n\n[Chorus]\n[Am]inline [F]brackets work [C]too'
            }
            className="h-24 w-full resize-none sm:h-44 rounded border border-[#1e232e] bg-[#07080b] p-3 font-mono text-[12.5px] leading-relaxed text-[#e6ebf5] outline-none placeholder:text-[#333c4d] focus:border-[#3ddc97]/50"
                      /*
              A ceiling on what can be pasted at all.

              The parser survives anything — that is tested against generated
              hostile input — but "survives" is not "in a reasonable time", and
              a 20MB paste freezes the reader's own tab before any of that
              matters. 200k characters is far more than any real sheet: the
              longest song in the benchmark corpus is under 4k.
            */
            maxLength={200_000}
/>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={onAnalyse}
              disabled={!value.trim()}
              className="cursor-pointer rounded bg-[#3ddc97] px-4 py-1.5 text-[13px] font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
            >
              {t.analyse}
            </button>
            {hasSong && onCancelEdit && (
              <button
                type="button"
                onClick={onCancelEdit}
                title={t.backToSong}
                className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 text-[13px] text-[#9aa4b8] transition-colors hover:border-[#2b3243] hover:text-[#e6ebf5]"
              >
                {t.cancel}
              </button>
            )}
            <button
              type="button"
              onClick={onClear}
              className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 text-[13px] text-[#9aa4b8] transition-colors hover:border-[#2b3243] hover:text-[#e6ebf5]"
            >
              {t.clearSheet}
            </button>
            <span className="ml-2 font-mono text-[11px] text-[#4c5567]">
              {t.staysHere}
            </span>
            {warnings.length > 0 && (
              <span className="font-mono text-[11px] text-[#ffb020]" title={warnings.slice(0, 8).join('\n')}>
                {warnings.length} line{warnings.length === 1 ? '' : 's'} unread
              </span>
            )}
          </div>
        </div>

        <div className="shrink-0 lg:w-64">
          {/*
            Your own songs come first and are the reason this column exists.
            They were previously only on the empty screen, which you never see
            again once a song is up — so a sheet you had just analysed appeared
            to have vanished.
          */}
          {songs.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 font-mono text-[10px] tracking-[0.2em] text-[#4c5567] uppercase">
                your songs — kept automatically
              </div>
              <div className="flex flex-col gap-1">
                {songs.slice(0, 6).map((s) => {
                  // Which one you are looking at right now. Without this the
                  // list of your songs and the song on screen are two
                  // unconnected things, which is most of why an auto-kept
                  // sheet did not look like it had been kept.
                  const open = s.id === currentId
                  return (
                    <div
                      key={s.id}
                      className={`group flex items-center gap-2 rounded border px-2.5 py-1.5 transition-colors ${
                        open
                          ? 'border-[#3ddc97] bg-[#3ddc97]/[0.06]'
                          : 'border-[#1e232e] hover:border-[#3ddc97]/50'
                      }`}
                    >
                      {/*
                        Renaming lives here as well as in the library, because
                        this is the list you are looking at when you notice the
                        song is called Unnamed.
                      */}
                      {editing === s.id ? (
                        <input
                          autoFocus
                          defaultValue={s.title === UNNAMED ? '' : s.title}
                          placeholder={UNNAMED}
                          aria-label={`Rename ${s.title}`}
                          onBlur={(e) => {
                            onRename(s.id, e.target.value)
                            setEditing(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur()
                            if (e.key === 'Escape') {
                              e.stopPropagation()
                              setEditing(null)
                            }
                          }}
                          className="min-w-0 flex-1 rounded border border-[#3ddc97]/50 bg-[#0a0c10] px-1.5 py-0.5 text-[12.5px] text-[#e6ebf5] outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenSong(s)}
                          title={new Date(s.savedAt).toLocaleString()}
                          className={`min-w-0 flex-1 cursor-pointer truncate text-left text-[12.5px] ${
                            open ? 'text-[#3ddc97]' : 'text-[#e6ebf5]'
                          }`}
                        >
                          {s.title}
                        </button>
                      )}
                      {open && editing !== s.id && (
                        <span className="shrink-0 font-mono text-[9px] tracking-wider text-[#3ddc97] uppercase">
                          open
                        </span>
                      )}
                      {!open && s.auto === false && (
                        <span className="text-[9px] text-[#3ddc97]">★</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditing(s.id)}
                        aria-label={`Rename ${s.title}`}
                        className="shrink-0 cursor-pointer font-mono text-[11px] text-[#4c5567] opacity-0 transition-opacity group-hover:opacity-100 hover:text-[#3ddc97]"
                      >
                        ✎
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="mb-2 font-mono text-[10px] tracking-[0.2em] text-[#4c5567] uppercase">
            samples — progressions only
          </div>
          <div className="flex flex-col gap-1">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange(s.sheet)}
                className="cursor-pointer rounded border border-[#1e232e] px-2.5 py-1.5 text-left transition-colors hover:border-[#2b3243] hover:bg-[#12151c]"
              >
                <div className="text-[12.5px] text-[#e6ebf5]">{s.title}</div>
                <div className="text-[10.5px] leading-snug text-[#6b7488]">{s.blurb}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
