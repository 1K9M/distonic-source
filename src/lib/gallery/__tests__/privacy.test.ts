import { beforeEach, describe, expect, it } from 'vitest'
import { parseSong } from '../../parser'
import { SECTION_KINDS, chordsOnly, publish, publishedSectionName } from '../index'
import type { GalleryTransport } from '../transport'

/*
  Phase 82, P1: the publishing privacy boundary, tested on the wire. Every
  private word below is placeholder vocabulary so the repository still holds
  no song text; each is distinctive so that finding it anywhere in the
  serialised request is unambiguous.
*/

const PRIVATE = ['quartzsphinx', 'vexinglydaft', 'loremrehearsal', 'dolorsecret', 'ametnotebook', 'zebrajugs']

const SHEET = `{title: Quartzsphinx Title}
{comment: dolorsecret}
{artist: vexinglydaft}

[Loremrehearsal note]
Am        F         C        G
lorem ipsum ametnotebook sit amet

[Chorus 2]
[Am]lorem [F]zebrajugs [C]dolor [G]sit

[Verse II]
F  G  Am  Am

Dolorsecret section:
C  G  F  C`

function recording(): { transport: GalleryTransport; sent: string[] } {
  const sent: string[] = []
  const transport: GalleryTransport = {
    async publish(body) {
      sent.push(JSON.stringify(body))
      return { status: 201, body: { id: 'abcdefgh' } }
    },
    async get() {
      return { status: 404, body: null }
    },
    async learn() {
      return { status: 404, body: null }
    },
  }
  return { transport, sent }
}

describe('publishing sends structure, never a heading as typed (P1)', () => {
  beforeEach(() => {
    // A note of the person's own, sitting in storage where a careless path could read it.
    localStorage.setItem('harmony.notes.v1', JSON.stringify([{ id: 'n1', songKey: 'k', text: 'ametnotebook dolorsecret', createdAt: 1, updatedAt: 1, anchor: { kind: 'chord' } }]))
  })

  it('no private word from headings, directives, words or notes reaches the transport', async () => {
    const { transport, sent } = recording()
    const r = await publish({ song: parseSong(SHEET), title: 'Public Title', artist: 'Public Band', centre: null }, transport)
    expect(r.ok).toBe(true)
    expect(sent).toHaveLength(1)
    const wire = sent[0].toLowerCase()
    for (const w of PRIVATE) expect(wire, w).not.toContain(w)
    expect(wire).not.toMatch(/lorem|ipsum|note|rehearsal/)
  })

  it('the only free text sent is the title and the artist the dialog gave', async () => {
    const { transport, sent } = recording()
    await publish({ song: parseSong(SHEET), title: 'Public Title', artist: 'Public Band', centre: null }, transport)
    const body = JSON.parse(sent[0]) as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual(['artist', 'chords', 'key', 'title'])
    expect(body.title).toBe('Public Title')
    expect(body.artist).toBe('Public Band')
    const headers = String(body.chords).split('\n').filter((l) => l.startsWith('['))
    const vocabulary = new RegExp(`^\\[(?:${SECTION_KINDS.map((k) => (k === 'pre-chorus' ? 'Pre-chorus' : k[0].toUpperCase() + k.slice(1))).join('|')})(?: \\d{1,2})?\\]$`)
    for (const h of headers) expect(h).toMatch(vocabulary)
    expect(headers).toEqual(['[Section 1]', '[Chorus 2]', '[Verse 2]'])
  })

  it('maps headings onto the closed vocabulary with their number', () => {
    const cases: [string, string][] = [
      ['Verse 1', 'Verse 1'],
      ['VERSE', 'Verse'],
      ['Pre-Chorus', 'Pre-chorus'],
      ['Prechorus 2', 'Pre-chorus 2'],
      ['Refrain', 'Chorus'],
      ['Hook', 'Chorus'],
      ['Middle 8', 'Bridge'],
      ['Guitar Solo', 'Solo'],
      ['Instrumental', 'Interlude'],
      ['Coda', 'Outro'],
      ['Bridge (x2)', 'Bridge'],
      ['Intro:', 'Intro'],
      ['Verse III', 'Verse 3'],
      ['サビ', 'Chorus'],
      ['Couplet 2', 'Verse 2'],
      ['Loremrehearsal note', 'Section 7'],
      ['Chorus for dolorsecret', 'Section 7'],
    ]
    for (const [name, want] of cases) expect(publishedSectionName(name, 7), name).toBe(want)
  })

  it('the published chart still passes as chords only', () => {
    const out = chordsOnly(parseSong(SHEET))
    for (const w of PRIVATE) expect(out.toLowerCase()).not.toContain(w)
  })
})
