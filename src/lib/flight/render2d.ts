/**
 * Chord flight, part 5: what is drawn flat — the note clock and its
 * labels, the sounding chord's solid stars, the moving hollow preview, the
 * arrival title — and, where WebGL is not available, a perspective tunnel
 * that does the 3D world's job in canvas 2D.
 *
 * Everything is placed by geometry.ts, so the gates of either world land on
 * the same circle as the stars.
 */

import { angleOf, arrivalAlpha, arrivalDepth, arrivalSpan, clockRadius, colourOf, morph, TAU, type FrameState } from './geometry'
import { pcName, type FlightChord } from './timeline'

export interface Labels {
  /** A pitch class as this chord spells it (localised), or the clock's own name for it. */
  note: (pc: number, chord: FlightChord | null) => string
  /** A chord symbol as the page prints it (letters or solfège). */
  chord: (symbol: string) => string
  /** The line under the title of a chord with no notes. */
  unknown: string
}

export const DEFAULT_LABELS: Labels = {
  note: (pc, chord) => chord?.spelling[pc] ?? pcName(pc),
  chord: (s) => s,
  unknown: 'notes unknown',
}

export interface HudOptions {
  reduced: boolean
  labels: Labels
  /** A still frame (paused): a chord landed on at its very start shows its title at full strength, not at the ramp's first instant. */
  still?: boolean
  /** A still gallery cover: no arrival title. */
  cover?: boolean
  /** The small wordmark at the foot of the frame (the song view's stage; not the gallery). */
  wordmark?: boolean
  /** Glass opacity of the foreground fan. */
  glass?: number
}

const BG = '#070c15'

function star(ctx: CanvasRenderingContext2D, x: number, y: number, pc: number, size: number, alpha: number, hollow: boolean) {
  ctx.globalAlpha = alpha
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 6)
  glow.addColorStop(0, colourOf(pc))
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, size * 6, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, size, 0, TAU)
  ctx.fillStyle = hollow ? '#0b1426' : colourOf(pc)
  ctx.fill()
  ctx.strokeStyle = colourOf(pc)
  ctx.lineWidth = Math.max(1.2, size * 0.36)
  ctx.stroke()
  ctx.globalAlpha = 1
}

