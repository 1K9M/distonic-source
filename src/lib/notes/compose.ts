/**
 * C5: the notes for one song.
 *
 * The key line once, "reads as", with the engine's reason and a dissent
 * clause when the runner-up is close; one paragraph per section name in
 * playing order; all-diatonic sections folded into one line beside them
 * (the `inside` clauses); the per-chord sentence for the drawer. Output is
 * the liner-notes shape the page already renders, plus the ledger.
 *
 * Pure: (payload, pools) → notes. The payload is a function of the chart,
 * the pools of their version; nothing else is read.
 */

import type { Payload } from '../../../liner/payload.ts'
import { scalePcs } from '../theory/scales.ts'
import { chordSlot, planSong, rootPc, targetChord } from './plan.ts'
import { en } from './realise/en.ts'
import { wordsFor } from './realise/index.ts'
import { renderWith } from './realise/render.ts'
import { choose } from './select.ts'
import { mainProgression } from './song.ts'
import type { Notes, Pools, SectionPlan, Sentence, Slot, TheoryValue } from './types.ts'
import type { Weights } from './rank.ts'
import type { Words } from './words.ts'

/** Required whats past this many in one paragraph are listed together. */
const MAX_WHATS = 4

/**
 * The chord the key line names for a mode's colour, as the chart writes it
 * (phase 85b, item 3): the engine's chord when the chart has it, else the
 * chart's chord on the same root, else nothing.
 */
export function colourChord(p: Payload, symbol: string, numeral: string): { symbol: string; numeral: string } | null {
  const all = p.sections.flatMap((s) => s.chords)
  if (all.some((c) => c.symbol === symbol)) return { symbol, numeral }
  const same = all.find((c) => rootPc(c.symbol) === rootPc(symbol) && c.centre.tonic === p.keyDetail.tonic && c.centre.mode === p.keyDetail.mode)
  return same ? { symbol: same.symbol, numeral: same.numeral } : null
}

const samePitches = (a: { tonic: string; mode: string }, b: { tonic: string; mode: string }) => {
  const x = scalePcs(a.tonic, a.mode)
  const y = scalePcs(b.tonic, b.mode)
  return !!x && !!y && x.size === y.size && [...x].every((n) => y.has(n))
}

/** The key line, as facts the language words (phase 92). */
function keyLine(p: Payload, w: Words): string {
  const k = p.keyDetail
  const r = k.reason
  const colour = r.kind === 'colour' ? colourChord(p, r.symbol, r.numeral) : null
  const reason = colour ? { kind: 'colour' as const, symbol: colour.symbol, numeral: colour.numeral } : r.kind === 'cadence' ? { kind: 'cadence' as const, tonic: r.tonic } : r.kind === 'tonic' ? { kind: 'tonic' as const, tonic: r.tonic } : { kind: 'other' as const }
  // Phase 85b, item 21: a runner-up with the same notes is the same scale seen from another note.
  const runnerUp = k.close && k.runnerUp ? k.runnerUp : null
  return w.keyLine({ tonic: k.tonic, mode: k.mode, reason, runnerUp, samePitches: !!runnerUp && samePitches(k, runnerUp) })
}

/** Review A1: said once, with the key line (English; each language has its own). */
export const CONVENTION = en.convention

/** What one song's sentences share while they are written. */
interface Say {
  used: Set<string>
  /** Numerals and runs already glossed (owner, 2026-09-29; phase 85b, item 20). */
  glossed: Set<string>
  /** "the smallest step there is, onto the home chord": once a song (phase 85b, item 17). */
  homeStep: boolean
  target: (numeral: string) => string | null
  /** Chords already explained, by symbol and reading: said once a song (owner, 2026-10-03). */
  explained: Set<string>
  /** The language's words (phase 92). */
  w: Words
}

