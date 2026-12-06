import { afterEach, describe, expect, it } from 'vitest'
import { decodeShare, encodeShare, flightInAddress, makeLink, openShared, shareLink, shareUrl, sharedInAddress, withFlight } from '../index'
import type { ShareTransport } from '../transport'

/*
  A share is a link with the song in its fragment. Asserted: the round trip
  is exact, sheet and title and hand-set key; the fragment is URL-safe and
  small; garbage decodes to nothing rather than to a crash; and the link is
  handed over, never navigated to.
*/
const SHEET = `[Verse]
C        G        Am       F
lorem ipsum dolor sit amet
[Chorus]
F   G   C
dolor sit`

describe('the link', () => {
  it('round-trips the sheet, the title and a hand-set key, exactly', async () => {
    const fragment = await encodeShare({ sheet: SHEET, title: 'A song', centre: { tonic: 'D', mode: 'dorian' } })
    expect(fragment).toMatch(/^1\.[A-Za-z0-9_-]+$/)
    expect(fragment!.length).toBeLessThan(SHEET.length * 2) // base64 of deflate: never far above the text
    const back = await decodeShare(fragment!)
    expect(back).toEqual({ sheet: SHEET, title: 'A song', centre: { tonic: 'D', mode: 'dorian' } })
    const bare = await decodeShare((await encodeShare({ sheet: 'Am F C G' }))!)
    expect(bare).toEqual({ sheet: 'Am F C G' })
  })

  it('is small: a long sheet compresses to a link a messenger carries', async () => {
    const long = Array.from({ length: 60 }, (_, i) => `[Verse ${i}]\nAm  F  C  G\nlorem ipsum dolor sit amet consectetur`).join('\n')
    const fragment = await encodeShare({ sheet: long })
    expect(fragment!.length).toBeLessThan(long.length / 4)
    expect(await decodeShare(fragment!)).toEqual({ sheet: long })
  })

  it('refuses what is not one of ours, without throwing', async () => {
    for (const bad of ['', '2.abc', '1.', '1.not base64!', '1.' + 'A'.repeat(100), '1.' + 'x'.repeat(70_000)])
      expect(await decodeShare(bad), bad.slice(0, 20)).toBeNull()
    // A well-formed payload with the wrong shape inside.
    const fragment = await encodeShare({ sheet: 'x' })
    expect(await decodeShare(fragment!)).toEqual({ sheet: 'x' })
    const evilCentre = await encodeShare({ sheet: 'Am', centre: { tonic: '<b>', mode: 'nope' as never } })
    expect(await decodeShare(evilCentre!)).toEqual({ sheet: 'Am' })
  })

  it('carries the flight to open on, in the sender’s frame and pace; old links have none', async () => {
    const flight = { format: 'square' as const, bpm: 120 }
    expect(await decodeShare((await encodeShare({ sheet: 'Am F C G', flight }))!)).toEqual({ sheet: 'Am F C G', flight })
    expect(await decodeShare((await encodeShare({ sheet: 'Am F C G' }))!)).not.toHaveProperty('flight')
    for (const bad of [{ format: 'wide', bpm: 90 }, { format: 'portrait', bpm: 9000 }, { format: 'portrait', bpm: 90.5 }, { format: 'portrait' }, 'flight'])
      expect(await decodeShare((await encodeShare({ sheet: 'Am', flight: bad as never }))!), JSON.stringify(bad)).toEqual({ sheet: 'Am' })
  })

  it('puts a gallery page’s flight in its query, and reads it back; anything else is no flight', () => {
    const url = withFlight('https://distonic.app/g/k7Qx2pAb/a-song', { format: 'portrait', bpm: 60 })
    expect(url).toBe('https://distonic.app/g/k7Qx2pAb/a-song?flight=portrait&bpm=60')
    expect(flightInAddress(new URL(url).search)).toEqual({ format: 'portrait', bpm: 60 })
    expect(flightInAddress('?flight=square')).toEqual({ format: 'square', bpm: 90 })
    expect(flightInAddress('?flight=square&bpm=9000')).toEqual({ format: 'square', bpm: 90 })
    expect(flightInAddress('?flight=wide&bpm=90')).toBeNull()
    expect(flightInAddress('')).toBeNull()
    expect(withFlight('https://distonic.app/g/k7Qx2pAb', undefined)).toBe('https://distonic.app/g/k7Qx2pAb')
    expect(withFlight('https://distonic.app/g/k7Qx2pAb?flight=square&bpm=60#at=3', { format: 'portrait', bpm: 90 })).toBe('https://distonic.app/g/k7Qx2pAb?flight=portrait&bpm=90#at=3')
    expect(withFlight('https://distonic.app/g/k7Qx2pAb?ref=x', { format: 'portrait', bpm: 90 })).toBe('https://distonic.app/g/k7Qx2pAb?ref=x&flight=portrait&bpm=90')
  })

  it('is read from the address, never written to it', () => {
    expect(sharedInAddress()).toBeNull()
    expect(shareUrl('1.abc')).toBe(`${location.origin}/#s=1.abc`)
  })
})

