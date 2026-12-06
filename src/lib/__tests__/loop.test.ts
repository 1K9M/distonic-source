import { describe, expect, it, vi } from 'vitest'
import { SectionLoop, TEMPO_DEFAULT, TEMPO_MAX, TEMPO_MIN, beatMs } from '../loop'

/*
  Phase 73 C1: section loop playback, small first version. One voicing per
  chord, one bar each, a tempo, loop on or off, stop. The timer is injected
  so the test owns the clock.
*/
function clock() {
  const queue: { at: number; fn: () => void; id: number }[] = []
  let now = 0
  let next = 1
  return {
    queue,
    schedule: (fn: () => void, ms: number) => {
      const id = next++
      queue.push({ at: now + ms, fn, id })
      return id
    },
    cancel: (id: number) => {
      const i = queue.findIndex((q) => q.id === id)
      if (i >= 0) queue.splice(i, 1)
    },
    tick: () => {
      queue.sort((a, b) => a.at - b.at)
      const q = queue.shift()
      if (!q) return false
      now = q.at
      q.fn()
      return true
    },
  }
}

const SECTION = [['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4']]

describe('the section loop', () => {
  it('plays one event per chord, in order, a bar apart at the tempo', () => {
    const c = clock()
    const played: string[][] = []
    const loop = new SectionLoop({ play: (p) => played.push(p), schedule: c.schedule, cancel: c.cancel })
    loop.start(SECTION, { bpm: 120, loop: false })
    expect(played).toEqual([SECTION[0]]) // the first chord sounds at once
    while (c.tick()) {}
    expect(played).toEqual(SECTION)
    expect(loop.playing).toBe(false) // ran out, no loop
    expect(beatMs(120) * 4).toBe(2000)
  })

  it('loops back to the section\'s first chord', () => {
    const c = clock()
    const played: string[][] = []
    const loop = new SectionLoop({ play: (p) => played.push(p), schedule: c.schedule, cancel: c.cancel })
    loop.start(SECTION, { bpm: 90, loop: true })
    for (let i = 0; i < 6; i++) c.tick()
    expect(played.slice(0, 6)).toEqual([...SECTION, SECTION[0], SECTION[1]])
    expect(loop.playing).toBe(true)
    loop.stop()
  })

  it('stop cancels everything scheduled and nothing more sounds', () => {
    const c = clock()
    const played: string[][] = []
    const loop = new SectionLoop({ play: (p) => played.push(p), schedule: c.schedule, cancel: c.cancel })
    loop.start(SECTION, { bpm: 90, loop: true })
    c.tick()
    loop.stop()
    expect(loop.playing).toBe(false)
    expect(c.queue).toEqual([])
    while (c.tick()) {}
    expect(played).toHaveLength(2)
  })

  it('starting again replaces the running loop, and the tempo is clamped', () => {
    const c = clock()
    const play = vi.fn()
    const loop = new SectionLoop({ play, schedule: c.schedule, cancel: c.cancel })
    loop.start(SECTION, { bpm: 9999, loop: true })
    expect(loop.bpm).toBe(TEMPO_MAX)
    loop.start(SECTION.slice(0, 2), { bpm: 1, loop: false })
    expect(loop.bpm).toBe(TEMPO_MIN)
    expect(c.queue).toHaveLength(1) // one loop's worth of pending events, not two
    loop.stop()
    expect(TEMPO_DEFAULT).toBe(90)
  })
})

describe('nextInLoop (the chord flight’s preview of the loop)', () => {
  it('goes on, wraps when repeating, and ends when not', async () => {
    const { nextInLoop } = await import('../loop')
    expect(nextInLoop([4, 5, 6], 0, false)).toBe(5)
    expect(nextInLoop([4, 5, 6], 2, true)).toBe(4)
    expect(nextInLoop([4, 5, 6], 2, false)).toBeNull()
    expect(nextInLoop([7], 0, true)).toBe(7) // one chord, repeating: itself again
    expect(nextInLoop([7], 0, false)).toBeNull()
  })
})
