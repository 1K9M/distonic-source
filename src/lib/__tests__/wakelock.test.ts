import { afterEach, describe, expect, it } from 'vitest'
import { keepAwake } from '../fullscreen'

/*
  R10: a wake lock granted after cleanup — or after the page hid — was kept
  forever. Acquisitions are deferred here, so the order of events is under
  the test's control.
*/
type Sentinel = { release: () => Promise<void>; released: boolean; addEventListener: (t: string, f: () => void) => void }

function fakeWakeLock() {
  const pending: ((s: Sentinel) => void)[] = []
  const sentinels: Sentinel[] = []
  let rejectNext = false
  const wakeLock = {
    request: () =>
      new Promise<Sentinel>((resolve, reject) => {
        if (rejectNext) {
          rejectNext = false
          reject(new DOMException('denied', 'NotAllowedError'))
          return
        }
        const s: Sentinel = {
          released: false,
          async release() {
            s.released = true
          },
          addEventListener() {},
        }
        sentinels.push(s)
        pending.push(resolve)
      }),
  }
  Object.defineProperty(navigator, 'wakeLock', { value: wakeLock, configurable: true })
  return {
    sentinels,
    grant: () => pending.splice(0).forEach((r, i) => r(sentinels[sentinels.length - pending.length - 1 + i] ?? sentinels.at(-1)!)),
    grantAll: () => {
      const rs = pending.splice(0)
      rs.forEach((r, i) => r(sentinels[sentinels.length - rs.length + i]))
    },
    rejectNext: () => (rejectNext = true),
  }
}

const setVisibility = (v: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { value: v, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  Reflect.deleteProperty(navigator, 'wakeLock')
})

describe('the wake lock', () => {
  it('released exactly once when it lands after cleanup', async () => {
    const wl = fakeWakeLock()
    const stop = keepAwake()
    stop()
    wl.grantAll()
    await new Promise((r) => setTimeout(r, 0))
    expect(wl.sentinels).toHaveLength(1)
    expect(wl.sentinels[0].released).toBe(true)
  })

  it('released when it lands after the page hid; a replaced sentinel is released too', async () => {
    const wl = fakeWakeLock()
    const stop = keepAwake()
    setVisibility('hidden')
    wl.grantAll()
    await new Promise((r) => setTimeout(r, 0))
    expect(wl.sentinels[0].released).toBe(true)
    // Back, twice quickly: at most one live sentinel at the end.
    setVisibility('visible')
    setVisibility('visible')
    wl.grantAll()
    await new Promise((r) => setTimeout(r, 0))
    const live = wl.sentinels.filter((s) => !s.released)
    expect(live.length).toBeLessThanOrEqual(1)
    stop()
    expect(wl.sentinels.every((s) => s.released)).toBe(true)
  })

  it('a rejected acquisition is not a crash, and the next visible works', async () => {
    const wl = fakeWakeLock()
    wl.rejectNext()
    const stop = keepAwake()
    await new Promise((r) => setTimeout(r, 0))
    setVisibility('visible')
    wl.grantAll()
    await new Promise((r) => setTimeout(r, 0))
    expect(wl.sentinels.filter((s) => !s.released)).toHaveLength(1)
    stop()
    expect(wl.sentinels.every((s) => s.released)).toBe(true)
  })
})