/** A server that keeps ciphertext under ids and can be told to refuse. */
function fakeServer() {
  const held = new Map<string, Uint8Array>()
  let n = 0
  const t: ShareTransport & { held: typeof held; refuse: boolean } = {
    held,
    refuse: false,
    async put(blob) {
      if (t.refuse) return null
      const id = `abcdefg${(++n).toString(36)}`.slice(-8).replace(/[0lIO1]/g, 'x')
      held.set(id, blob)
      return id
    },
    async get(id) {
      return held.get(id) ?? null
    },
  }
  return t
}

describe('the short link', () => {
  it('stores ciphertext the server cannot read and puts the key after the #', async () => {
    const server = fakeServer()
    const url = await makeLink({ sheet: SHEET, title: 'A song', centre: { tonic: 'D', mode: 'dorian' } }, server)
    expect(url).toMatch(new RegExp(`^${location.origin}/s/[a-km-zA-HJ-NP-Z2-9]{8}#[A-Za-z0-9_-]{22}$`))
    expect(url!.length).toBeLessThan(80)
    const [, id] = /\/s\/([^#]+)#/.exec(url!)!
    const blob = server.held.get(id)!
    expect(blob.length).toBeGreaterThan(12)
    const asText = new TextDecoder().decode(blob)
    expect(asText).not.toContain('lorem')
    expect(asText).not.toContain('Verse')
    expect(asText).not.toContain('A song')
  })

  it('opens from the address, fetching by id and decrypting with the key from the fragment', async () => {
    const server = fakeServer()
    const url = await makeLink({ sheet: SHEET, title: 'A song' }, server)
    const u = new URL(url!)
    const found = { id: u.pathname.slice(3), key: u.hash.slice(1) }
    expect(await openShared(found, server)).toEqual({ sheet: SHEET, title: 'A song' })
    // Wrong key, or a share that is gone: nothing, not a crash.
    expect(await openShared({ id: found.id, key: 'A'.repeat(22) }, server)).toBeNull()
    expect(await openShared({ id: 'zzzzzzzz', key: found.key }, server)).toBeNull()
  })

  it('falls back to the long link when the server will not take it', async () => {
    const server = fakeServer()
    server.refuse = true
    const url = await makeLink({ sheet: SHEET }, server)
    expect(url!.startsWith(`${location.origin}/#s=1.`)).toBe(true)
    expect(await openShared({ fragment: url!.split('#s=')[1] }, server)).toEqual({ sheet: SHEET })
  })
})

describe('sending', () => {
  const nav = navigator as Omit<Navigator, 'share'> & { share?: unknown }
  const hadShare = nav.share
  const hadClipboard = navigator.clipboard
  afterEach(() => {
    if (hadShare === undefined) delete nav.share
    else nav.share = hadShare
    Object.defineProperty(navigator, 'clipboard', { value: hadClipboard, configurable: true })
  })

  it('uses the share sheet where there is one, and treats a dismissal as done', async () => {
    const got: unknown[] = []
    nav.share = (d: unknown) => {
      got.push(d)
      return Promise.resolve()
    }
    expect(await shareLink('https://x/#s=1.a', 'title')).toBe('shared')
    expect(got).toEqual([{ title: 'title', url: 'https://x/#s=1.a' }])
    nav.share = () => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' }))
    expect(await shareLink('u', 't')).toBe('shared')
  })

  it('falls back to the clipboard, and says so when even that is refused', async () => {
    delete nav.share
    const written: string[] = []
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s: string) => { written.push(s); return Promise.resolve() } }, configurable: true })
    expect(await shareLink('https://x/#s=1.a', 't')).toBe('copied')
    expect(written).toEqual(['https://x/#s=1.a'])
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true })
    expect(await shareLink('u', 't')).toBe('failed')
  })
})
