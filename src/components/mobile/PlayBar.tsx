import { fill } from '../../lib/i18n/chrome'
import { useLocale } from '../../lib/i18n/useLocale'
import { TEMPO_MAX, TEMPO_MIN } from '../../lib/loop'
import { TransposeControls } from '../ContextStrip'
import { Popover } from '../Popover'

/**
 * Phase 91, block 6: the phone's transport, pinned to the bottom — ▶ Play
 * (green), the tempo, then the section loop and ⋯ (transpose, capo) at the
 * right. 56px plus the home-indicator inset; the song column ends that much
 * higher so its last line is never under it.
 */
export function PlayBar({
  playing,
  onPlay,
  onStop,
  bpm,
  onTempo,
  repeat,
  onRepeat,
  sectionName,
  transposeBy,
  onTranspose,
  capo,
  onCapo,
  soundingKey,
  shapeKeyLabel,
}: {
  playing: boolean
  onPlay: () => void
  onStop: () => void
  bpm: number
  onTempo: (bpm: number) => void
  repeat: boolean
  onRepeat: (v: boolean) => void
  sectionName: string
  transposeBy: number
  onTranspose: (k: number) => void
  capo: number
  onCapo: (n: number) => void
  soundingKey: string
  shapeKeyLabel: string | null
}) {
  const { t } = useLocale()
  const touched = transposeBy !== 0 || capo !== 0
  const square = 'flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-md text-[15px] transition-colors'
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-[#1e2530] bg-[#0d1117] px-3"
      style={{ height: 'calc(56px + env(safe-area-inset-bottom, 0px))', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      data-play-bar
    >
      <button
        type="button"
        onClick={playing ? onStop : onPlay}
        aria-pressed={playing}
        title={fill(t.loopPlay, { section: sectionName.toLowerCase() })}
        className={`flex h-11 cursor-pointer items-center gap-2 rounded-md px-4 text-[15px] font-semibold transition-colors ${playing ? 'bg-[#141a21] text-[#e6e9ee]' : 'bg-[#7ad898] text-[#0b0e12] hover:bg-[#8be0a4]'}`}
        data-play
      >
        <span aria-hidden>{playing ? '■' : '▶'}</span>
        {playing ? t.loopStop : t.play}
      </button>
      <Popover
        up
        panelLabel={t.tempoLabel}
        width={220}
        buttonClassName={`${square} gap-1.5 border border-[#1e2530] bg-[#141a21] px-3 text-[#e6e9ee]`}
        label={
          <>
            {fill(t.bpmPill, { bpm: String(bpm) })}
            <span aria-hidden className="text-[10px] text-[#a7b0bd]">▴</span>
          </>
        }
        data-tempo-pill=""
      >
        <label className="flex items-center gap-2 text-[14px] text-[#a7b0bd]">
          {t.loopTempo}
          <input
            type="number"
            inputMode="numeric"
            min={TEMPO_MIN}
            max={TEMPO_MAX}
            value={bpm}
            onChange={(e) => onTempo(Number(e.target.value))}
            aria-label={t.loopTempo}
            className="min-h-11 w-24 rounded border border-[#1e2530] bg-[#0b0e12] px-2 text-[16px] text-[#e6e9ee] outline-none focus:border-[#7ad898]"
          />
        </label>
      </Popover>
      <span className="flex-1" />
      <button
        type="button"
        onClick={() => onRepeat(!repeat)}
        aria-pressed={repeat}
        aria-label={t.loopSection}
        title={t.loopSection}
        className={`${square} w-11 border ${repeat ? 'border-[#7ad898] bg-[#12261a] text-[#8be0a4]' : 'border-[#1e2530] text-[#a7b0bd]'}`}
        data-loop
      >
        <span aria-hidden>⟲</span>
      </button>
      <Popover
        up
        align="right"
        ariaLabel={t.moreControlsFull}
        width={280}
        buttonClassName={`${square} relative w-11 text-[20px] text-[#a7b0bd] hover:bg-[#141a21]`}
        label={
          <>
            <span aria-hidden>⋯</span>
            {touched && <span aria-hidden data-more-dot className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#7ad898]" />}
          </>
        }
        data-more-controls=""
      >
        <div className="text-[14px] [&_button]:min-h-11 [&_button]:min-w-11 [&_select]:min-h-11 [&_span]:text-[14px]">
          <TransposeControls transposeBy={transposeBy} onTranspose={onTranspose} capo={capo} onCapo={onCapo} repeat={repeat} onRepeat={onRepeat} soundingKey={soundingKey} shapeKeyLabel={shapeKeyLabel} withRepeat={false} />
        </div>
      </Popover>
    </div>
  )
}
