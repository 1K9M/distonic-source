import { describe, expect, it } from 'vitest'
import { FlightClock } from '../clock'
import { angleOf, arrivalAlpha, arrivalDepth, arrivalSpan, clockRadius, FOV, frameAt, GATE_R, matchNotes, morph, turn } from '../geometry'
import { chordIndexAt, normaliseTimeline, notesOf, secondsAtBeat, timelineFromSymbols } from '../timeline'

const close = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps
const pcsAt = (verts: { angle: number }[]) =>
  verts.map((v) => ((Math.round((v.angle + Math.PI / 2) / (Math.PI / 6)) % 12) + 12) % 12).sort((a, b) => a - b)

describe('the note clock', () => {
  it('puts C at twelve o’clock and runs semitones clockwise (screen y down)', () => {
    expect(Math.cos(angleOf(0))).toBeCloseTo(0)
    expect(Math.sin(angleOf(0))).toBeCloseTo(-1) // up
    expect(Math.cos(angleOf(3))).toBeCloseTo(1) // E♭ at three o’clock: right
    expect(Math.sin(angleOf(6))).toBeCloseTo(1) // F♯ at six: down
    expect(Math.cos(angleOf(9))).toBeCloseTo(-1) // A at nine: left
  })

  it('lands a gate on the clock: at the arrival depth its radius projects to the clock radius, in both frames', () => {
    for (const [w, h] of [[270, 480], [420, 420], [1080, 1920], [1080, 1080], [320, 320]]) {
      const D = arrivalDepth(w, h)
      const projected = (GATE_R / D) * (h / 2) / Math.tan((FOV * Math.PI) / 360)
      expect(projected).toBeCloseTo(clockRadius(w, h), 9)
    }
  })
})

describe('chords to pitch classes', () => {
  it('keeps the written spelling for labels and folds the geometry mod 12', () => {
    const db = notesOf('Db')
    const cs = notesOf('C#')
    expect(db.pitchClasses).toEqual(cs.pitchClasses)
    expect(db.spelling[1]).toBe('D♭')
    expect(cs.spelling[1]).toBe('C♯')
    expect(notesOf('Gb').spelling[6]).toBe('G♭')
    // Read out root first; drawn by pitch class.
    expect(notesOf('F').tones).toEqual([5, 9, 0])
    expect(notesOf('F').pitchClasses).toEqual([0, 5, 9])
  })

  it('reads three, four and five distinct notes', () => {
    expect(notesOf('C').pitchClasses).toEqual([0, 4, 7])
    expect(notesOf('Cmaj7').pitchClasses).toEqual([0, 4, 7, 11])
    expect(notesOf('C9').pitchClasses).toEqual([0, 2, 4, 7, 10])
  })

  it('does not double a vertex for a bass that is already in the chord', () => {
    expect(notesOf('C/E').pitchClasses).toEqual([0, 4, 7])
    expect(notesOf('C/D').pitchClasses).toEqual([0, 2, 4, 7])
  })

  it('invents nothing for a symbol it cannot read, or reads two ways', () => {
    const odd = notesOf('Hzz')
    expect(odd.known).toBe(false)
    expect(odd.pitchClasses).toEqual([])
    const two = notesOf('C2') // add9 or sus2
    expect(two.known).toBe(false)
    expect(two.pitchClasses).toEqual([])
    expect(two.rootPc).toBe(0)
  })
})

describe('matching one chord to the next', () => {
  it('C → Am keeps C and E where they are and moves G to A the short way', () => {
    const links = matchNotes([0, 4, 7], [0, 4, 9])
    expect(links.filter((l) => l.common).map((l) => l.from).sort()).toEqual([0, 4])
    expect(links.find((l) => !l.common)).toEqual({ from: 7, to: 9, common: false })
    // Half way, the moving vertex is between G and A (G♯'s angle); the anchors have not moved.
    const half = morph(links, 0.5)
    expect(pcsAt(half)).toEqual([0, 4, 8])
  })

  it('takes the shortest way round, across twelve o’clock too', () => {
    const [l] = matchNotes([11], [1]).filter((x) => !x.common)
    expect(l).toEqual({ from: 11, to: 1, common: false })
    expect(close(Math.abs(turn(angleOf(11), angleOf(1))), Math.PI / 3)).toBe(true)
    const mid = morph(matchNotes([11], [1]), 0.5)
    expect(pcsAt(mid)).toEqual([0]) // through C, not the long way past F♯
  })

  it('starts exactly on the sounding chord and lands exactly on the next — for every size change', () => {
    const pairs: [number[], number[]][] = [
      [[0, 4, 7], [0, 4, 9]], // C → Am
      [[0, 4, 7], [0, 4, 7, 11]], // C → Cmaj7 (3 → 4)
      [[2, 5, 7, 11], [0, 4, 7]], // G7 → C (4 → 3)
      [[0, 2, 4, 7, 10], [5, 9, 0]], // C9 → F (5 → 3)
      [[0, 7], [2, 5, 9]], // C5 → Dm (2 → 3)
      [[0, 4, 7], [6, 10, 1]], // C → F♯: nothing in common
    ]
    for (const [a, b] of pairs) {
      const links = matchNotes(a, b)
      expect(pcsAt(morph(links, 0))).toEqual([...a].sort((x, y) => x - y))
      expect(pcsAt(morph(links, 1))).toEqual([...b].sort((x, y) => x - y))
      // Every note of each side is accounted for exactly once.
      expect(links.filter((l) => l.from !== null).map((l) => l.from).sort((x, y) => x! - y!)).toEqual([...a].sort((x, y) => x - y))
      expect(links.filter((l) => l.to !== null).map((l) => l.to).sort((x, y) => x! - y!)).toEqual([...b].sort((x, y) => x - y))
    }
  })

  it('stays quick past six unmatched notes (greedy) and still accounts for every note', () => {
    const links = matchNotes([0, 1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11])
    expect(links.filter((l) => l.from !== null && l.to !== null)).toHaveLength(5)
    expect(links.filter((l) => l.to === null)).toHaveLength(2)
  })
})

