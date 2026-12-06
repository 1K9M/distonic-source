import { exportNotesMarkdown, type Note } from '../lib/notes'
import { useLocale } from '../lib/i18n/useLocale'

/**
 * Every note you have written, across every song, newest first.
 *
 * Over months this is the most valuable thing in the app: a record of what was
 * actually hard, in your words, rather than what the analyser thinks is
 * interesting. The export exists because there is no server behind any of
 * this — a cleared browser is the one failure mode worth designing against,
 * and Markdown outlives the tool.
 */
export function NotesIndex({
  notes,
  currentSongKey,
  onJump,
  onDelete,
  onClose,
}: {
  notes: Note[]
  currentSongKey: string | null
  /** Only offered for notes in the song already open; others say where they live. */
  onJump: (note: Note) => void
  onDelete: (id: string) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const download = () => {
    const blob = new Blob([exportNotesMarkdown(notes)], { type: 'text/markdown' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `harmony-notes-${new Date().toISOString().slice(0, 10)}.md`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <aside
      aria-label={t.yourNotes}
      className="flex w-72 shrink-0 flex-col border-l border-[#1e232e] bg-[#0a0c10]"
    >
      <div className="flex items-center justify-between border-b border-[#1e232e] px-3 py-2">
        <span className="font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase">
          your notes {notes.length > 0 && <span className="text-[#3ddc97]">{notes.length}</span>}
        </span>
        <div className="flex items-center gap-2">
          {notes.length > 0 && (
            <button
              type="button"
              onClick={download}
              title={t.notesExportTooltip}
              className="cursor-pointer font-mono text-[9.5px] tracking-wider text-[#4c5567] uppercase hover:text-[#3ddc97]"
            >
              export
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="cursor-pointer px-1 font-mono text-[11px] text-[#4c5567] hover:text-[#e6ebf5]"
          >
            ✕
          </button>
        </div>
      </div>

      {notes.length === 0 ? (
        <p className="px-3 py-3 text-[11.5px] leading-relaxed text-[#4c5567]">
          Nothing written yet. Click a chord and add a note — what you were
          working on, why a change caught you out, a fingering that only works
          one way.
        </p>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {notes.map((n) => {
            const here = n.songKey === currentSongKey
            const at =
              n.anchor.kind === 'section'
                ? n.anchor.section
                : `${n.anchor.symbol} · ${n.anchor.section}`
            return (
              <div
                key={n.id}
                className="group border-b border-[#12151c] px-3 py-2.5 transition-colors hover:bg-[#12151c]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJump(n)}
                    disabled={!here}
                    title={here ? 'Jump to it' : `In ${n.songTitle} — open that song first`}
                    className={`truncate text-left font-mono text-[10.5px] ${
                      here
                        ? 'cursor-pointer text-[#3ddc97] hover:underline'
                        : 'cursor-default text-[#4c5567]'
                    }`}
                  >
                    {at}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(n.id)}
                    aria-label={`Delete note on ${at}`}
                    className="shrink-0 cursor-pointer font-mono text-[10px] text-[#2b3243] opacity-0 group-hover:opacity-100 hover:text-[#ff6b6b]"
                  >
                    ✕
                  </button>
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed break-words whitespace-pre-wrap text-[#c3cad8]">
                  {n.text}
                </p>
                <div className="mt-1 truncate font-mono text-[9.5px] text-[#3d4552]">
                  {n.songTitle} · {relative(n.updatedAt)}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </aside>
  )
}

function relative(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return new Date(ts).toISOString().slice(0, 10)
}