/** A chord's fan of glass triangles at radius r, around (cx, cy). */
function fan(ctx: CanvasRenderingContext2D, cx: number, cy: number, pts: { x: number; y: number; pc: number; alpha: number }[], fill: number, stroke: number, width: number) {
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k]
    const b = pts[(k + 1) % pts.length]
    const alpha = Math.min(a.alpha, b.alpha)
    if (pts.length > 2) {
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.closePath()
      ctx.fillStyle = colourOf(a.pc)
      ctx.globalAlpha = fill * alpha
      ctx.fill()
    }
    if (pts.length > 1) {
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.strokeStyle = colourOf(a.pc)
      ctx.globalAlpha = stroke * alpha
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

/**
 * The fallback world: a 2D perspective tunnel, with gates at the radius the
 * 3D camera would show them (`R · D / depth`), so both worlds agree.
 */
export function drawFallbackWorld(ctx: CanvasRenderingContext2D, w: number, h: number, frame: FrameState, { travel, speed, reduced }: { travel: number; speed: number; reduced: boolean }) {
  const cx = w / 2
  const cy = h / 2
  const R = clockRadius(w, h)
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, w, h)
  const neb = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.65)
  neb.addColorStop(0, '#1b2846')
  neb.addColorStop(0.45, '#101a2e')
  neb.addColorStop(1, BG)
  ctx.fillStyle = neb
  ctx.fillRect(0, 0, w, h)

  const pathAt = (z: number) => ({ x: Math.sin(z * 0.033) * 2.2 + Math.sin(z * 0.071) * 0.65, y: Math.sin(z * 0.047) * 1.2 })
  const here = pathAt(travel)
  const ahead = pathAt(travel + 1)
  const slope = { x: ahead.x - here.x, y: ahead.y - here.y }
  const bank = reduced ? 0 : Math.sin(travel * 0.055) * 0.13
  const scale = R / 1
  const project = (a: number, z: number, radius = 5) => {
    const c = pathAt(travel + z)
    const x = Math.cos(a) * radius + c.x - here.x - slope.x * z * 0.7
    const y = Math.sin(a) * radius + c.y - here.y - slope.y * z * 0.7
    const roll = bank + Math.sin(z * 0.018) * 0.07
    const k = scale / Math.max(0.65, z)
    return { x: cx + (x * Math.cos(roll) - y * Math.sin(roll)) * k, y: cy + (x * Math.sin(roll) + y * Math.cos(roll)) * k }
  }
  const line = (a: { x: number; y: number }, b: { x: number; y: number }, colour: string, alpha: number, width: number) => {
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.strokeStyle = colour
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  const gap = 2.3
  const first = Math.floor(travel / gap) + 1
  for (let k = 30; k >= 0; k--) {
    const z = (first + k) * gap - travel
    const fade = Math.min(0.65, 10 / (z + 6))
    for (let p = 0; p < 12; p++) {
      const a = (p * Math.PI) / 6
      const b = ((p + 1) * Math.PI) / 6
      const A = project(a, z)
      const B = project(b, z)
      const C = project(b, z + gap)
      const Dd = project(a, z + gap)
      ctx.beginPath()
      ctx.moveTo(A.x, A.y)
      ctx.lineTo(B.x, B.y)
      ctx.lineTo(C.x, C.y)
      ctx.lineTo(Dd.x, Dd.y)
      ctx.closePath()
      ctx.fillStyle = p % 2 ? '#172739' : '#101d2e'
      ctx.globalAlpha = fade * 0.68
      ctx.fill()
      ctx.globalAlpha = 1
      line(A, B, '#9ab7dd', fade * 0.88, 1.2)
      line(A, Dd, p % 3 === 0 ? '#a0c1d2' : '#45627c', fade * 0.58, p % 3 === 0 ? 1.5 : 0.8)
    }
  }
  const streaks = reduced ? 0 : Math.round(Math.min(220, (w * h) / 900))
  for (let k = 0; k < streaks; k++) {
    const a = k * 2.399963
    const depth = ((((k * 7.73 - travel) % 87) + 87) % 87) + 0.9
    const r = 3.8 + (k % 5) * 0.35
    line(project(a, depth, r), project(a, depth + 0.8 + speed * 0.14, r), '#c8d7e4', Math.min(0.88, 8 / (depth + 4)), Math.max(0.6, 2 / (depth + 0.4)))
  }
  // Gates ahead, far first: the same depth the 3D world uses, projected the same way.
  const D = arrivalDepth(w, h)
  const gates = (reduced ? frame.upcoming.slice(0, 1) : frame.upcoming).map((u) => ({ u, depth: reduced ? D * 2.6 : (u.at - frame.t) * speed + D })).filter((g) => g.depth > D && g.depth < 160)
  for (let i = gates.length - 1; i >= 0; i--) {
    const { u, depth } = gates[i]
    const rr = (R * D) / depth
    const fog = Math.exp(-((0.012 * depth) ** 2) * 6)
    ctx.beginPath()
    ctx.arc(cx, cy, rr, 0, TAU)
    ctx.strokeStyle = '#465678'
    ctx.globalAlpha = 0.25 * fog
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = 1
    const pts = u.chord.pitchClasses.map((pc) => ({ x: cx + Math.cos(angleOf(pc)) * rr, y: cy + Math.sin(angleOf(pc)) * rr, pc, alpha: fog }))
    fan(ctx, cx, cy, pts, 0.22, 0.85, 1)
    for (const p of pts) star(ctx, p.x, p.y, p.pc, Math.max(1.2, (rr / R) * 3), fog, false)
  }
}

