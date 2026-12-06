/**
 * Where the library lives, in one line — and, for a browser with sync on,
 * where it stands and the two things you can do about it.
 *
 * For everyone else this is the only change sync makes to the app: one
 * sentence and a link. No badge, no count, no nag.
 *
 * There is no dialog here any more. Signing in is a server page reached by
 * the link, the key arrives by itself, and the person types nothing
 * (ADR-012).
 */
import { useLocale } from '../lib/i18n/useLocale'
import { type Sync, syncOpen, useSync } from '../lib/sync/useSync'

export function SyncPanel({ onLibraryChanged }: { onLibraryChanged: () => void }) {
  const sync = useSync({ onLibraryChanged })
  return <SyncPanelView sync={sync} open={syncOpen()} />
}

const button =
  'inline-block cursor-pointer rounded border px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors'
const primaryBtn = `${button} border-[#3ddc97] text-[#3ddc97] hover:bg-[#3ddc97]/10`

const DOT: Record<string, string> = {
  idle: '#3ddc97',
  syncing: '#ffb020',
  error: '#ffb020',
  lapsed: '#ffb020',
  conflict: '#ff6b6b',
}

/** Split from the hook so the states can be rendered without a network. */
export function SyncPanelView({ sync, open = true }: { sync: Sync; open?: boolean }) {
  const { t } = useLocale()
  const { state } = sync

  if (state.status === 'off' && !open) {
    /*
      Under development: the words, greyed, and nothing to click. Sales are
      not open, and a link to a page that says "not yet" is worse than no
      link. `aria-disabled` so a screen reader hears the same thing.
    */
    return (
      <div data-sync="soon" aria-disabled="true" className="opacity-60">
        <p className="flex items-center gap-2 text-[11.5px] leading-snug text-[#6b7488]">
          <span className="rounded-sm border border-[#2b3243] px-1.5 py-px font-mono text-[9px] tracking-[0.16em] text-[#6b7488] uppercase">
            {t.syncSoon}
          </span>
        </p>
        <p className="mt-1.5 text-[11.5px] leading-snug text-[#6b7488]">{t.syncSoonBlurb}</p>
      </div>
    )
  }

  if (state.status === 'off') {
    return (
      <div data-sync="off">
        <p className="text-[11.5px] leading-snug text-[#8b93a6]">{t.syncLocalOnly}</p>
        <a href="/sync/enable" className={`${primaryBtn} mt-2`}>
          {t.syncTurnOn}
        </a>
      </div>
    )
  }

  const link = 'cursor-pointer font-mono text-[9.5px] tracking-wider uppercase hover:text-[#3ddc97]'
  const status = (() => {
    switch (state.status) {
      case 'idle':
        return t.syncSynced
      case 'syncing':
        return t.syncSyncing
      case 'error':
        return state.reason === 'network' ? t.syncOffline : t.syncNotSynced
      case 'lapsed':
        return t.syncLapsed
      case 'conflict':
        return state.reason === 'precondition' ? t.syncConflictOther : t.syncConflictKey
    }
  })()

  return (
    <div className="text-[11.5px] leading-snug text-[#8b93a6]" data-sync={state.status}>
      <p className="flex items-center gap-2">
        <span
          aria-hidden
          className="inline-block h-2 w-2 shrink-0 rounded-full"
          style={{ background: DOT[state.status] ?? '#4c5567' }}
        />
        <span className="text-[#c3cad8]">{status}</span>
        {state.status === 'error' && state.reason && (
          <span className="font-mono text-[9.5px] text-[#4c5567]">{state.reason}</span>
        )}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[#4c5567]">
        {state.status !== 'syncing' && (
          <button type="button" className={link} onClick={() => void sync.syncNow()}>
            {t.syncNow}
          </button>
        )}
        <a href="/sync/disable" className={link}>
          {t.syncTurnOff}
        </a>
      </p>
    </div>
  )
}
