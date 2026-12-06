/**
 * The owner's review, section E: adversarial charts (from GPT's matrix).
 * Each must pass every deterministic check, and say only what it may.
 */

import { describe, expect, it } from 'vitest'
import { buildPayload } from '../../../../liner/payload.ts'
import { checkNotes } from '../checks.ts'
import { writeNotes } from '../compose.ts'
import { movePredicate } from '../plan.ts'
import POOLS from '../pools/en.json'
import type { Pools } from '../types.ts'

const pools = POOLS as Pools
const write = (chords: string, key: string | null = null) => {
  const p = buildPayload({ title: '', artist: null, chords, key_override: key })
  const n = writeNotes(p, pools)
  return { p, n, text: [...n.sections.map((s) => s.text), ...n.inside.map((s) => s.clause), ...n.chords.map((c) => c.text)].join(' '), failures: checkNotes(n, p, pools) }
}

describe('adversarial fixtures (review E)', () => {
  it('one chord', () => {
    const r = write('[Verse]\nC\n', 'C ionian')
    expect(r.failures).toEqual([])
    expect(r.text).not.toMatch(/\bone chords\b/)
  })
  it('zero outside: no "zero", no "none of them" count sentence, no outside claim', () => {
    const r = write('[Verse]\nC  F  G  C\n', 'C ionian')
    expect(r.failures).toEqual([])
    expect(r.text).not.toMatch(/\bzero\b|from outside the key:/)
  })
  it('all outside', () => {
    const r = write('[Verse]\nDb  Eb  Ab  Db\n', 'C ionian')
    expect(r.failures).toEqual([])
  })
  it('Cm–E♭m–G–Cm: no chord count opens the section; the summary names what E♭m brings (phase 85b)', () => {
    const r = write('[Verse]\nCm  Ebm  G  Cm\n', 'C phrygian')
    expect(r.failures).toEqual([])
    const open = r.n.ledger[0].slots.find((s) => s.kind === 'open')!
    expect((open.bindings.outsideDetail.value as { chord: string }[]).map((x) => x.chord)).toEqual(['Ebm'])
    expect(r.text).not.toMatch(/\b(three|four) chords\b/)
    // The summary already says E♭m brings G♭: no second sentence says it again.
    expect(r.n.sections[0].text.match(/G♭, which the key|brings in G♭/g)?.length).toBe(1)
  })
  it('A♭7 → F, then D♭ later: the target stays D♭ and only the immediate non-arrival is said', () => {
    const r = write('[Chorus]\nCm  Ab7  F  Db  Cm\n', 'C phrygian')
    expect(r.failures).toEqual([])
    expect(r.text).not.toMatch(/never comes|never arrives/)
  })
  it('B → C where D♯ → E is possible: Em absent is not E absent', () => {
    const r = write('[Verse]\nG  B  C  Cm\nG  B  C  Cm\n', 'G ionian')
    expect(r.failures).toEqual([])
    expect(r.text).not.toMatch(/\bE never\b|never comes/)
  })
  it('the major V in a minor key', () => {
    const r = write('[Verse]\nAm  Dm  E  Am\nAm  Dm  E  Am\n', 'A aeolian')
    expect(r.failures).toEqual([])
    expect(r.n.ledger.flatMap((l) => l.slots).some((s) => s.variant === 'minor-dominant')).toBe(true)
  })
  it('an enharmonic pair is stated as this path\'s fact only', () => {
    const r = write('[Verse]\nG  B  C  Cm\nG  B  C  Cm\n', 'G ionian')
    expect(r.text).not.toMatch(/always spelled|is always/)
    expect(r.text).toMatch(/here/)
  })
  it('the same chords in another layout are called the same chords, nothing more', () => {
    const r = write('[Verse]\nC  G  Am  F\n[Chorus]\nC  G\nAm  F\n', 'C ionian')
    expect(r.failures).toEqual([])
    expect(r.text).not.toMatch(/same rhythm|exactly the same|identical/)
  })
  it('an internal cadence in a long section writes no cadence while cadences are held', () => {
    const r = write('[Verse]\nC  F  G  C  Am  F  G  C\nC  F  G  C  Am  F  G  C\n', 'C ionian')
    expect(r.failures).toEqual([])
    expect(r.n.ledger.flatMap((l) => l.slots).some((s) => s.kind === 'position')).toBe(false)
  })
  it('a four-chord loop with an outside chord is not called an all-in-key loop', () => {
    const r = write('[Verse]\nC  G  Am  Bb\nC  G  Am  Bb\n', 'C ionian')
    expect(r.failures).toEqual([])
    expect(r.text).not.toMatch(/all in the key/)
  })
  it('a ♭VII native to the mode is not the borrowed ♭VII', () => {
    const p = buildPayload({ title: '', artist: null, chords: '[Verse]\nG  F  C  G\n', key_override: 'G mixolydian' })
    const f = p.sections[0].chords.find((c) => c.symbol === 'F')!
    expect(movePredicate(p, p.sections[0], f, 'flat-seven').ok).toBe(false)
    expect(write('[Verse]\nG  F  C  G\n', 'G mixolydian').failures).toEqual([])
  })
  it('a single chord past the list limit is not rolled up alone', () => {
    const r = write('[Chorus]\nC  Db  D  Eb  E  F#  C\n', 'C ionian')
    expect(r.failures).toEqual([])
    expect(r.n.ledger[0].sentences.filter((s) => s.entry.startsWith('what.rollup')).every((s) => s.slots.length > 1)).toBe(true)
  })
  it('an outside chord at the very end, with no next chord', () => {
    const r = write('[Outro]\nC  F  G  Ab\n', 'C ionian')
    expect(r.failures).toEqual([])
  })
  it('a transposed repeat is routed to the transposed wording, never "the same chords"', () => {
    const r = write('[Verse]\nG  D  Em  C\nG  D  Em  C\n[Chorus]\nAb  Eb  Fm  Db\nAb  Eb  Fm  Db\n', 'G ionian')
    expect(r.failures).toEqual([])
    const rep = r.n.ledger.flatMap((l) => l.sentences).filter((s) => s.entry.startsWith('repeat.'))
    expect(rep.length).toBeGreaterThan(0)
    expect(rep.every((s) => /transposed/.test(s.entry))).toBe(true)
  })
  it('a closed path with no enharmonic pair never gets the spelling sentence', () => {
    const r = write('[Verse]\nC  Ab  Bb  C\nC  Ab  Bb  C\n', 'C ionian')
    expect(r.failures).toEqual([])
    expect(r.text).not.toMatch(/spelled .* on the way up/)
  })
})
