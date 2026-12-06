import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { gate, type Board } from '../scoreboard'

const s = (hit: number, total: number) => ({ hit, total, pct: total === 0 ? null : Math.round((hit / total) * 1000) / 10 })
const dims = (k: number) => ({ scored: 4, pending: 0, songKey: s(k, 4), sectionKey: s(7, 10), numeral: s(25, 25), relationship: s(23, 25), chordScale: s(22, 25) })
const board = (key: number, modP: number, bookKey = 2): Board => ({
  key: { n: 1000, accuracy: s(key, 1000), classes: { 'lydian-a-fourth-up': 0, 'fourth-as-home': 0, 'fifth-as-home': 0, 'relative-minor': 0, other: 0 }, firstChord: 0 },
  billboard: { n: 700, tonic: s(560, 700), modulationPrecision: s(modP, 300), modulationRecall: s(60, 66) },
  books: { published: dims(bookKey), video: dims(3) },
  cadence: null,
})

describe('the scoreboard gate (phase 94 nightly rule)', () => {
  it('passes when a primary metric rises and nothing falls', () => {
    expect(gate(board(840, 60), board(845, 60)).pass).toBe(true)
  })
  it('fails when no primary metric rose', () => {
    const r = gate(board(840, 60), board(840, 60))
    expect(r.pass).toBe(false)
    expect(r.rose).toEqual([])
  })
  it('fails when any metric over 50 items drops by more than 0.5 points, even if a primary rose', () => {
    const base = board(840, 60)
    const now = board(850, 60)
    ;(now.billboard as { tonic: unknown }).tonic = s(555, 700) // 80.0 -> 79.3
    const r = gate(base, now)
    expect(r.pass).toBe(false)
    expect(r.fell.map((f) => f.metric)).toEqual(['billboard.tonic'])
  })
  it('on a small corpus, one lost song is a regression', () => {
    const r = gate(board(840, 60, 2), board(850, 60, 1))
    expect(r.fell.map((f) => f.metric)).toEqual(['books.published.songKey'])
  })
})

describe('the working path never opens a held-out door', () => {
  it('working() reads only the tuning loaders', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'scoreboard.ts'), 'utf8')
    const body = /export function working\(\)[^{]*\{([\s\S]*?)\n\}/.exec(src)![1]
    const tuning = /function safeTuning\(\)[^{]*\{([\s\S]*?)\n\}/.exec(src)![1]
    for (const part of [body, tuning]) {
      expect(part).not.toMatch(/loadForReporting|loadHeldOut|loadBookHeldOut|billboardPart\(true\)|heldOut\(/)
    }
    expect(body).toMatch(/billboardPart\(false\)/)
    expect(body).toMatch(/loadBookWorking\(\)/)
  })
})
