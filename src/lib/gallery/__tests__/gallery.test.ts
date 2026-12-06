import { describe, expect, it } from 'vitest'
import { parseSong } from '../../parser'
import { chordsOnly, galleryInAddress, guessNames, openEntry, publish } from '../index'
import type { GalleryTransport } from '../transport'

/*
  What leaves the browser for the gallery is built from the parsed song's
  chords and their columns, never from its words. The fixtures' words are
  lorem ipsum; the assertion is that none of them survive.
*/

const UG = `Wonder Song - The Band
Capo 2

[Verse 1]
Am        F         C        G
lorem ipsum dolor   sit amet consectetur
Am F C G

Chorus:
F     G     Am    Am
adipiscing elit sed do`

const CHORDPRO = `{title: Inline Song}
[Am]lorem [F]ipsum [C]dolor [G]sit
[F]amet [G]consectetur`

describe('chordsOnly', () => {
  it('keeps headers and chord lines at their columns, drops every word', () => {
    const out = chordsOnly(parseSong(UG))
    expect(out).toBe('[Verse 1]\nAm        F         C        G\nAm F C G\n\n[Chorus]\nF     G     Am    Am')
    expect(out).not.toMatch(/lorem|ipsum|dolor|amet|elit/)
  })

  it('turns ChordPro inline chords into chord lines, at the columns they sat over', () => {
    const out = chordsOnly(parseSong(CHORDPRO))
    expect(out).toBe('Am    F     C     G\nF    G')
    expect(out).not.toMatch(/lorem|ipsum|amet/)
  })

  it('is a chords-only sheet the server would accept: every line a header or chords', () => {
    const out = chordsOnly(parseSong(UG))
    for (const line of out.split('\n')) expect(line === '' || /^\[.*\]$/.test(line) || /^[A-G][^a-z]*$/.test(line.replace(/m|sus|dim|aug|add|maj/g, ''))).toBe(true)
  })
})

describe('guessNames', () => {
  it('splits a "Title - Artist" or "Title by Artist" line, else leaves the artist empty', () => {
    expect(guessNames('Wonder Song - The Band')).toEqual({ title: 'Wonder Song', artist: 'The Band' })
    expect(guessNames('Wonder Song – The Band')).toEqual({ title: 'Wonder Song', artist: 'The Band' })
    expect(guessNames('Wonder Song by The Band')).toEqual({ title: 'Wonder Song', artist: 'The Band' })
    expect(guessNames('Wonder Song')).toEqual({ title: 'Wonder Song', artist: '' })
    expect(guessNames('Untitled sheet')).toEqual({ title: '', artist: '' })
  })
})

let flaky = 0
let flakyGet = 0
function fakeTransport() {
  const sent: unknown[] = []
  const t: GalleryTransport & { sent: unknown[] } = {
    sent,
    async publish(body) {
      sent.push(body)
      return { status: 201, body: { id: 'abcdefgh', url: '/g/abcdefgh' } }
    },
    async get(id) {
      if (id === 'dropdrop') return { status: ++flakyGet < 2 ? 0 : 200, body: flakyGet < 2 ? null : { id, title: 'Late Song', artist: null, chords: '[Verse]\nAm F C G', key: null } }
      return id === 'abcdefgh' ? { status: 200, body: { id, title: 'Wonder Song', artist: 'The Band', chords: '[Verse]\nAm F C G', key: 'A aeolian' } } : { status: 404, body: null }
    },
    async learn(concept) {
      if (concept === 'flaky') return { status: ++flaky < 3 ? 0 : 200, body: flaky < 3 ? null : { songs: [], total: 31, count: 0, section: null } }
      if (concept === 'down') return { status: 0, body: null }
      return concept === 'borrowed-iv'
        ? { status: 200, body: { songs: [{ id: 'abcdefgh', title: 'Wonder Song', artist: 'The Band', key: null, ordinal: 2, section: 'chorus', symbol: 'Fm' }, { id: 'bad id', title: 'x', artist: null, key: null, ordinal: 0, section: '', symbol: '' }], total: 31, count: 4, section: 'chorus' } }
        : { status: 200, body: { songs: [], total: 31, count: 0, section: null } }
    },
  }
  return t
}

