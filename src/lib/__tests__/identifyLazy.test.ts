import { describe, expect, it } from 'vitest'
import { identifySong as direct } from '../identify'
import { identifySong, loadIdentify } from '../identifyLazy'

// Any symbols the index names; built from the index, so it cannot go stale.
import INDEX from '../song-index.json'

describe('the song index loads as its own chunk', () => {
  it('answers "no match" until it has loaded, then exactly what identify.ts answers', async () => {
    const probe = ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'E', 'Am', 'F', 'C', 'G', 'Am', 'Dm', 'E', 'Am']
    expect(identifySong(probe)).toBeNull()
    await loadIdentify()
    expect(identifySong(probe)).toEqual(direct(probe))
    expect(Object.keys(INDEX.songs).length).toBeGreaterThan(500)
  })

  it('loads once', async () => {
    const a = loadIdentify()
    const b = loadIdentify()
    expect(a).toBe(b)
    await a
  })
})