function realiseSlot(pools: Pools, slots: Slot[], ids: number[], hash: string, say: Say): Sentence | null {
  let lead = slots[0]
  if (say.homeStep && lead.bindings.homeStep) {
    const { homeStep: _, ...rest } = lead.bindings
    lead = { ...lead, bindings: rest }
  }
  // The seed keeps 'en' for every language, so a song chooses the same idea in each.
  const entry = choose(pools, lead, { hash, lang: 'en', slotIndex: ids[0] }, say.used)
  if (!entry) return null
  if (entry.requires.includes('homeStep')) say.homeStep = true
  const r = renderWith(say.w, entry.text, [lead, ...slots.slice(1)], ids, entry.id)
  if (!r) return null
  const g = say.w.glossNumerals(r.text, say.glossed, say.target)
  return { ...r, text: g.text, inserted: [...r.inserted, ...g.added.map((t): TheoryValue => ({ kind: 'word', value: 'gloss', text: t }))] }
}

/** Several required whats in one sentence: the chords bound as one list. */
function rollupSlot(slots: Slot[], w: Words): Slot {
  const symbols = slots.map((s) => s.bindings.chord.value as string)
  const chords: TheoryValue = { kind: 'chords', value: symbols, text: w.chords(symbols) }
  return { ...slots[0], variant: 'rollup', bindings: { chords }, certainty: 'observed', fact: { ...slots[0].fact, status: 'observed' } }
}

/** A path's shape, so the same line is not traced twice in one song. */
const pathShape = (p: Payload, s: Slot) => {
  const path = p.paths[s.fact.item ?? -1]
  return path ? path.steps.map((x) => `${x.symbol}:${x.note}`).join(' ') : ''
}

/** A motion slot that only repeats what its chord's sentence already says (a leaning or leading tone). */
function restates(motion: Slot, own: Slot | undefined): boolean {
  if (!own) return false
  const from = motion.bindings.from?.value
  const to = motion.bindings.to?.value
  const pairs: [string, string][] = [
    ['leanTone', 'leanTo'],
    ['leadingTone', 'tonic'],
  ]
  return pairs.some(([a, z]) => own.bindings[a]?.value === from && own.bindings[z]?.value === to)
}

