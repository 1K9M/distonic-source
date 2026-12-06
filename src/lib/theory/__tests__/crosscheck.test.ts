/**
 * theory/ against tonal, an independent implementation (song-notes pilot, A2).
 *
 * Every table entry and ≥10,000 random interval computations. A disagreement
 * fails the build. It is resolved by adding an explicit fixture and a line in
 * CONVENTIONS.md, and — only then — an entry in KNOWN below; neither library
 * is the automatic authority. KNOWN is itself checked: an entry that no longer
 * disagrees fails too, so the list cannot rot.
 */

import { Chord, Interval, Note, Scale } from 'tonal'
import { describe, expect, it } from 'vitest'
import { FAMILIES, SCALES, between, chordTones, degree, parseNote, pc, readChord, scaleNotes, shortest, signed, spell, upward, type Spelled } from '../index.ts'

/** Deliberate differences, each with its CONVENTIONS.md section and a fixture in fixtures.test.ts. */
const KNOWN: Record<string, { kind: 'spelling' | 'order'; why: string }> = {
  'm7#5': { kind: 'spelling', why: 'CONVENTIONS §3: the symbol says #5, so the fifth is augmented (G♯ in Cm7♯5); tonal spells a ♭6 (A♭). Same pitch classes.' },
  'm9b5': { kind: 'order', why: 'CONVENTIONS §3: the ninth is listed after the seventh; tonal lists it as a second. Same notes, same spelling.' },
}

const ROOTS: string[] = []
for (const l of ['C', 'D', 'E', 'F', 'G', 'A', 'B']) for (const a of ['b', '', '#']) ROOTS.push(l + a)

const toneSet = (xs: string[]) => xs.join(' ')

describe('chord table vs tonal', () => {
  for (const f of FAMILIES)
    for (const alias of f.aliases)
      it(`${alias || '(major)'} on 21 roots`, () => {
        for (const r of ROOTS) {
          const sym = r + alias
          const ours = chordTones(sym)
          const theirs = Chord.get(sym.replace(/[Δ∆]/g, 'maj7')).notes
          expect(ours, `${sym}: theory refused an alias it lists`).not.toBeNull()
          expect(theirs.length, `${sym}: tonal does not know an alias theory accepts — the engine could never see it`).toBeGreaterThan(0)
          if (KNOWN[f.id]) {
            expect(new Set(ours!.map((n) => pc(n))), `${sym}: pitch classes must still agree`).toEqual(new Set(theirs.map((n) => Note.chroma(n))))
            if (KNOWN[f.id].kind === 'order') expect([...ours!].sort(), `${sym}: only the order may differ`).toEqual([...theirs].sort())
            expect(toneSet(ours!), `${sym}: KNOWN says these differ — they no longer do; remove the entry`).not.toBe(toneSet(theirs))
            continue
          }
          expect(toneSet(ours!), sym).toBe(toneSet(theirs))
        }
      })

  it('slash chords: every family over nine basses, on C, F# and Bb', () => {
    let n = 0
    let enharmonic = 0
    let extension = 0
    for (const f of FAMILIES) {
      if (KNOWN[f.id]) continue
      for (const root of ['C', 'F#', 'Bb'])
        for (const bass of ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Bb', 'F#']) {
          const sym = `${root}${f.id}/${bass}`
          const ours = chordTones(sym)!
          const t = Chord.get(sym)
          if (t.empty) continue
          n++
          // CONVENTIONS §3: a bass that is a chord tone under another spelling is that tone,
          // written as the bass is written. tonal adds it as a fifth note (F#/Bb → Bb F# A# C#).
          const member = readChord(sym)
          const respelled = member.kind === 'chord' && member.tones.some((x) => pc(spell(x)) === pc(bass) && spell(x) !== bass)
          if (respelled) {
            enharmonic++
            expect(ours[0], sym).toBe(bass)
            expect(new Set(ours.map((x) => pc(x))), sym).toEqual(new Set(t.notes.map((x) => Note.chroma(x))))
            expect(ours.length, `${sym}: one pitch, not two`).toBe(t.notes.length - 1)
            continue
          }
          // CONVENTIONS §3: a bass that is an upper extension (the D of C9/D) is listed once.
          // tonal matches the bass by simple interval (2M) against the chord's compound one (9M),
          // misses it, and lists the note twice: C9/D → D C E G Bb D.
          const pcs = t.notes.map((x) => Note.chroma(x))
          if (new Set(pcs).size < pcs.length) {
            extension++
            const once = t.notes.filter((x, k) => pcs.indexOf(Note.chroma(x)) === k)
            expect(toneSet(ours), sym).toBe(toneSet(once))
            continue
          }
          expect(toneSet(ours), sym).toBe(toneSet(t.notes))
        }
    }
    expect(n).toBeGreaterThan(1000)
    expect(enharmonic).toBeGreaterThan(0)
    expect(extension).toBeGreaterThan(0)
  })

  it('KNOWN is exactly the list of families that disagree', () => {
    const disagree = FAMILIES.filter((f) => ROOTS.some((r) => toneSet(chordTones(r + f.id)!) !== toneSet(Chord.get(r + f.id).notes))).map((f) => f.id)
    for (const k of Object.keys(KNOWN)) expect(KNOWN[k].why).toMatch(/CONVENTIONS §\d/)
    expect(disagree.sort()).toEqual(Object.keys(KNOWN).sort())
  })

  it('ambiguous suffixes are ones tonal resolves silently — which is why theory keeps them apart', () => {
    for (const s of ['C2', 'C7alt', 'Calt7']) {
      expect(readChord(s).kind).toBe('ambiguous')
      expect(Chord.get(s).empty).toBe(false)
    }
  })
})

