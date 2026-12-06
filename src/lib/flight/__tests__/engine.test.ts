import { describe, expect, it, vi } from 'vitest'

const made: { disposed: boolean }[] = []
vi.mock('../world3d', () => ({
  FlightWorld: class {
    disposed = false
    lost = false
    constructor() {
      made.push(this)
    }
    dispose() {
      this.disposed = true
    }
  },
}))

const { acquireWorld, releaseWorld } = await import('../engine')

describe('the one world a page shares', () => {
  it('is made once for every user, and freed by the last one out', async () => {
    made.length = 0
    const [a, b] = await Promise.all([acquireWorld(), acquireWorld()])
    expect(a).toBe(b)
    expect(made).toHaveLength(1)
    releaseWorld()
    expect(made[0].disposed).toBe(false)
    releaseWorld()
    expect(made[0].disposed).toBe(true)
  })

  it('is never made when everyone left before three.js arrived', async () => {
    made.length = 0
    const p = acquireWorld()
    releaseWorld()
    expect(await p).toBeNull()
    expect(made).toHaveLength(0)
  })
})