function paragraph(p: Payload, plan: SectionPlan, pools: Pools, ctx: Say, base: number, said: Set<string>): Sentence[] {
  const out: Sentence[] = []
  const slots = plan.slots.filter((s) => {
    if (s.kind !== 'path') return true
    const shape = pathShape(p, s)
    if (said.has(shape)) return false
    said.add(shape)
    return true
  })
  const id = (s: Slot) => base + plan.slots.indexOf(s)
  const whats = slots.filter((s) => s.tier === 'required' && (s.kind === 'what' || s.kind === 'reading' || (s.kind === 'diatonic' && s.variant === 'named')))
  // Beyond the first few, plain whats are listed together; readings always get their own sentence.
  // A list of one is not a list: it stays where it plays.
  let plain = 0
  for (const s of whats) if (s.kind === 'what' && !s.rollup && !s.coveredBy && ++plain > MAX_WHATS) s.rollup = true
  if (whats.filter((s) => s.rollup).length === 1) for (const s of whats) s.rollup = false
  const byChord = new Map<number, Slot[]>()
  for (const s of slots) if (s.kind === 'motion' && s.fact.chord !== undefined) byChord.set(s.fact.chord, [...(byChord.get(s.fact.chord) ?? []), s])
  const say = (group: Slot[], also: Slot[] = []) => {
    const r = realiseSlot(pools, group, group.map(id), p.hash, ctx)
    if (r) out.push(also.length ? { ...r, slots: [...r.slots, ...also.map(id)] } : r)
  }
  const open = slots.find((s) => s.kind === 'open')
  if (open) say([open], whats.filter((w) => w.coveredBy === 'open'))
  for (const s of slots.filter((x) => x.kind === 'repeat')) say([s], whats.filter((w) => w.coveredBy === 'lift' && w.fact.section === s.fact.section))
  // The lead path comes straight after the opening and any lift.
  const leadPath = plan.lead?.type === 'path' ? slots.find((x) => x.kind === 'path' && x.fact.item === plan.lead!.at) : undefined
  if (leadPath) say([leadPath])
  const rolled: Slot[] = []
  const again: Slot[] = []
  /*
    Owner, 2026-10-03: a chromatic slide (D, D♭, Cm) is the point of those
    chords, so it is said where the first of them would have been explained,
    in its place, and their inner-voice motions are not said around it.
  */
  const slideOp = slots.find((x) => x.kind === 'opinion' && x.variant === 'chromatic-slide')
  const slid = new Set(slideOp ? [slideOp.bindings.chord?.value, slideOp.bindings.next?.value] : [])
  // Once a song, like any explanation: a later section with the same slide just has its chords already explained.
  const slideKey = slideOp ? `slide|${slideOp.bindings.chord?.value}|${slideOp.bindings.next?.value}` : ''
  const slide = slideOp && !ctx.explained.has(slideKey) ? slideOp : undefined
  if (slide) ctx.explained.add(slideKey)
  let slideSaid = false
  for (const s of whats) {
    if (slide && !slideSaid && s.bindings.chord?.value === slide.bindings.chord?.value) {
      say([slide], [s])
      slideSaid = true
      ctx.explained.add(`${s.bindings.chord?.value}|${s.variant}`)
      continue
    }
    if (s.rollup) {
      rolled.push(s)
      continue
    }
    // A chord explained in an earlier paragraph is not explained again here.
    const known = s.kind === 'what' && !s.coveredBy ? `${s.bindings.chord?.value}|${s.variant}` : null
    if (known && ctx.explained.has(known)) {
      again.push(s)
      continue
    }
    if (known) ctx.explained.add(known)
    if (!s.coveredBy) say([s])
    // A lifted chord moves as the chord it was lifted from moved: its motion is the lift's, not news.
    if (s.coveredBy !== 'lift' && !slid.has(s.bindings.chord?.value)) for (const m of byChord.get(s.fact.chord ?? -1) ?? []) if (!restates(m, s)) say([m])
  }
  if (rolled.length > 1) {
    const r = realiseSlot(pools, [rollupSlot(rolled, ctx.w)], rolled.map(id), p.hash, ctx)
    if (r) out.push({ ...r, slots: rolled.map(id) })
  }
  const covered = new Set(out.flatMap((x) => x.slots))
  const rolledChords = new Set([...rolled, ...whats.filter((w) => w.coveredBy === 'lift')].map((s) => s.fact.chord))
  const liftedSections = new Set(slots.filter((x) => x.kind === 'repeat' && x.bindings.lifted).map((x) => x.fact.section))
  for (const s of slots) {
    if (covered.has(id(s)) || s.kind === 'opinion' || s.kind === 'diatonic' || again.includes(s)) continue
    if (s.kind === 'motion' && slid.has(s.bindings.chord?.value)) continue
    // A chord listed with others has no sentence of its own for its motion to follow.
    if (s.kind === 'motion' && (rolledChords.has(s.fact.chord) || liftedSections.has(s.fact.section) || restates(s, whats.find((w) => w.fact.chord === s.fact.chord)))) continue
    say([s])
  }
  const op = slots.find((s) => s.kind === 'opinion')
  if (op && !(op === slideOp && (slideSaid || !slide))) say([op])
  // The repeats are covered by the paragraph they would have been in; a paragraph with nothing else says them after all.
  if (again.length && out.length) out[0] = { ...out[0], slots: [...out[0].slots, ...again.map(id)] }
  else for (const s of again) say([s])
  return out
}

/** The per-chord sentence for the drawer: the chord's own slot where it has one, else the diatonic clause. */
function chordSentence(p: Payload, plans: SectionPlan[], symbol: string, section: string, pools: Pools, ctx: Say, base: number): string | null {
  const slot = chordSlot(p, ctx.w, section, symbol, plans)
  if (!slot) return null
  const text = realiseSlot(pools, [slot], [base], p.hash, ctx)?.text
  // Phase 85b: the drawer says where it is ("Here in verse 2, …") instead of which chord of the section.
  const written = p.sections.find((s) => s.section === section)?.name ?? section
  return text ? ctx.w.drawer(written, text) : null
}

/**
 * Phase 85b, item 13: sections that play the same chords as the same earlier
 * section are said once, together — "The chorus and the bridge repeat the
 * chords of the verse". Keyed by plan kind, source and chord list.
 */
