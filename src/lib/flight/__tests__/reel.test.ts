import { describe, expect, it } from 'vitest'
import { SAMPLE_RATE } from '../../audio'
import { fileName, mixReel, planReel, REEL_FPS, REEL_MAX_SECONDS, REEL_TAIL_SECONDS } from '../reel'
import { timelineFromSymbols } from '../timeline'

/*
  The reel's shape and sound, without a browser: which chords it holds, how
  long it runs, and a mix that strums each chord at its own start, at one
  level, fading to silence. The encoder itself runs only in a browser.
*/
const tl = (n: number, bpm = 90) => timelineFromSymbols('t', Array.from({ length: n }, (_, i) => ['C', 'G', 'Am', 'F'][i % 4]), { bpm })
const pitchesFor = (n: number) => Array.from({ length: n }, () => ['C3', 'E3', 'G3'])

describe('the reel plan', () => {
  it('holds a short song whole, then the tail', () => {
    const p = planReel(tl(4), 'portrait')!
    expect(p.timeline.chords).toHaveLength(4)
    expect(p.songSeconds).toBeCloseTo(tl(4).durationSeconds)
    expect(p.seconds).toBeCloseTo(p.songSeconds + REEL_TAIL_SECONDS)
    expect(p.frames).toBe(Math.round(p.seconds * REEL_FPS))
    expect([p.width, p.height]).toEqual([720, 1280])
    expect([planReel(tl(4), 'square')!.width, planReel(tl(4), 'square')!.height]).toEqual([960, 960])
  })

  it('cuts a long song at the last chord that ends inside the minute', () => {
    const p = planReel(tl(200), 'portrait')!
    expect(p.songSeconds).toBeLessThanOrEqual(REEL_MAX_SECONDS)
    const next = tl(200).chords[p.timeline.chords.length]
    expect(next.startSeconds + next.durationSeconds).toBeGreaterThan(REEL_MAX_SECONDS)
    expect(p.timeline.durationSeconds).toBe(p.songSeconds)
  })

  it('has nothing to make of no chords', () => {
    expect(planReel(tl(0), 'portrait')).toBeNull()
  })
})

describe('the reel mix', () => {
  it('strums each chord at its start, at one level, and ends in silence', () => {
    const p = planReel(tl(4, 120), 'portrait')!
    const sound = mixReel(p, pitchesFor(4))
    expect(sound.length).toBe(Math.ceil(p.seconds * SAMPLE_RATE))
    let peak = 0
    for (const v of sound) peak = Math.max(peak, Math.abs(v))
    expect(peak).toBeCloseTo(0.8, 2)
    for (const c of p.timeline.chords) {
      const at = Math.round(c.startSeconds * SAMPLE_RATE)
      let energy = 0
      for (let i = at; i < at + 2000; i++) energy += Math.abs(sound[i])
      expect(energy, c.symbol).toBeGreaterThan(1)
    }
    expect(Math.abs(sound[sound.length - 1])).toBeLessThan(1e-3)
  })

  it('is silent where a chord has no notes, and wholly silent with none', () => {
    const p = planReel(tl(2, 120), 'portrait')!
    const one = mixReel(p, [['C3', 'E3', 'G3'], null])
    const second = Math.round(p.timeline.chords[1].startSeconds * SAMPLE_RATE)
    // The ring is 2.2 s from each string's own start; the strum spreads those over a few tens of ms.
    const ringFrom = Math.round(2.3 * SAMPLE_RATE)
    for (let i = Math.max(second, ringFrom); i < one.length; i += 97) expect(one[i]).toBe(0)
    expect(mixReel(p, [null, null]).every((v) => v === 0)).toBe(true)
  })
})

describe('the file name', () => {
  it('is something a phone keeps', () => {
    expect(fileName('Café del Mar — Live!')).toBe('cafe-del-mar-live-distonic')
    expect(fileName('')).toBe('distonic-flight')
    expect(fileName('東京')).toBe('distonic-flight')
  })
})
