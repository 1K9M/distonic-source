/**
 * Gallery cards (flag gallery.cards): every card's cover is a still of its
 * own chord flight, and one card at a time may fly.
 *
 * The server writes the cards with each song's chord symbols on them; the
 * pictures are made here, on the visitor's device, through the one world
 * the page shares (a single WebGL context, or the 2D tunnel without one).
 * A cover is painted when its card comes near the screen, a few per frame
 * so scrolling stays smooth; it is repainted only when its size changes.
 *
 * A preview starts on hover or keyboard focus where there is a pointer that
 * hovers, and on the card's play button anywhere — a tap on the cover
 * itself opens the song, as a link should. Starting one stops the last; it
 * stops when its card leaves the screen or the page is hidden. Silent.
 */

import { FlightClock } from '../lib/flight/clock'
import { acquireWorld, drawFlight, fitCanvas, prefersReducedMotion, releaseWorld, type FlightView } from '../lib/flight/engine'
import { FLIGHT_SPEED } from '../lib/flight/geometry'
import { seedOf, timelineFromSymbols, type FlightTimeline } from '../lib/flight/timeline'
import type { FlightWorld } from '../lib/flight/world3d'

/** Milliseconds without scrolling before covers are painted again. */
const SCROLL_QUIET = 150

export type Painter = (canvas: HTMLCanvasElement, view: FlightView, world: FlightWorld | null) => boolean

const paintCanvas: Painter = (canvas, view, world) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const size = fitCanvas(canvas, ctx)
  if (!size) return false
  canvas.dataset.world = drawFlight(ctx, size.w, size.h, view, world).kind
  return true
}

interface Card {
  el: HTMLElement
  canvas: HTMLCanvasElement
  button: HTMLButtonElement | null
  title: string
  timeline: FlightTimeline
  /** Near the screen (within the preload margin): its still should be painted. */
  visible: boolean
  /** Actually on screen: only then may it fly. */
  inView: boolean
  painted: boolean
}

export interface Covers {
  /** The card flying now, if any. */
  active(): HTMLElement | null
  /** Covers painted so far. */
  painted(): number
  stop(): void
  destroy(): void
}

