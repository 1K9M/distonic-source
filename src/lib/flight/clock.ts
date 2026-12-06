/**
 * Chord flight, part 3: the one clock. Song time in seconds, from a
 * monotonic source, so a pause, a seek or a dropped frame never drifts the
 * picture from the transport. Shape, title and slider all read `time()`.
 */

export class FlightClock {
  #offset = 0
  #epoch = 0
  #playing = false
  #now: () => number
  duration: number
  loop: boolean

  constructor(duration: number, { loop = false, now = () => performance.now() }: { loop?: boolean; now?: () => number } = {}) {
    this.duration = Math.max(0, duration)
    this.loop = loop
    this.#now = now
  }

  get playing(): boolean {
    return this.#playing
  }

  /** Song time now. Wraps when looping; otherwise stops at the end and pauses there. */
  time(): number {
    if (!this.#playing) return this.#offset
    const t = this.#offset + (this.#now() - this.#epoch) / 1000
    if (this.duration <= 0) return 0
    if (t < this.duration) return t
    if (this.loop) return t % this.duration
    this.#offset = this.duration
    this.#playing = false
    return this.duration
  }

  play(): void {
    if (this.#playing) return
    // Play at the end starts again from the top.
    if (!this.loop && this.#offset >= this.duration) this.#offset = 0
    this.#epoch = this.#now()
    this.#playing = true
  }

  pause(): void {
    if (!this.#playing) return
    this.#offset = this.time()
    this.#playing = false
  }

  seek(t: number): void {
    const clamped = Math.max(0, Math.min(this.duration, Number.isFinite(t) ? t : 0))
    this.#offset = this.loop && clamped >= this.duration ? 0 : clamped
    this.#epoch = this.#now()
  }

  /** A new song or a new pace: keep the position as a fraction of the song. */
  rescale(duration: number): void {
    const was = this.duration > 0 ? this.time() / this.duration : 0
    this.duration = Math.max(0, duration)
    this.seek(was * this.duration)
  }
}