describe('timing', () => {
  it('lays a sheet out at the demonstration pace, one bar per chord, and says so', () => {
    const tl = timelineFromSymbols('s', ['C', 'G', 'Am', 'F'], { bpm: 90 })
    expect(tl.timing).toBe('demo')
    expect(tl.bpm).toBe(90)
    expect(tl.chords.map((c) => c.startSeconds)).toEqual([0, 8 / 3, 16 / 3, 8])
    expect(tl.durationSeconds).toBeCloseTo(32 / 3)
  })

  it('handles any length: one chord, none, five hundred', () => {
    expect(timelineFromSymbols('a', []).chords).toHaveLength(0)
    expect(timelineFromSymbols('a', []).durationSeconds).toBe(0)
    expect(timelineFromSymbols('a', ['Em']).chords).toHaveLength(1)
    const long = timelineFromSymbols('a', Array.from({ length: 500 }, (_, i) => ['C', 'G', 'Am', 'F', 'Dm7', 'E7'][i % 6]), { bpm: 120 })
    expect(long.chords).toHaveLength(500)
    for (const k of [0, 1, 250, 499]) expect(chordIndexAt(long, long.chords[k].startSeconds + 0.01)).toBe(k)
    expect(chordIndexAt(long, -1)).toBe(-1)
    expect(chordIndexAt(long, 1e9)).toBe(499)
  })

  it('uses measured seconds when every chord has them: sorted, lengths to the next start, the last to the song’s end', () => {
    const tl = normaliseTimeline({
      songId: 'm',
      durationSeconds: 20,
      events: [
        { symbol: 'Am', startSeconds: 4 },
        { symbol: 'C', startSeconds: 0 },
        { symbol: 'F', startSeconds: 9, durationSeconds: 30 },
        { symbol: 'G', startSeconds: 12 },
      ],
    })
    expect(tl.timing).toBe('measured')
    expect(tl.bpm).toBeNull()
    expect(tl.chords.map((c) => [c.symbol, c.startSeconds, c.durationSeconds])).toEqual([
      ['C', 0, 4],
      ['Am', 4, 5],
      ['F', 9, 3], // cut at the next start
      ['G', 12, 8],
    ])
    expect(tl.durationSeconds).toBe(20)
  })

  it('converts beats through a tempo map', () => {
    const map = [{ beat: 0, bpm: 120 }, { beat: 8, bpm: 60 }]
    expect(secondsAtBeat(8, map)).toBe(4)
    expect(secondsAtBeat(10, map)).toBe(6)
    const tl = normaliseTimeline({ songId: 'b', tempoMap: map, events: [{ symbol: 'C', startBeat: 0, durationBeats: 8 }, { symbol: 'F', startBeat: 8, durationBeats: 4 }] })
    expect(tl.timing).toBe('measured')
    expect(tl.chords.map((c) => [c.startSeconds, c.durationSeconds])).toEqual([[0, 4], [4, 4]])
  })

  it('never mixes: one chord without timing sends the whole song to the demonstration pace', () => {
    const tl = normaliseTimeline({ songId: 'x', events: [{ symbol: 'C', startSeconds: 0 }, { symbol: 'G' }] })
    expect(tl.timing).toBe('demo')
  })

  it('keeps octave pitches apart from the geometry', () => {
    const tl = normaliseTimeline({ songId: 'o', events: [{ symbol: 'C', startSeconds: 0, durationSeconds: 4, midiNotes: [48, 60, 64, 67, 72] }] })
    expect(tl.chords[0].midiNotes).toEqual([48, 60, 64, 67, 72])
    expect(tl.chords[0].pitchClasses).toEqual([0, 4, 7])
  })
})

