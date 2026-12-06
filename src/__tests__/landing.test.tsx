import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { loadSongs } from '../lib/storage'

/*
  The landing page opens the owner's shared song as a worked example
  (D368): analysed and on screen, not kept, with "paste your own chords"
  as the thing to press. The share transport is faked; the song here is
  chords and lorem ipsum, as every fixture is.
*/
const SHEET = `[Verse]
Gm      C       Gm      C
lorem ipsum dolor sit amet
[Chorus]
Eb      F       Gm
dolor sit amet`

vi.mock('../lib/share/transport', () => {
  return {
    httpShareTransport: () => ({
      async put() {
        return null
      },
      async get(id: string) {
        if (id !== 'QGVGzr4C') return null
        const g = globalThis as { __landingBlob?: Uint8Array; __landingGate?: Promise<void> }
        if (g.__landingGate) await g.__landingGate // a slow network, when a test wants one
        return g.__landingBlob ?? null
      },
    }),
  }
})

beforeEach(async () => {
  localStorage.clear()
  // Seal the fixture the way the app would, under the landing key.
  const { LANDING } = await import('../lib/landing')
  const b = LANDING.key.replace(/-/g, '+').replace(/_/g, '/')
  const raw = Uint8Array.from(atob(b + '='.repeat((4 - (b.length % 4)) % 4)), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
  const cs = new CompressionStream('deflate-raw')
  const w = cs.writable.getWriter()
  void w.write(new TextEncoder().encode(JSON.stringify({ sheet: SHEET, title: 'You and Me' })))
  void w.close()
  const plain = new Uint8Array(await new Response(cs.readable).arrayBuffer())
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))
  const blob = new Uint8Array(12 + ct.length)
  blob.set(iv)
  blob.set(ct, 12)
  ;(globalThis as { __landingBlob?: Uint8Array }).__landingBlob = blob
})
afterEach(cleanup)

describe('the landing page', () => {
  it('after one song of your own, the example shows no paste invitation (B1)', async () => {
    localStorage.setItem('harmony.analysed.v1', '1')
    render(<App />)
    await screen.findByText('You and Me', {}, { timeout: 30_000 })
    expect(document.querySelector('[data-onboarding]')).toBeNull()
  })

  it('opens the worked example analysed, not kept, behind one dismissible band', async () => {
    render(<App />)
    expect(await screen.findByText('You and Me', {}, { timeout: 30_000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent(/G/)
    expect(screen.getAllByTitle(/^Gm —/).length).toBeGreaterThan(0)
    expect(loadSongs()).toEqual([]) // shown, not kept

    /*
      One band with one ×, not the three-part banner it replaces. The call to
      action it used to carry is "+ New song" in the header, which was already
      there beside it — two buttons for one intention read as two intentions.
    */
    const band = document.querySelector('[data-onboarding]')!
    expect(band).toBeTruthy()
    expect(band.textContent).toMatch(/Understand the chords in a song/) // A5
    expect(band.textContent).toMatch(/a worked example/i)
    expect(screen.queryByRole('button', { name: /paste your own chords/i })).toBeNull()
    expect(screen.getByRole('button', { name: /new song/i })).toBeInTheDocument()
  })

  it('the band is dismissed for good, and stays dismissed across a reload', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('You and Me', {}, { timeout: 30_000 })
    await user.click(screen.getByRole('button', { name: /^dismiss$/i }))
    expect(document.querySelector('[data-onboarding]')).toBeNull()
    expect(localStorage.getItem('distonic.onboarding.dismissed')).toBe('1')

    cleanup()
    render(<App />)
    await screen.findByText('You and Me', {}, { timeout: 30_000 })
    expect(document.querySelector('[data-onboarding]')).toBeNull()
  })

  it('a song of your own replaces it, is kept, and the call to action steps back', async () => {
    render(<App />)
    await screen.findByText('You and Me', {}, { timeout: 30_000 })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /new song/i }))
    const box = screen.getByLabelText(/paste your chords/i)
    await user.clear(box)
    await user.paste('[Verse]\nF Bb C F\nDm A7 Dm Bb')
    await user.click(screen.getByRole('button', { name: /^analyse$/i }))
    expect(screen.queryByText('You and Me')).toBeNull()
    expect(loadSongs()).toHaveLength(1)
    expect(document.querySelector('[data-onboarding]')).toBeNull()
    expect(localStorage.getItem('harmony.analysed.v1')).toBe('1') // B1: the invitation has done its job
    expect(screen.getByRole('button', { name: /^song actions for /i })).toBeInTheDocument() // the title menu holds Edit chords
  })

  it('arriving late, does not replace a song the visitor has already pasted (R12)', async () => {
    let open!: () => void
    const g = globalThis as { __landingGate?: Promise<void> }
    g.__landingGate = new Promise<void>((r) => (open = r))
    try {
      render(<App />)
      const user = userEvent.setup()
      await user.click(screen.getByLabelText(/paste your chords/i))
      await user.paste('[Verse]\nF    Bb   C    F\nDm   A7   Dm   Bb')
      await user.click(screen.getByRole('button', { name: /^analyse$/i }))
      const before = screen.getByRole('button', { name: /^song key/i }).textContent
      open()
      await new Promise((r) => setTimeout(r, 50))
      expect(screen.getByRole('button', { name: /^song key/i }).textContent).toBe(before)
      expect(screen.queryByText('You and Me')).toBeNull()
      expect(screen.queryByText(/a worked example/i)).toBeNull()
      expect(loadSongs()).toHaveLength(1)
    } finally {
      g.__landingGate = undefined
    }
  })

  it('is the empty screen when the song cannot be fetched', async () => {
    ;(globalThis as { __landingBlob?: Uint8Array }).__landingBlob = undefined
    render(<App />)
    expect(await screen.findByLabelText(/paste your chords/i)).toBeInTheDocument()
    expect(screen.queryByText('You and Me')).toBeNull()
  })
})