export function bootCovers(
  root: ParentNode = document,
  { paint = paintCanvas, loadWorld = acquireWorld, freeWorld = releaseWorld, hover = canHover() }: { paint?: Painter; loadWorld?: () => Promise<FlightWorld | null>; freeWorld?: () => void; hover?: boolean } = {},
): Covers {
  // The loading shimmer belongs to covers that are coming: without this script there are none (server CSS).
  if (root === document) document.documentElement.classList.add('covers')
  // Read live: a preview started before the reader turns reduced motion on stops flying at the next frame.
  let reduced = prefersReducedMotion()
  const status = root.querySelector<HTMLElement>('[data-browse-status]')
  const cards: Card[] = []
  for (const el of root.querySelectorAll<HTMLElement>('li[data-song]')) {
    const canvas = el.querySelector('canvas')
    if (!canvas) continue
    const symbols = (el.dataset.chords ?? '').split(' ').filter(Boolean)
    const card: Card = {
      el,
      canvas,
      button: el.querySelector<HTMLButtonElement>('button.preview'),
      title: el.querySelector('.title')?.textContent ?? '',
      timeline: timelineFromSymbols(el.dataset.song ?? '', symbols),
      visible: false,
      inView: false,
      painted: false,
    }
    if (card.timeline.chords.length === 0) {
      // Nothing to draw: the card says so in its cover and offers no preview.
      el.classList.add('ready')
      card.button?.remove()
      card.button = null
      continue
    }
    if (card.button) card.button.hidden = false
    cards.push(card)
  }

  let world: FlightWorld | null = null
  let worldReady = false
  let live: Card | null = null
  let pinned = false
  let clock: FlightClock | null = null
  let travel = 0
  let last = 0
  let frame = 0
  let pumping = 0
  let lastScroll = -Infinity
  let settleTimer = 0
  let paintedCount = 0
  let dead = false
  const byEl = new Map(cards.map((c) => [c.el, c]))

  const posterView = (c: Card): FlightView => {
    const first = c.timeline.chords[0]
    // A moment into the first chord: its stars, the shape setting off toward the second, the next gates in depth.
    return { timeline: c.timeline, t: first.startSeconds + first.durationSeconds * 0.55, travel: seedOf(c.timeline.songId) % 900, reduced: false, cover: true }
  }

  const paintPoster = (c: Card) => {
    try {
      if (paint(c.canvas, posterView(c), world)) {
        if (!c.painted) paintedCount++
        c.painted = true
        c.el.classList.add('ready')
        c.el.classList.remove('failed')
      }
    } catch {
      c.el.classList.add('failed')
      c.painted = true
    }
  }

  /**
   * Paint waiting covers in idle time: one per idle slot, another only if
   * the slot still has room. Each copies a frame back from the GPU — cheap in
   * script, but it stalls the frame it lands in — so covers fill in when the
   * page is quiet and never while it scrolls or answers a tap.
   */
  const pump = (deadline?: IdleDeadline) => {
    pumping = 0
    if (dead || !worldReady) return
    // While the page scrolls, wait: idle slots come between scroll frames, and a copy back from the GPU would cost one.
    const since = performance.now() - lastScroll
    if (since < SCROLL_QUIET) {
      if (!settleTimer)
        settleTimer = window.setTimeout(() => {
          settleTimer = 0
          schedule()
        }, SCROLL_QUIET - since)
      return
    }
    let n = 0
    for (const c of cards) {
      if (!c.visible || c.painted || c === live) continue
      if (n > 0 && (live || !deadline || deadline.timeRemaining() < 12)) {
        schedule()
        return
      }
      paintPoster(c)
      n++
    }
  }
  const idle = typeof requestIdleCallback === 'function'
  const schedule = () => {
    if (pumping || dead) return
    pumping = idle ? requestIdleCallback(pump, { timeout: 400 }) : window.setTimeout(pump, 32)
  }
  const unschedule = () => {
    if (!pumping) return
    if (idle) cancelIdleCallback(pumping)
    else clearTimeout(pumping)
    pumping = 0
  }

  const tick = (now: number) => {
    frame = 0
    if (!live || !clock || dead) return
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
    last = now
    if (!reduced) travel += dt * FLIGHT_SPEED
    // Scrolling: hold the picture (the clock keeps time), draw again once the page is still.
    if (performance.now() - lastScroll < SCROLL_QUIET) {
      frame = requestAnimationFrame(tick)
      return
    }
    try {
      paint(live.canvas, { timeline: live.timeline, t: clock.time(), travel, reduced, loop: true }, world)
    } catch {
      live.el.classList.add('failed')
      stop()
      return
    }
    frame = requestAnimationFrame(tick)
  }

  function start(c: Card, byButton: boolean) {
    if (live === c) {
      if (byButton) pinned = true
      return
    }
    stop()
    if (!worldReady || !c.inView) return
    live = c
    pinned = byButton
    clock = new FlightClock(c.timeline.durationSeconds, { loop: true })
    clock.play()
    travel = seedOf(c.timeline.songId) % 900
    last = 0
    c.el.classList.add('live')
    c.button?.setAttribute('aria-pressed', 'true')
    if (byButton && status) status.textContent = `Previewing ${c.title}`
    frame = requestAnimationFrame(tick)
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    const c = live
    live = null
    pinned = false
    clock = null
    if (!c) return
    c.el.classList.remove('live')
    c.button?.setAttribute('aria-pressed', 'false')
    // Back to its still — in idle time like every other still: stopping is what a hover, a focus, a scroll or a
    // hidden page does, and none of them should wait on a copy back from the GPU. Until then it keeps its last frame.
    c.painted = false
    schedule()
  }

  const io =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              const c = byEl.get(e.target as HTMLElement)
              if (!c) continue
              c.visible = e.isIntersecting
            }
            schedule()
          },
          { rootMargin: '300px 0px' },
        )
      : null
  // A second watcher, at the screen's own edge: a preview stops the moment its card leaves the screen.
  const seen =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => {
          for (const e of entries) {
            const c = byEl.get(e.target as HTMLElement)
            if (!c) continue
            c.inView = e.isIntersecting
            if (!c.inView && c === live) stop()
          }
        })
      : null
  for (const c of cards) {
    if (io) io.observe(c.el)
    else c.visible = true
    if (seen) seen.observe(c.el)
    else c.inView = true
  }

  // A new card size means a new still: repaint the ones on screen, later the rest.
  let resizeTimer = 0
  const ro =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          clearTimeout(resizeTimer)
          resizeTimer = window.setTimeout(() => {
            for (const c of cards) if (c !== live) c.painted = false
            schedule()
          }, 150)
        })
      : null
  const grid = root.querySelector('[data-cards]')
  if (ro && grid) ro.observe(grid)

  const cleanups: (() => void)[] = []
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(type, fn)
    cleanups.push(() => el.removeEventListener(type, fn))
  }
  for (const c of cards) {
    if (hover) {
      on(c.el, 'pointerenter', (e) => {
        if (e.pointerType === 'mouse' || e.pointerType === 'pen') start(c, false)
      })
      on(c.el, 'pointerleave', (e) => {
        if ((e.pointerType === 'mouse' || e.pointerType === 'pen') && live === c && !pinned) stop()
      })
      on(c.el, 'focusin', () => start(c, false))
      on(c.el, 'focusout', (e) => {
        if (live === c && !pinned && !c.el.contains(e.relatedTarget as Node | null)) stop()
      })
    }
    if (c.button) {
      const b = c.button
      on(b, 'click', (e) => {
        e.preventDefault()
        if (live === c && (pinned || !hover)) stop()
        else start(c, true)
      })
    }
  }
  const onHidden = () => {
    if (document.hidden) stop()
  }
  document.addEventListener('visibilitychange', onHidden)
  const onScroll = () => {
    lastScroll = performance.now()
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  let motion: MediaQueryList | null = null
  const onMotion = () => {
    reduced = !!motion?.matches
  }
  try {
    motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
    motion?.addEventListener?.('change', onMotion)
  } catch {
    motion = null
  }

  void loadWorld().then((w) => {
    if (dead) return
    world = w
    worldReady = true
    schedule()
  })

  return {
    active: () => live?.el ?? null,
    painted: () => paintedCount,
    stop,
    destroy() {
      if (dead) return
      stop()
      dead = true
      unschedule()
      io?.disconnect()
      seen?.disconnect()
      window.removeEventListener('scroll', onScroll)
      clearTimeout(settleTimer)
      motion?.removeEventListener?.('change', onMotion)
      ro?.disconnect()
      clearTimeout(resizeTimer)
      for (const f of cleanups) f()
      document.removeEventListener('visibilitychange', onHidden)
      world = null
      freeWorld()
    },
  }
}

function canHover(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches
  } catch {
    return false
  }
}