describe('every boundary agrees', () => {
  const tl = timelineFromSymbols('b', ['C', 'Am', 'Fmaj7', 'G7', 'Hzz', 'C9'], { bpm: 90 })
  it('just before a chord: the preview has become it, the gate is about to arrive, the old title has gone', () => {
    for (let i = 1; i < tl.chords.length; i++) {
      const start = tl.chords[i].startSeconds
      const before = frameAt(tl, start - 1e-6)
      expect(before.index).toBe(i - 1)
      expect(before.next).toBe(tl.chords[i])
      expect(before.upcoming[0].at).toBe(start)
      if (before.current!.pitchClasses.length && tl.chords[i].pitchClasses.length) expect(pcsAt(morph(before.links, before.s))).toEqual(tl.chords[i].pitchClasses)
      expect(arrivalAlpha(before.age, before.current!.durationSeconds)).toBe(0)
    }
  })

  it('at a chord’s start: it is the sounding chord, its gate has gone, the shape is exactly it, its title is rising', () => {
    for (let i = 0; i < tl.chords.length; i++) {
      const f = frameAt(tl, tl.chords[i].startSeconds)
      expect(f.index).toBe(i)
      expect(f.current).toBe(tl.chords[i])
      expect(f.s).toBe(0)
      expect(f.upcoming.every((u) => u.at > f.t)).toBe(true)
      expect(pcsAt(morph(f.links, f.s))).toEqual(tl.chords[i].pitchClasses)
      expect(arrivalAlpha(0.05, tl.chords[i].durationSeconds)).toBeGreaterThan(0)
    }
  })

  it('shortens the title for a short chord and never lets it outlive the chord', () => {
    expect(arrivalSpan(4)).toBe(1.65)
    expect(arrivalSpan(1)).toBeCloseTo(0.8)
    expect(arrivalAlpha(0.79, 1)).toBeGreaterThanOrEqual(0)
    expect(arrivalAlpha(0.81, 1)).toBe(0)
  })

  it('wraps to the first chord when looping, and stops on the last otherwise', () => {
    const last = tl.chords.at(-1)!
    expect(frameAt(tl, last.startSeconds + 0.1).next).toBeNull()
    const looped = frameAt(tl, last.startSeconds + 0.1, { loop: true })
    expect(looped.next).toBe(tl.chords[0])
    expect(looped.upcoming[0].at).toBe(tl.durationSeconds)
  })

  it('lets a transport choose the next chord: a section that wraps, and one that ends', () => {
    const g7 = tl.chords[3]
    const wrap = frameAt(tl, g7.startSeconds + 0.5, { after: 0 })
    expect(wrap.next).toBe(tl.chords[0])
    expect(wrap.upcoming[0].at).toBe(g7.startSeconds + g7.durationSeconds)
    expect(wrap.upcoming[1]).toMatchObject({ index: 1, at: g7.startSeconds + g7.durationSeconds + tl.chords[0].durationSeconds })
    // Just before the boundary the preview has become the chord the section goes back to.
    const before = frameAt(tl, g7.startSeconds + g7.durationSeconds - 1e-6, { after: 0 })
    expect(pcsAt(morph(before.links, before.s))).toEqual(tl.chords[0].pitchClasses)
    const ending = frameAt(tl, g7.startSeconds + 0.5, { after: null })
    expect(ending.next).toBeNull()
    expect(ending.upcoming).toEqual([])
    expect(ending.s).toBe(0)
  })

  it('holds still under reduced motion: no morph', () => {
    const f = frameAt(tl, tl.chords[0].startSeconds + tl.chords[0].durationSeconds * 0.9, { reduced: true })
    expect(f.s).toBe(0)
  })
})

describe('the clock', () => {
  const fake = () => {
    let now = 0
    return { now: () => now, advance: (ms: number) => void (now += ms) }
  }
  it('plays, pauses and seeks without drift', () => {
    const f = fake()
    const c = new FlightClock(10, { now: f.now })
    c.play()
    f.advance(2500)
    expect(c.time()).toBeCloseTo(2.5)
    c.pause()
    f.advance(5000)
    expect(c.time()).toBeCloseTo(2.5)
    c.seek(7)
    c.play()
    f.advance(1000)
    expect(c.time()).toBeCloseTo(8)
    c.seek(1)
    expect(c.time()).toBeCloseTo(1)
    f.advance(500)
    expect(c.time()).toBeCloseTo(1.5)
  })

  it('stops at the end, and Play there starts again', () => {
    const f = fake()
    const c = new FlightClock(4, { now: f.now })
    c.play()
    f.advance(9000)
    expect(c.time()).toBe(4)
    expect(c.playing).toBe(false)
    c.play()
    expect(c.time()).toBe(0)
  })

  it('wraps when looping', () => {
    const f = fake()
    const c = new FlightClock(4, { now: f.now, loop: true })
    c.play()
    f.advance(9000)
    expect(c.time()).toBeCloseTo(1)
  })
})
