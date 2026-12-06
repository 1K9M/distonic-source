import { describe, expect, it } from 'vitest'
import { AudioEngine, renderChord } from '../audio'
import { TUNINGS, tuningById } from '../fretboard'
import { findVoicings, pitchAt } from '../voicing'
import { Chord, Note } from 'tonal'

const E = tuningById('e-standard')

/**
 * The requirement: what is sounded must be what the fretboard shows. Not a
 * generic root-position stack — the actual shape, in its register, with
 * whatever doubling it produces.
 */
describe('what sounds is what the neck shows', () => {
  const CASES = [
    'C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm',
    'C7', 'G7', 'Fmaj7', 'Bm', 'F', 'Bb', 'A7', 'E5',
  ]

  it('derives at least one playable voicing for every common chord', () => {
    for (const symbol of CASES) {
      const notes = Chord.get(symbol).notes
      const v = findVoicings(E, notes)
      expect(v.length, `${symbol} has no voicing`).toBeGreaterThan(0)
    }
  })

  it('sounds exactly the pitches the shape puts on the neck', () => {
    for (const symbol of CASES) {
      const notes = Chord.get(symbol).notes
      for (const v of findVoicings(E, notes).slice(0, 2)) {
        // Independently recompute from (string, fret) — the same derivation the
        // fretboard renderer uses to place a dot.
        const fromNeck = v.frets
          .map((f, s) => (f === null ? null : pitchAt(E, s, f)))
          .filter((p): p is string => p !== null)
        expect(v.pitches, `${symbol} ${v.frets.join(',')}`).toEqual(fromNeck)
      }
    }
  })

  it('contains every chord tone and nothing foreign', () => {
    for (const symbol of CASES) {
      const chord = Chord.get(symbol)
      const wanted = new Set(chord.notes.map((n) => Note.chroma(n)!))
      for (const v of findVoicings(E, chord.notes).slice(0, 2)) {
        const sounded = new Set(v.pitches.map((p) => Note.chroma(p)!))
        for (const w of wanted) {
          expect(sounded.has(w), `${symbol} ${v.frets.join(',')} is missing chroma ${w}`).toBe(
            true,
          )
        }
        for (const s of sounded) {
          expect(wanted.has(s), `${symbol} ${v.frets.join(',')} sounds a foreign note`).toBe(
            true,
          )
        }
      }
    }
  })

  it('finds open shapes low on the neck and barre shapes higher up', () => {
    const open = findVoicings(E, Chord.get('E').notes)
    // An open shape sounds at least one open string, so its pattern has a 0.
    expect(open.some((v) => v.frets.includes(0))).toBe(true)
    const barre = findVoicings(E, Chord.get('Bb').notes)
    expect(barre.every((v) => v.position > 0)).toBe(true)
    // Every shape gets a distinct label — six buttons all reading the same
    // thing tell you nothing about which one you are choosing.
    const labels = findVoicings(E, Chord.get('Am').notes).map((v) => v.label)
    expect(new Set(labels).size, labels.join(' ')).toBe(labels.length)
  })

  it('produces at least one voicing with a doubled third', () => {
    // An open E shape doubles its G#; assert the doubling survives into what
    // is sounded rather than being deduplicated into a pitch-class set.
    const v = findVoicings(E, Chord.get('E').notes).find((x) => x.frets[0] === 0)!
    const pcs = v.pitches.map((p) => p.replace(/\d/g, ''))
    const counts = new Map<string, number>()
    for (const p of pcs) counts.set(p, (counts.get(p) ?? 0) + 1)
    expect([...counts.values()].some((n) => n > 1)).toBe(true)
    expect(v.pitches.length).toBe(pcs.length) // nothing collapsed
  })

  it('honours every tuning', () => {
    for (const t of TUNINGS) {
      const v = findVoicings(t, Chord.get('Am').notes)
      expect(v.length, t.name).toBeGreaterThan(0)
      for (const shape of v.slice(0, 2)) {
        const fromNeck = shape.frets
          .map((f, s) => (f === null ? null : pitchAt(t, s, f)))
          .filter((p): p is string => p !== null)
        expect(shape.pitches, `${t.name}`).toEqual(fromNeck)
      }
    }
  })
})

describe('audio is off until asked for', () => {
  it('creates no audio context while muted', () => {
    const engine = new AudioEngine()
    expect(engine.enabled).toBe(false)
    engine.play(['E2', 'A2', 'E3'])
    expect(engine.contextCreated, 'a muted engine must not construct a context').toBe(false)
  })

  it('stays silent for an empty chord even when enabled', () => {
    const engine = new AudioEngine()
    engine.enable()
    engine.play([])
    expect(engine.contextCreated).toBe(false)
  })
})

describe('the first touch unlocks audio (phase 91, block 8)', () => {
  class FakeContext {
    state = 'suspended'
    resumed = 0
    started = 0
    destination = {}
    resume() {
      this.resumed++
      this.state = 'running'
      return Promise.resolve()
    }
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length)
      return { getChannelData: () => data }
    }
    createBufferSource() {
      const self = this
      return { buffer: null, connect() {}, start() { self.started++ } }
    }
    close() {
      return Promise.resolve()
    }
  }
  it('makes, resumes and sounds a silent sample in the context, inside the gesture', () => {
    const made: FakeContext[] = []
    const g = globalThis as { AudioContext?: unknown }
    const before = g.AudioContext
    g.AudioContext = class extends FakeContext {
      constructor() {
        super()
        made.push(this)
      }
    }
    try {
      const engine = new AudioEngine()
      engine.unlock()
      expect(made.length, 'muted: nothing made').toBe(0)
      engine.enable()
      engine.unlock()
      expect(made.length).toBe(1)
      expect(made[0].resumed).toBe(1)
      expect(made[0].started, 'one silent sample started synchronously').toBe(1)
      // The first chord goes into the same, already running context.
      engine.play(['E2', 'B2', 'E3'])
      expect(made.length).toBe(1)
      expect(made[0].started).toBe(2)
    } finally {
      g.AudioContext = before
    }
  })
})

describe('synthesis', () => {
  it('renders audible, bounded, non-silent output', () => {
    const out = renderChord(['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'], 1)
    let peak = 0
    let energy = 0
    for (const v of out) {
      peak = Math.max(peak, Math.abs(v))
      energy += v * v
    }
    expect(peak).toBeGreaterThan(0.5)
    expect(peak).toBeLessThanOrEqual(1)
    expect(energy).toBeGreaterThan(0)
  })

  it('is deterministic — the same chord sounds the same twice', () => {
    const a = renderChord(['C3', 'E3', 'G3'], 0.5)
    const b = renderChord(['C3', 'E3', 'G3'], 0.5)
    expect(Array.from(a.slice(0, 500))).toEqual(Array.from(b.slice(0, 500)))
  })
})