function repeatGroups(plans: SectionPlan[]): Map<SectionPlan, SectionPlan[]> {
  const by = new Map<string, SectionPlan[]>()
  for (const plan of plans) {
    const s = plan.plan === 'P4' ? plan.slots.find((x) => x.kind === 'repeat' && x.variant === 'same') : plan.plan === 'P0' ? plan.slots.find((x) => x.kind === 'diatonic' && x.variant === 'repeat') : undefined
    if (!s) continue
    const key = `${plan.plan}|${s.bindings.source?.text}|${s.bindings.loop?.text}`
    by.set(key, [...(by.get(key) ?? []), plan])
  }
  const out = new Map<SectionPlan, SectionPlan[]>()
  for (const g of by.values()) if (g.length > 1) out.set(g[0], g.slice(1))
  return out
}

export function writeNotes(p: Payload, pools: Pools, opts: { weights?: Weights; lang?: string; solfegeChords?: boolean } = {}): Notes {
  // Phase 92: the language is the pool's, unless asked for; chord roots in solfège when the page shows them so.
  const w = wordsFor(opts.lang ?? pools.lang, opts.solfegeChords)
  const plans = planSong(p, { words: w, weights: opts.weights })
  const target = (n: string) => targetChord(p, n.replace(/♭/g, 'b').replace(/♯/g, '#'))
  const ctx: Say = { used: new Set<string>(), glossed: new Set<string>(), homeStep: false, target, explained: new Set<string>(), w }
  const said = new Set<string>()
  // The drawer shows one chord's sentence on its own: its glosses are counted apart from the paragraphs'.
  const drawer: Say = { used: ctx.used, glossed: new Set<string>(), homeStep: false, target, explained: new Set<string>(), w }
  const sections: Notes['sections'] = []
  const inside: Notes['inside'] = []
  const ledger: Notes['ledger'] = []
  const bases = new Map<SectionPlan, number>()
  let base = 0
  for (const plan of plans) {
    bases.set(plan, base)
    base += plan.slots.length
  }
  const merged = repeatGroups(plans)
  const mergedAway = new Set([...merged.values()].flat())
  // D531: "from the key" is said once. Two or more sections saying it take one line, however many there are.
  const inKey = plans.filter((x) => x.plan === 'P0')
  const fold = inKey.filter((x) => !mergedAway.has(x)).length >= 2 ? inKey : []
  for (const plan of plans) {
    const at = bases.get(plan)!
    if (fold.includes(plan)) {
      const sentences: Sentence[] = []
      if (plan === fold[0]) {
        const i = plan.slots.findIndex((x) => x.kind === 'diatonic')
        const names: TheoryValue = { kind: 'section', value: fold.map((x) => x.written), text: w.list(fold.map((x) => w.section(x.written))) }
        const slot: Slot = { ...plan.slots[i], variant: fold.length === plans.length ? 'fold-all' : 'fold', bindings: { ...plan.slots[i].bindings, sections: names } }
        const r = realiseSlot(pools, [slot], [at + i], p.hash, ctx)
        if (r) sentences.push({ ...r, slots: fold.map((x) => bases.get(x)! + x.slots.findIndex((y) => y.kind === 'diatonic')) })
        // What a section's opinion adds is still its own to say.
        for (const x of fold) {
          const k = x.slots.findIndex((y) => y.kind === 'opinion')
          const o = k >= 0 ? realiseSlot(pools, [x.slots[k]], [bases.get(x)! + k], p.hash, ctx) : null
          if (o) sentences.push(o)
        }
        inside.push({ section: plan.name, clause: sentences.map((x) => x.text).join(w.gap), covers: fold.slice(1).map((x) => x.name) })
        ledger.push({ section: plan.name, plan: plan.plan, slots: plan.slots.map((x, j) => (j === i ? slot : x)), sentences })
      } else ledger.push({ section: plan.name, plan: plan.plan, slots: plan.slots, sentences })
      continue
    }
    if (mergedAway.has(plan)) {
      ledger.push({ section: plan.name, plan: plan.plan, slots: plan.slots, sentences: [] })
      continue
    }
    const others = merged.get(plan) ?? []
    if (others.length) {
      // Said once for all of them: the first section's slot, with every section named.
      const kind = plan.plan === 'P4' ? 'repeat' : 'diatonic'
      const i = plan.slots.findIndex((x) => x.kind === kind && (x.variant === 'same' || x.variant === 'repeat'))
      const all = [plan, ...others]
      const names: TheoryValue = { kind: 'section', value: all.map((x) => x.written), text: w.list(all.map((x) => w.section(x.written))) }
      const slot: Slot = { ...plan.slots[i], variant: kind === 'repeat' ? 'many' : 'repeat-many', bindings: { ...plan.slots[i].bindings, sections: names } }
      const ids = [at + i, ...others.flatMap((o) => o.slots.map((x, j) => (x.kind === kind ? bases.get(o)! + j : -1)).filter((x) => x >= 0))]
      const r = realiseSlot(pools, [slot], [at + i], p.hash, ctx)
      const sentences = r ? [{ ...r, slots: ids }] : []
      const slots = plan.slots.map((x, j) => (j === i ? slot : x))
      if (plan.plan === 'P0') inside.push({ section: plan.name, clause: sentences.map((x) => x.text).join(w.gap), covers: others.map((o) => o.name) })
      else sections.push({ section: plan.name, text: sentences.map((x) => x.text).join(w.gap), concepts: [...new Set(p.sections.filter((s) => all.some((x) => x.name === s.section)).flatMap((s) => s.moves))], covers: others.map((o) => o.name) })
      ledger.push({ section: plan.name, plan: plan.plan, slots, sentences })
      continue
    }
    const sentences = paragraph(p, plan, pools, ctx, at, said)
    if (plan.plan === 'P0') {
      const d = plan.slots.find((s) => s.kind === 'diatonic')!
      const r = realiseSlot(pools, [d], [at + plan.slots.indexOf(d)], p.hash, ctx)
      const op = plan.slots.find((s) => s.kind === 'opinion')
      const o = op ? realiseSlot(pools, [op], [at + plan.slots.indexOf(op)], p.hash, ctx) : null
      const all = [r, o].filter((x): x is Sentence => !!x)
      inside.push({ section: plan.name, clause: all.map((x) => x.text).join(w.gap) })
      ledger.push({ section: plan.name, plan: plan.plan, slots: plan.slots, sentences: all })
    } else {
      const concepts = [...new Set(p.sections.filter((s) => s.section === plan.name).flatMap((s) => s.moves))]
      // One frame per idea means two paragraphs may open alike: a paragraph that opens on the path says where it is.
      if (sentences[0]?.entry.startsWith('path.')) sentences[0] = { ...sentences[0], text: w.pathLead(plan.written, sentences[0].text) }
      sections.push({ section: plan.name, text: sentences.map((x) => x.text).join(w.gap), concepts })
      ledger.push({ section: plan.name, plan: plan.plan, slots: plan.slots, sentences })
    }
  }
  const chords: Notes['chords'] = []
  for (const c of p.chordList) {
    const text = chordSentence(p, plans, c.symbol, c.section, pools, drawer, base++)
    if (text) chords.push({ symbol: c.symbol, section: c.section, text, concept: c.concept })
  }
  const main = mainProgression(p)
  const line = main
    ? w.songLine({
        chords: main.chords.map((c) => w.chord(c.symbol)),
        numerals: main.chords.map((c) => w.numeral(c.numeral)),
        times: main.times,
        // Only a chord that belongs to the key has a role to name, and a loop that visits one twice names it once.
        roles: main.chords
          .filter((c, i, all) => all.findIndex((x) => x.symbol === c.symbol) === i)
          .flatMap((c) => {
            const role = c.isDiatonic ? w.role(c.function, c.degree ?? 0) : null
            return role ? [{ chord: w.chord(c.symbol), role }] : []
          }),
      })
    : null
  return { writer: 'notes-v1', lang: w.lang, ...(opts.solfegeChords && w.lang !== 'en' && w.lang !== 'ja' ? { solfegeChords: true } : {}), poolsVersion: pools.version, keyLine: w.typeset ? w.typeset(keyLine(p, w)) : keyLine(p, w), convention: w.typeset ? w.typeset(w.convention) : w.convention, ...(line ? { song: w.typeset ? w.typeset(line) : line } : {}), sections, inside, chords, ledger }
}