describe('publish', () => {
  it('sends title, artist, the chords-only sheet and the key, and returns the page', async () => {
    const t = fakeTransport()
    const r = await publish({ song: parseSong(UG), title: 'Wonder Song', artist: 'The Band', centre: { tonic: 'A', mode: 'aeolian' } }, t)
    expect(r).toEqual({ ok: true, id: 'abcdefgh', url: 'https://distonic.app/g/abcdefgh', existing: false })
    expect(t.sent[0]).toEqual({ title: 'Wonder Song', artist: 'The Band', chords: chordsOnly(parseSong(UG)), key: { tonic: 'A', mode: 'aeolian' } })
    expect(JSON.stringify(t.sent)).not.toMatch(/lorem|ipsum/)
  })

  it('a 200 means the chart was already there (phase 72)', async () => {
    const t = fakeTransport()
    t.publish = async () => ({ status: 200, body: { id: 'abcdefgh', url: '/g/abcdefgh' } })
    expect(await publish({ song: parseSong(UG), title: 'Wonder Song', artist: '', centre: null }, t)).toMatchObject({ ok: true, existing: true })
  })

  it('passes the server\'s reason back, and says so when the network is gone', async () => {
    const t = fakeTransport()
    t.publish = async () => ({ status: 400, body: { reason: 'title' } })
    expect(await publish({ song: parseSong(UG), title: 'x.com', artist: '', centre: null }, t)).toEqual({ ok: false, reason: 'title' })
    t.publish = async () => ({ status: 0, body: null })
    expect(await publish({ song: parseSong(UG), title: 'x', artist: '', centre: null }, t)).toEqual({ ok: false, reason: 'network' })
  })
})

describe('opening an entry', () => {
  it('reads the id from /g/<id> and /g/<id>/<slug>, and nothing else', () => {
    for (const [path, id] of [['/g/abcdefgh', 'abcdefgh'], ['/g/abcdefgh/wonder-song-the-band', 'abcdefgh'], ['/g', null], ['/g/abc', null], ['/s/abcdefgh', null], ['/', null]] as const) {
      window.history.replaceState(null, '', path)
      expect(galleryInAddress()).toBe(id)
    }
    window.history.replaceState(null, '', '/')
  })

  it('fetches the entry and hands back a sheet, a title and a centre', async () => {
    const t = fakeTransport()
    expect(await openEntry('abcdefgh', t)).toEqual({ sheet: '[Verse]\nAm F C G', title: 'Wonder Song', artist: 'The Band', centre: { tonic: 'A', mode: 'aeolian' }, versions: [], like: [] })
    expect(await openEntry('zzzzzzzz', t)).toBeNull()
  })
})

describe('songs that use a concept (phase 75; one answer with retry, phase 76)', () => {
  it('returns the songs, ids checked, at most three, with the share they are drawn from and a deep link', async () => {
    const { conceptSongs, entryLink } = await import('../index')
    const t = fakeTransport()
    const a = (await conceptSongs('borrowed-iv', t))!
    expect(a.songs).toHaveLength(1)
    expect(a.songs[0]).toMatchObject({ id: 'abcdefgh', ordinal: 2, section: 'chorus', symbol: 'Fm' })
    expect(a.pct).toBe(13)
    expect(a.section).toBe('chorus')
    expect(entryLink(a.songs[0])).toBe('/g/abcdefgh/wonder-song-the-band#at=2')
    expect((await conceptSongs('three-chords', t))!.songs).toEqual([])
    expect((await conceptSongs('three-chords', t))!.pct).toBeNull()
    expect(await conceptSongs('Not A Concept!', t)).toBeNull()
  })

  it('opening an entry retries a dropped request too (block 6)', async () => {
    const { openEntry } = await import('../index')
    flakyGet = 0
    expect((await openEntry('dropdrop', fakeTransport()))?.title).toBe('Late Song')
    expect(flakyGet).toBe(2)
  })

  it('retries a failed request, and reports failure as null — never as an empty list', async () => {
    const { conceptSongs } = await import('../index')
    const t = fakeTransport()
    flaky = 0
    expect((await conceptSongs('flaky', t))!.songs).toEqual([])
    expect(flaky).toBe(3)
    expect(await conceptSongs('down', t, 2)).toBeNull()
  })
})
