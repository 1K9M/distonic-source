import { describe, expect, it } from 'vitest'
import { isBookHeldOut, loadBookHeldOut, loadBookWorking, songKey } from './split'
import { loadFixtures } from './validate'

describe('the books held-out split (phase 94)', () => {
  const fixtures = loadFixtures()

  it('keeps every fixture of one song on one side', () => {
    expect(songKey({ artist: 'The Beatles', title: 'Yesterday' })).toBe(songKey({ artist: 'the beatles', title: 'Yesterday!' }))
    const side = new Map<string, boolean>()
    for (const f of fixtures) {
      const k = songKey(f)
      if (side.has(k)) expect(isBookHeldOut(f)).toBe(side.get(k))
      side.set(k, isBookHeldOut(f))
    }
  })

  it('partitions the corpus: nothing on both sides, nothing lost', () => {
    const working = new Set(loadBookWorking(fixtures).map((f) => f.id))
    const held = loadBookHeldOut(fixtures).map((f) => f.id)
    for (const id of held) expect(working.has(id)).toBe(false)
    expect(working.size + held.length).toBe(fixtures.length)
  })

  it('holds out roughly a fifth of songs', () => {
    const songs = Array.from({ length: 2000 }, (_, i) => ({ artist: `a${i}`, title: `t${i}` }))
    const share = songs.filter(isBookHeldOut).length / songs.length
    expect(share).toBeGreaterThan(0.17)
    expect(share).toBeLessThan(0.23)
  })
})
