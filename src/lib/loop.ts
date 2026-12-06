/**
 * Section loop playback (phase 73, C1): the smallest transport that is
 * worth having. The selected section's chords, one voicing each, one bar
 * each, at a tempo; loop on or off; stop. No drum, no rhythm inside the
 * bar, nothing to seek. The timer is injected so tests own the clock and
 * the app hands in `setTimeout`.
 */

export const TEMPO_MIN = 60
export const TEMPO_MAX = 160
export const TEMPO_DEFAULT = 90
/** Beats in a bar; every chord gets one bar. */
export const BEATS_PER_CHORD = 4

export const beatMs = (bpm: number): number => 60_000 / bpm

export interface LoopDeps {
  play: (pitches: string[]) => void
  schedule?: (fn: () => void, ms: number) => number
  cancel?: (id: number) => void
}

export class SectionLoop {
  #deps: Required<LoopDeps>
  #pending: number | null = null
  #chords: string[][] = []
  #at = 0
  #loop = false
  #bpm = TEMPO_DEFAULT
  #playing = false
  /** Called after each chord sounds, with its index — the UI highlights it. */
  onStep: ((index: number) => void) | null = null
  onStop: (() => void) | null = null

  constructor(deps: LoopDeps) {
    this.#deps = {
      play: deps.play,
      schedule: deps.schedule ?? ((fn, ms) => window.setTimeout(fn, ms)),
      cancel: deps.cancel ?? ((id) => window.clearTimeout(id)),
    }
  }

  get playing(): boolean {
    return this.#playing
  }
  get bpm(): number {
    return this.#bpm
  }
  get index(): number {
    return this.#at
  }

  /** Begin from the first chord; a running loop is replaced. */
  start(chords: string[][], { bpm = TEMPO_DEFAULT, loop = false }: { bpm?: number; loop?: boolean } = {}): void {
    this.stop()
    if (chords.length === 0) return
    this.#chords = chords
    this.#bpm = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(bpm)))
    this.#loop = loop
    this.#at = 0
    this.#playing = true
    this.#step()
  }

  setTempo(bpm: number): void {
    this.#bpm = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(bpm)))
  }
  setLoop(loop: boolean): void {
    this.#loop = loop
  }

  stop(): void {
    if (this.#pending !== null) this.#deps.cancel(this.#pending)
    this.#pending = null
    const was = this.#playing
    this.#playing = false
    if (was) this.onStop?.()
  }

  #step = (): void => {
    if (!this.#playing) return
    this.#deps.play(this.#chords[this.#at])
    this.onStep?.(this.#at)
    const next = this.#at + 1
    if (next >= this.#chords.length && !this.#loop) {
      // The last bar rings out, then the loop is over.
      this.#pending = this.#deps.schedule(() => {
        this.#pending = null
        this.stop()
      }, beatMs(this.#bpm) * BEATS_PER_CHORD)
      return
    }
    this.#pending = this.#deps.schedule(() => {
      this.#pending = null
      this.#at = next >= this.#chords.length ? 0 : next
      this.#step()
    }, beatMs(this.#bpm) * BEATS_PER_CHORD)
  }
}

/**
 * Where the loop goes after step `k` of `chords` (chord ordinals, in playing
 * order): the next one, back to the first when repeating, or nowhere (null)
 * when this is the last bar. The chord flight previews it.
 */
export function nextInLoop(chords: number[], k: number, repeat: boolean): number | null {
  if (k + 1 < chords.length) return chords[k + 1]
  return repeat && chords.length > 0 ? chords[0] : null
}
