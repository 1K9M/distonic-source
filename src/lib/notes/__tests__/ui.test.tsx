/**
 * Song-notes pilot, C6 and §6: the notes on the page. The overview renders
 * them in the liner-notes shape, the concept keeps its /learn link with the
 * pinned chord's sentence in place of the stock hook, and the drawer sets
 * the in-place sentence above an unchanged three-level explanation.
 */

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ChordDrawer } from '../../../components/ChordDrawer'
import { Overview } from '../../../components/Overview'
import { analyseSheet } from '../../learn/analyse'
import { detectKeys } from '../../key'
import { overviewFor } from '../../overview'
import { flattenChords, parseSong } from '../../parser'
import { renderHook } from '@testing-library/react'
import { servedNotes, useSongNotes } from '../useNotes'
import { chordNote } from '../../liner'

const CREEP = '[Verse]\nG  B  C  Cm\nG  B  C  Cm\n[Chorus]\nG  B  C  Cm\nG  B  C  Cm\n'

afterEach(cleanup)

describe('notes in the browser', () => {
  it('are written here, from the chart, for a song nobody published', async () => {
    const { result } = renderHook(() => useSongNotes(true, CREEP, 'G ionian', null))
    await waitFor(() => expect(result.current).not.toBeNull())
    expect(result.current!.writer).toBe('notes-v1')
    expect(result.current!.sections[0].text).toContain('D on G, up to D♯ on B')
    expect(chordNote(result.current, 'B', 'Verse')?.text).toMatch(/\bIII\b[^.]*\bV\/vi\b/)
  })
  it('take a served set when it is this writer\'s, and nothing when switched off', () => {
    const served = { writer: 'notes-v1', en: { sections: [{ section: 'verse', text: 'Served.', concepts: [] }], inside: [], chords: [] } }
    expect(servedNotes(served)?.sections[0].text).toBe('Served.')
    expect(servedNotes({ en: served.en })).toBeNull()
    const { result } = renderHook(() => useSongNotes(true, CREEP, null, served))
    expect(result.current?.sections[0].text).toBe('Served.')
    const off = renderHook(() => useSongNotes(false, CREEP, null, served))
    expect(off.result.current).toBeNull()
  })
})

describe('the overview and the drawer (§6)', () => {
  it('keeps the concept link and puts the pinned chord\'s sentence where the hook was', () => {
    const a = analyseSheet(CREEP, 'G ionian')
    const data = overviewFor(a.chords, detectKeys(flattenChords(parseSong(CREEP))), a.detections)!
    const liner = { sections: [{ section: 'verse', text: 'Verse text with Cm.', concepts: [] }], inside: [], chords: [] }
    render(<Overview data={data} liner={liner} moveSentence="Cm is the iv of G minor." hideOutside />)
    const move = document.querySelector('[data-notes-move]') as HTMLElement
    expect(move).toHaveTextContent('Cm is the iv of G minor.')
    expect(move.querySelector('a')!.getAttribute('href')).toBe(`/learn/${data.move!.concept}`)
    expect(document.querySelector('[data-liner-section="verse"]')).toHaveTextContent('Verse text with Cm.')
  })
  it('says the song line above the sections', () => {
    const a = analyseSheet(CREEP, 'G ionian')
    const data = overviewFor(a.chords, detectKeys(flattenChords(parseSong(CREEP))), a.detections)!
    const liner = { song: 'The song keeps coming back to one progression.', sections: [{ section: 'verse', text: 'Verse text with Cm.', concepts: [] }], inside: [], chords: [] }
    render(<Overview data={data} liner={liner} hideOutside />)
    const song = document.querySelector('[data-liner-song]') as HTMLElement
    expect(song).toHaveTextContent('The song keeps coming back to one progression.')
    expect(song.compareDocumentPosition(document.querySelector('[data-liner-section="verse"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('labels a merged paragraph with every section it speaks for', () => {
    const a = analyseSheet(CREEP, 'G ionian')
    const data = overviewFor(a.chords, detectKeys(flattenChords(parseSong(CREEP))), a.detections)!
    const liner = { sections: [{ section: 'chorus', covers: ['bridge'], text: 'The chorus and the bridge repeat the chords of the verse: G, B, C and Cm.', concepts: [] }], inside: [], chords: [] }
    render(<Overview data={data} liner={liner} hideOutside />)
    expect((document.querySelector('[data-liner-section="chorus"] span') as HTMLElement).textContent).toBe('chorus · bridge')
  })
  it('sets the in-place sentence above the explanation, which stays', () => {
    const a = analyseSheet(CREEP, 'G ionian')
    const cm = a.chords.find((c) => c.symbol === 'Cm')!
    const props = { chord: cm, centre: a.home, home: a.home, colourMode: 'function' as const, level: 2 as const, tuningId: 'e-standard', onTuningChange: () => {}, onClose: () => {}, onPlay: () => {}, inline: true as const }
    render(<ChordDrawer {...props} inPlace="Cm is the iv of G minor." />)
    const p = document.querySelector('[data-notes-chord]') as HTMLElement
    expect(p).toHaveTextContent('Cm is the iv of G minor.')
    const prose = document.querySelector('[data-prose]') as HTMLElement
    expect(p.compareDocumentPosition(prose) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(prose.querySelectorAll('li').length).toBeGreaterThan(0)
    expect(screen.queryByText(/data-liner-chord/)).toBeNull()
  })
})