describe('scales vs tonal', () => {
  for (const name of Object.keys(SCALES))
    it(`${name} on 21 tonics`, () => {
      for (const t of ROOTS) expect(scaleNotes(t, name)!.join(' '), `${t} ${name}`).toBe(Scale.get(`${t} ${name}`).notes.join(' '))
    })
})

describe('degrees vs tonal intervals (the engine\'s numeral rule)', () => {
  it('every root over every tonic', () => {
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
    for (const t of ROOTS)
      for (const r of ROOTS) {
        const iv = Interval.get(Interval.distance(t, r))
        const num = ((iv.num ?? 1) - 1) % 7
        const alt = iv.alt ?? 0
        const engine = (alt < 0 ? 'b'.repeat(-alt) : '#'.repeat(alt)) + ROMAN[num]
        const ours = degree(t, r)
        // Past doubly altered theory refuses to name a degree (CONVENTIONS §2); tonal names it.
        if (!ours) {
          expect(Math.abs(alt), `${r} over ${t}`).toBeGreaterThan(2)
          continue
        }
        expect(ours.numeral, `${r} over ${t}`).toBe(engine)
      }
  })
})

describe('10,000+ random intervals vs tonal', () => {
  // A fixed seed: a failure reproduces.
  let seed = 20260929
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
  const NOTES: string[] = []
  for (const l of ['C', 'D', 'E', 'F', 'G', 'A', 'B']) for (const a of ['bb', 'b', '', '#', '##']) NOTES.push(l + a)

  it('names, sizes, directed and shortest distances agree', () => {
    let checked = 0
    for (let i = 0; i < 13000; i++) {
      const a = NOTES[Math.floor(rand() * NOTES.length)]
      const b = NOTES[Math.floor(rand() * NOTES.length)]
      const ours = between(a, b)
      const tonalName = Interval.distance(a, b)
      const t = Interval.get(tonalName)
      // Directed and shortest distances: pure pitch-class arithmetic.
      const up = (((Note.chroma(b)! - Note.chroma(a)!) % 12) + 12) % 12
      expect(upward(a, b)).toBe(up)
      expect(shortest(a, b)).toBe(Math.min(up, 12 - up))
      expect(Math.abs(signed(a, b))).toBe(Math.min(up, 12 - up))
      // Names beyond doubly altered are refused by theory; tonal names them. Those are not a disagreement to settle.
      if (!ours) {
        expect(Math.abs(t.alt ?? 0) > 2 || /ddd|AAA/.test(t.q ?? '')).toBe(true)
        continue
      }
      expect(`${ours.number}${ours.quality}`, `${a}→${b}`).toBe(`${t.num}${t.q}`)
      expect(ours.semitones, `${a}→${b}`).toBe(Interval.semitones(tonalName))
      checked++
    }
    expect(checked).toBeGreaterThanOrEqual(10000)
  })

  it('spelling round-trips', () => {
    for (const n of NOTES) {
      const s = parseNote(n) as Spelled
      expect(spell(s)).toBe(n)
      expect(pc(n)).toBe(Note.chroma(n))
    }
  })
})
