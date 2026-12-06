import { configure } from '@testing-library/react'
import { beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'

/*
  findBy/waitFor wait 5 s, not testing-library's 1 s. Two tests (a lazy chunk,
  SyncPanel's sync round-trip) failed on a loaded machine for timing alone;
  a real failure still fails, just later.
*/
configure({ asyncUtilTimeout: 5000 })

/**
 * Node 25 exposes its own experimental `localStorage` global, which shadows the
 * jsdom one and is inert without `--localstorage-file`. The app code refers to
 * the bare identifier, so we install a real in-memory Storage over the top.
 * Browsers are unaffected; this is purely a test-environment quirk.
 */
class MemoryStorage implements Storage {
  #map = new Map<string, string>()
  get length() {
    return this.#map.size
  }
  clear() {
    this.#map.clear()
  }
  getItem(key: string) {
    return this.#map.get(key) ?? null
  }
  key(index: number) {
    return [...this.#map.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.#map.delete(key)
  }
  setItem(key: string, value: string) {
    this.#map.set(key, String(value))
  }
}

Object.defineProperty(globalThis, 'localStorage', {
  value: new MemoryStorage(),
  configurable: true,
  writable: true,
})
Object.defineProperty(globalThis, 'sessionStorage', {
  value: new MemoryStorage(),
  configurable: true,
  writable: true,
})

/*
 * Session state is per session, and a test file is not one.
 *
 * The drawer remembers which tab you were last on and the stage remembers
 * whether you have opened it — both in `sessionStorage`, both correct in a
 * browser. In a test file they leak: a test that ends on the GUITAR tab makes
 * the next one open there, and the failure reads as a missing control.
 */
beforeEach(() => sessionStorage.clear())

// jsdom has no layout engine, so ResizeObserver never fires. The ribbon falls
// back to its default lane height, which is all a DOM assertion needs.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoopResizeObserver as unknown as typeof ResizeObserver
