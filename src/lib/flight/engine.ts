/**
 * Chord flight, part 6: one frame, start to finish, and the one world a
 * page shares.
 *
 * `drawFlight` reads the frame from the timeline at song time `t`, has the
 * 3D world draw the tunnel and the gates (or the 2D tunnel, when there is
 * no WebGL), copies that into the caller's canvas and draws the clock over
 * it. The song view calls it every animation frame; the gallery calls it
 * once per cover and every frame for the one cover being previewed.
 */

import { FLIGHT_SPEED, frameAt, type FrameState } from './geometry'
import { drawFallbackWorld, drawHud, DEFAULT_LABELS, type Labels } from './render2d'
import type { FlightTimeline } from './timeline'
import type { FlightWorld } from './world3d'

export interface FlightView {
  timeline: FlightTimeline
  /** Song time, seconds: the canonical clock's reading. */
  t: number
  /** Distance flown: decoration, advanced only while playing. */
  travel: number
  reduced: boolean
  loop?: boolean
  labels?: Labels
  cover?: boolean
  wordmark?: boolean
  /** Paused: see render2d HudOptions.still. */
  still?: boolean
  /** The chord a transport plays next, overriding the song's order (see geometry.frameAt). */
  after?: number | null
  /** The world's resolution, when the caller knows it (the reel renders at video size); otherwise worldPixelRatio. */
  pixelRatio?: number
}

export type WorldKind = 'webgl' | '2d'

let shared: Promise<FlightWorld | null> | null = null
let sharedWorld: FlightWorld | null = null
let users = 0

/**
 * The page's world, created on first use and shared: three.js is fetched
 * then, not with the app. Null when WebGL is unavailable — the 2D tunnel
 * takes over and nothing else changes.
 */
export function acquireWorld(): Promise<FlightWorld | null> {
  users++
  const pending: Promise<FlightWorld | null> = (shared ??= import('./world3d')
    .then((m) => {
      // Everyone left while three.js was loading: make nothing, hold no GPU.
      if (users === 0 || shared !== pending) return null
      try {
        sharedWorld = new m.FlightWorld()
        return sharedWorld
      } catch {
        return null
      }
    })
    .catch(() => null))
  return pending
}

/** Give the world back; the last user out frees the GPU. */
export function releaseWorld(): void {
  users = Math.max(0, users - 1)
  if (users > 0) return
  sharedWorld?.dispose()
  sharedWorld = null
  shared = null
}

export function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** The world's resolution: full on a desk, less where pixels are many and the GPU is small. */
export function worldPixelRatio(w: number): number {
  const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1
  return w < 520 ? Math.min(dpr, 1.25) : Math.min(dpr, 1.5)
}

/** Draw a frame into ctx (already scaled to CSS pixels, w × h). */
export function drawFlight(ctx: CanvasRenderingContext2D, w: number, h: number, view: FlightView, world: FlightWorld | null): { frame: FrameState; kind: WorldKind } {
  const frame = frameAt(view.timeline, view.t, { loop: view.loop, reduced: view.reduced, after: view.after })
  let kind: WorldKind = '2d'
  if (world && !world.lost) {
    try {
      if (world.render({ frame, w, h, travel: view.travel, pulse: view.t, speed: FLIGHT_SPEED, reduced: view.reduced, songId: view.timeline.songId }, view.pixelRatio ?? worldPixelRatio(w))) {
        ctx.drawImage(world.canvas, 0, 0, w, h)
        kind = 'webgl'
      }
    } catch {
      world.lost = true
    }
  }
  if (kind === '2d') drawFallbackWorld(ctx, w, h, frame, { travel: view.travel, speed: FLIGHT_SPEED, reduced: view.reduced })
  drawHud(ctx, w, h, frame, { reduced: view.reduced, labels: view.labels ?? DEFAULT_LABELS, cover: view.cover, wordmark: view.wordmark, still: view.still })
  return { frame, kind }
}

/** Size a canvas's backing store to its box; returns the CSS size, or null when it has none. */
export function fitCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, maxRatio = 2): { w: number; h: number } | null {
  const box = canvas.getBoundingClientRect()
  const w = Math.round(box.width)
  const h = Math.round(box.height)
  if (w < 2 || h < 2) return null
  const dpr = Math.min(typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1, maxRatio)
  const bw = Math.round(w * dpr)
  const bh = Math.round(h * dpr)
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw
    canvas.height = bh
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { w, h }
}
