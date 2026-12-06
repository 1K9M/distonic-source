import { Note } from 'tonal'

/**
 * Local synthesis, no dependencies, no sampled assets.
 *
 * Karplus-Strong: a burst of noise fed through a delay line the length of one
 * period, lowpassed on each pass. It is three lines of arithmetic and sounds
 * like a plucked string, which is the right instrument for a tool whose other
 * half is a fretboard.
 *
 * The buffer is rendered in plain JS and handed to Web Audio as a finished
 * AudioBuffer, so no AudioWorklet, no ScriptProcessor, and the synthesis is
 * testable without a browser.
 *
 * Audio is opt-in per session and never fires on load: `AudioEngine` does not
 * construct an AudioContext until `enable()` is called, because browsers treat
 * an unsolicited context as hostile and so should we.
 */

export const SAMPLE_RATE = 44100
const DECAY = 0.996 // per-sample feedback; higher rings longer
const STRUM_MS = 28 // offset between strings, so it reads as a strum

/** One string's pluck, rendered into `out` starting at `offset`. */
export function pluck(
  out: Float32Array,
  offset: number,
  frequency: number,
  seconds: number,
  gain = 1,
): void {
  const period = Math.max(2, Math.round(SAMPLE_RATE / frequency))
  const buf = new Float32Array(period)
  // Deterministic noise burst: a fixed pattern, so tests are reproducible and
  // the same chord sounds the same twice.
  for (let i = 0; i < period; i++) {
    buf[i] = Math.sin(i * 12.9898) * 43758.5453
    buf[i] -= Math.floor(buf[i])
    buf[i] = buf[i] * 2 - 1
  }
  const total = Math.min(Math.floor(seconds * SAMPLE_RATE), out.length - offset)
  let idx = 0
  for (let n = 0; n < total; n++) {
    const next = (idx + 1) % period
    const value = (buf[idx] + buf[next]) * 0.5 * DECAY
    buf[idx] = value
    // Taper the tail so nothing clicks when it stops.
    const fade = n > total - 800 ? (total - n) / 800 : 1
    out[offset + n] += value * gain * fade
    idx = next
  }
}

/** Render a set of scientific pitches as one strummed chord. */
export function renderChord(pitches: string[], seconds = 2.2): Float32Array {
  const length = Math.ceil(seconds * SAMPLE_RATE) + SAMPLE_RATE
  const out = new Float32Array(length)
  const strum = Math.round((STRUM_MS / 1000) * SAMPLE_RATE)
  pitches.forEach((p, i) => {
    const midi = Note.midi(p)
    if (midi === null) return
    const freq = 440 * Math.pow(2, (midi - 69) / 12)
    pluck(out, i * strum, freq, seconds, 0.9 / Math.sqrt(pitches.length))
  })
  // Normalise so a six-string chord is not louder than a three-string one.
  let peak = 0
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  if (peak > 0.001) for (let i = 0; i < out.length; i++) out[i] = (out[i] / peak) * 0.85
  return out
}

/**
 * Pitch classes stacked into something playable.
 *
 * The fretboard hands over real pitches with octaves; a chord from the key
 * palette is only note names. Stacking them upward from the third octave keeps
 * the voicing in the register a guitar actually sits in, and keeps the
 * intervals the right way up — C E G, not C E G an octave apart.
 */
export function stackPitches(notes: string[], from = 3): string[] {
  const out: string[] = []
  let previous = -Infinity
  for (const n of notes) {
    const pc = Note.pitchClass(n)
    let octave = from
    let midi = Note.midi(`${pc}${octave}`) ?? 0
    while (midi <= previous && octave < from + 3) {
      octave += 1
      midi = Note.midi(`${pc}${octave}`) ?? 0
    }
    previous = midi
    out.push(`${pc}${octave}`)
  }
  return out
}

export class AudioEngine {
  #context: AudioContext | null = null
  #enabled = false

  get enabled(): boolean {
    return this.#enabled
  }

  /** True only once a context genuinely exists — what the mute test asserts. */
  get contextCreated(): boolean {
    return this.#context !== null
  }

  /** Must be called from a user gesture. Nothing is constructed before this. */
  enable(): void {
    this.#enabled = true
  }

  disable(): void {
    this.#enabled = false
    this.#context?.close().catch(() => {})
    this.#context = null
  }

  #ensure(): AudioContext | null {
    const Ctor =
      typeof AudioContext !== 'undefined'
        ? AudioContext
        : (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    this.#context ??= new Ctor()
    return this.#context
  }

  /**
   * Phase 91, block 8: iOS starts a context only inside a gesture, and only
   * once something has sounded in it there. Called on the first touch: make
   * the context, resume it and start one silent sample, all inside that
   * touch — so the first chord tapped is heard. A muted engine does nothing.
   */
  unlock(): void {
    if (!this.#enabled) return
    const ctx = this.#ensure()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    try {
      const source = ctx.createBufferSource()
      source.buffer = ctx.createBuffer(1, 1, SAMPLE_RATE)
      source.connect(ctx.destination)
      source.start()
    } catch {
      // A context that cannot make a buffer yet will be resumed by play().
    }
  }

  play(pitches: string[]): void {
    if (!this.#enabled || pitches.length === 0) return
    const ctx = this.#ensure()
    if (!ctx) return

    const fire = () => {
      const data = renderChord(pitches)
      const buffer = ctx.createBuffer(1, data.length, SAMPLE_RATE)
      buffer.getChannelData(0).set(data)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      source.start()
    }

    /**
     * Wait for the context before scheduling into it.
     *
     * A context created inside the first click starts `suspended`, and
     * `resume()` is asynchronous. Firing and forgetting it meant the first
     * chord was scheduled against a clock that had not started yet and was
     * simply never heard — which is why sound appeared to need turning off and
     * on again before it worked.
     */
    if (ctx.state === 'suspended') void ctx.resume().then(fire, () => {})
    else fire()
  }
}