/** The note clock, the sounding stars, the moving preview and the arrival title. */
export function drawHud(ctx: CanvasRenderingContext2D, w: number, h: number, frame: FrameState, o: HudOptions) {
  const cx = w / 2
  const cy = h / 2
  const R = clockRadius(w, h)
  const unit = Math.max(0.6, Math.min(1.4, R / 100))
  const at = (a: number, r: number) => ({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r })
  const { current, next } = frame
  const sounding = new Set(current?.pitchClasses ?? [])

  // The moving preview: hollow vertices travelling from the sounding chord toward the next.
  // From a chord with no notes, the next one's vertices simply fade in.
  if (current && (current.pitchClasses.length > 0 || (next && next.pitchClasses.length > 0))) {
    const verts = morph(frame.links, frame.s)
    const pts = verts.map((v) => ({ ...at(v.angle, R), pc: v.pc, alpha: v.alpha }))
    // A faint arc behind each moving vertex: the way it has come round the clock.
    for (const l of frame.links) {
      if (l.from === null || l.to === null || l.common || frame.s <= 0) continue
      const a0 = angleOf(l.from)
      const d = Math.atan2(Math.sin(angleOf(l.to) - a0), Math.cos(angleOf(l.to) - a0)) * frame.s
      ctx.beginPath()
      ctx.arc(cx, cy, R, Math.min(a0, a0 + d), Math.max(a0, a0 + d))
      ctx.strokeStyle = colourOf(l.to)
      ctx.globalAlpha = 0.5
      ctx.lineWidth = 2.5 * unit
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    fan(ctx, cx, cy, pts, (o.glass ?? 0.18) * 0.6, 1, 2 * unit)
    if (!o.reduced) for (const p of pts) star(ctx, p.x, p.y, p.pc, 4 * unit, p.alpha, true)
  }
  // Reduced motion: no travelling vertices — the next chord's notes wait, still and hollow, where they will be.
  if (o.reduced && next && current) for (const pc of next.pitchClasses) if (!sounding.has(pc)) star(ctx, at(angleOf(pc), R).x, at(angleOf(pc), R).y, pc, 3.6 * unit, 0.7, true)

  // The clock: ring, ticks, twelve names in their colours, solid stars on the sounding notes.
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, TAU)
  ctx.strokeStyle = '#7c8da9'
  ctx.globalAlpha = 0.48
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.globalAlpha = 1
  const font = Math.round(Math.max(9, Math.min(14, 12 * unit)))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let pc = 0; pc < 12; pc++) {
    const a = angleOf(pc)
    const t0 = at(a, R + 3 * unit)
    const t1 = at(a, R + 9 * unit)
    ctx.beginPath()
    ctx.moveTo(t0.x, t0.y)
    ctx.lineTo(t1.x, t1.y)
    ctx.strokeStyle = '#8494ae'
    ctx.globalAlpha = 0.6
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = 1
    const on = sounding.has(pc)
    const q = at(a, R + 21 * unit)
    ctx.font = `${on ? 600 : 400} ${font}px ui-sans-serif, system-ui, -apple-system, sans-serif`
    ctx.fillStyle = colourOf(pc)
    ctx.globalAlpha = on || !current ? 1 : 0.72
    ctx.fillText(o.labels.note(pc, on ? current : null), q.x, q.y)
    ctx.globalAlpha = 1
  }
  if (current) for (const pc of current.pitchClasses) star(ctx, at(angleOf(pc), R).x, at(angleOf(pc), R).y, pc, 5.5 * unit, 1, false)

  // Arrival: the chord's name, large, from the very start of the chord — never before it.
  if (current && !o.cover) {
    const span = Math.min(1.3, current.durationSeconds * 0.8)
    const age = o.still ? Math.max(frame.age, 0.09 * (arrivalSpan(current.durationSeconds) / 1.65)) : frame.age
    const alpha = o.reduced ? (age < span ? 1 : 0) : arrivalAlpha(age, current.durationSeconds)
    if (alpha > 0) {
      const name = o.labels.chord(current.symbol)
      const grow = o.reduced ? 1 : 0.86 + 0.19 * (1 - Math.exp(-frame.age * 8)) + 0.06 * Math.min(1, frame.age / 1.65)
      const size = Math.min(h * 0.27, (w * 0.72) / Math.max(1.4, name.length * 0.6)) * grow
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.font = `400 ${size}px Georgia, 'Times New Roman', serif`
      ctx.shadowColor = current.rootPc !== null ? colourOf(current.rootPc) : '#c3d0e2'
      ctx.shadowBlur = 24 * alpha
      ctx.fillStyle = '#f5eddf'
      ctx.fillText(name, cx, cy)
      ctx.shadowBlur = 0
      ctx.font = `${font}px ui-sans-serif, system-ui, -apple-system, sans-serif`
      ctx.fillStyle = '#c3d0e2'
      const tones = current.known ? current.tones.map((pc) => o.labels.note(pc, current)).join(' · ') : o.labels.unknown
      ctx.fillText(tones, cx, cy + size * 0.61)
      ctx.restore()
    }
  }
  if (o.wordmark) {
    ctx.font = `${Math.max(9, Math.round(11 * unit))}px ui-sans-serif, system-ui, sans-serif`
    ctx.fillStyle = '#c5ccdb'
    ctx.globalAlpha = 0.7
    ctx.textAlign = 'center'
    ctx.fillText('d i s t o n i c', cx, h - Math.max(14, h * 0.035))
    ctx.globalAlpha = 1
  }
}
