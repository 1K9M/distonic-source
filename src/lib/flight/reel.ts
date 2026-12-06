/**
 * The shared reel (flag `flight.video`, D493): the song's chord flight as a
 * video file with its chords strummed, made on the visitor's device and
 * handed to the share sheet with the link.
 *
 * Nothing leaves the device to make it. Each frame is drawn by the same
 * `drawFlight` the song view uses, at a fixed rate and song time — not
 * recorded off the screen in real time — so a slow phone makes the same
 * video as a fast one, only later. The sound is the app's own Karplus-Strong
 * strum (audio.ts), one chord per bar at the pace the flight shows, mixed
 * here in plain arithmetic. Mediabunny (WebCodecs + an MP4 writer) is
 * fetched only when a reel is asked for.
 *
 * A reel is at most a minute of song, cut at a chord's end, then a short
 * tail where the last chord rings and the frame closes on the title and the
 * site's name. Like the view, it is a demonstration pace, not a recording.
 */

import { renderChord, SAMPLE_RATE } from '../audio'
import { acquireWorld, drawFlight, releaseWorld } from './engine'
import { FLIGHT_SPEED } from './geometry'
import type { Labels } from './render2d'
import { seedOf, type FlightTimeline } from './timeline'

export const REEL_FPS = 30
/** The longest stretch of song a reel holds: what a reel or story takes comfortably. */
export const REEL_MAX_SECONDS = 60
/** After the last chord: it rings, and the frame closes on the title. */
export const REEL_TAIL_SECONDS = 2.5
/** How long one strum rings: the loop's own (audio.ts renderChord's default). */
const RING_SECONDS = 2.2
/** Fade to silence over the reel's last second. */
const FADE_SECONDS = 1
const PEAK = 0.8
/** The reel draws at twice its CSS size: 720 × 1280 portrait, 960 × 960 square (the same number of pixels). */
const SCALE = 2
/**
 * Fixed rates, not a quality level: a browser's "high" was 10 Mbit/s here,
 * 24 MB for 18 s. At these a full minute is about 16 MB — what a messenger
 * takes as a video rather than as a file.
 */
const VIDEO_BITRATE = 2_000_000
const AUDIO_BITRATE = 128_000

export type ReelFormat = 'portrait' | 'square'

export interface ReelPlan {
  /** The song as the reel holds it: the first chords, at most REEL_MAX_SECONDS. */
  timeline: FlightTimeline
  /** Where the song part ends; the tail runs from here. */
  songSeconds: number
  /** The whole reel, tail included. */
  seconds: number
  frames: number
  /** Drawing size (CSS pixels) and the encoded size. */
  cssWidth: number
  cssHeight: number
  width: number
  height: number
}

/** The reel's shape: which chords, how long, how big. Null when there is nothing to fly through. */
export function planReel(timeline: FlightTimeline, format: ReelFormat): ReelPlan | null {
  const all = timeline.chords
  if (all.length === 0) return null
  let n = 0
  while (n < all.length && all[n].startSeconds + all[n].durationSeconds <= REEL_MAX_SECONDS + 1e-6) n++
  // A first chord longer than the cap is kept, cut at the cap.
  const chords = n > 0 ? all.slice(0, n) : [{ ...all[0], durationSeconds: Math.min(all[0].durationSeconds, REEL_MAX_SECONDS) }]
  const last = chords[chords.length - 1]
  const songSeconds = last.startSeconds + last.durationSeconds
  const seconds = songSeconds + REEL_TAIL_SECONDS
  const [cssWidth, cssHeight] = format === 'portrait' ? [360, 640] : [480, 480]
  return {
    timeline: { ...timeline, chords, durationSeconds: songSeconds },
    songSeconds,
    seconds,
    frames: Math.round(seconds * REEL_FPS),
    cssWidth,
    cssHeight,
    width: cssWidth * SCALE,
    height: cssHeight * SCALE,
  }
}

/**
 * The reel's sound, mono at SAMPLE_RATE: each chord strummed at its start,
 * ringing as the loop's does, overlapping into the next; then one level for
 * the whole and a fade to silence at the end. `pitches` is indexed by the
 * chord's source ordinal; a chord with none (unknown) is silent.
 */
export function mixReel(plan: ReelPlan, pitches: ReadonlyArray<readonly string[] | null | undefined>): Float32Array {
  const out = new Float32Array(Math.ceil(plan.seconds * SAMPLE_RATE))
  for (const c of plan.timeline.chords) {
    const p = pitches[c.source]
    if (!p || p.length === 0) continue
    const strum = renderChord([...p], RING_SECONDS)
    const at = Math.round(c.startSeconds * SAMPLE_RATE)
    const len = Math.min(strum.length, out.length - at)
    for (let i = 0; i < len; i++) out[at + i] += strum[i]
  }
  let peak = 0
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  const gain = peak > 1e-4 ? PEAK / peak : 0
  const fade = Math.round(FADE_SECONDS * SAMPLE_RATE)
  for (let i = 0; i < out.length; i++) {
    const left = out.length - i
    out[i] *= gain * (left < fade ? left / fade : 1)
  }
  return out
}

export interface ReelInput {
  timeline: FlightTimeline
  format: ReelFormat
  /** Strummed pitches per chord, by the chord's source ordinal (stackPitches of its notes). */
  pitches: ReadonlyArray<readonly string[] | null | undefined>
  labels: Labels
  /** The closing card: the song's name. */
  title: string
  /** The closing card's second line. */
  site: string
  /** 0–1, as frames are encoded. */
  onProgress?: (done: number) => void
  signal?: AbortSignal
}

export type ReelResult = { ok: true; file: File } | { ok: false; reason: 'unsupported' | 'cancelled' | 'failed' }

/** The reel as an MP4 file, or why not. */
export async function makeReel(input: ReelInput): Promise<ReelResult> {
  const plan = planReel(input.timeline, input.format)
  if (!plan) return { ok: false, reason: 'failed' }
  const mb = await import('./mux').catch(() => null)
  if (!mb) return { ok: false, reason: 'failed' }
  const size = { width: plan.width, height: plan.height }
  const [videoCodec, audioCodec] = await Promise.all([
    mb.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { ...size, frameRate: REEL_FPS, bitrate: VIDEO_BITRATE }).catch(() => null),
    mb.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 1, sampleRate: SAMPLE_RATE, bitrate: AUDIO_BITRATE }).catch(() => null),
  ])
  if (!videoCodec || !audioCodec) return { ok: false, reason: 'unsupported' }

  const canvas = document.createElement('canvas')
  canvas.width = plan.width
  canvas.height = plan.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return { ok: false, reason: 'unsupported' }

  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() })
  const video = new mb.CanvasSource(canvas, { codec: videoCodec, bitrate: VIDEO_BITRATE, keyFrameInterval: 2 })
  const audio = new mb.AudioSampleSource({ codec: audioCodec, bitrate: AUDIO_BITRATE })
  output.addVideoTrack(video, { frameRate: REEL_FPS })
  output.addAudioTrack(audio)
  if (input.title) output.setMetadataTags({ title: input.title })

  const world = await acquireWorld()
  const cancelled = () => input.signal?.aborted === true
  try {
    await output.start()

    // Sound first, in one-second pieces: the writer interleaves it with the frames.
    const sound = mixReel(plan, input.pitches)
    for (let at = 0; at < sound.length; at += SAMPLE_RATE) {
      const data = sound.slice(at, Math.min(sound.length, at + SAMPLE_RATE))
      const sample = new mb.AudioSample({ data, format: 'f32', numberOfChannels: 1, sampleRate: SAMPLE_RATE, timestamp: at / SAMPLE_RATE })
      await audio.add(sample)
      sample.close()
    }

    const travel0 = seedOf(plan.timeline.songId) % 900
    const end = plan.songSeconds - 1e-3
    for (let f = 0; f < plan.frames; f++) {
      if (cancelled()) {
        await output.cancel()
        return { ok: false, reason: 'cancelled' }
      }
      const t = f / REEL_FPS
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
      drawFlight(
        ctx,
        plan.cssWidth,
        plan.cssHeight,
        { timeline: plan.timeline, t: Math.min(t, end), travel: travel0 + t * FLIGHT_SPEED, reduced: false, labels: input.labels, wordmark: true, pixelRatio: SCALE },
        world,
      )
      if (t > plan.songSeconds) drawClosing(ctx, plan.cssWidth, plan.cssHeight, (t - plan.songSeconds) / REEL_TAIL_SECONDS, input.title, input.site)
      await video.add(t, 1 / REEL_FPS)
      input.onProgress?.((f + 1) / plan.frames)
      // Let the page breathe: the progress repaints and Cancel can be pressed.
      if (f % 6 === 5) await new Promise((r) => setTimeout(r, 0))
    }
    await output.finalize()
    const buffer = output.target.buffer
    if (!buffer) return { ok: false, reason: 'failed' }
    const mime = (await output.getMimeType().catch(() => 'video/mp4')).split(';')[0]
    return { ok: true, file: new File([buffer], `${fileName(input.title)}.mp4`, { type: mime }) }
  } catch {
    if (cancelled()) return { ok: false, reason: 'cancelled' }
    await output.cancel().catch(() => {})
    return { ok: false, reason: 'failed' }
  } finally {
    releaseWorld()
  }
}

/** The tail: the frame darkens and closes on the song's name and the site's. `p` runs 0 → 1. */
function drawClosing(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, title: string, site: string) {
  const a = Math.min(1, Math.max(0, (p - 0.1) / 0.4))
  if (a <= 0) return
  ctx.save()
  ctx.fillStyle = `rgba(7, 12, 21, ${0.82 * a})`
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha = a
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const unit = Math.min(w, h) / 360
  if (title) {
    ctx.fillStyle = '#e6ebf5'
    ctx.font = `400 ${Math.round(26 * unit)}px Georgia, 'Times New Roman', serif`
    ctx.fillText(fit(ctx, title, w * 0.84), w / 2, h / 2 - 16 * unit)
  }
  ctx.fillStyle = '#3ddc97'
  ctx.font = `600 ${Math.round(15 * unit)}px ui-sans-serif, system-ui, -apple-system, sans-serif`
  ctx.fillText(site, w / 2, h / 2 + (title ? 20 : 0) * unit)
  ctx.restore()
}

/** Shorten with an ellipsis until it fits. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let s = text
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1)
  return `${s.trimEnd()}…`
}

/** A file name a phone will keep: letters, digits, dashes. */
export function fileName(title: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return base ? `${base}-distonic` : 'distonic-flight'
}
